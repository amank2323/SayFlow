import { app, BrowserWindow, clipboard, dialog, globalShortcut, ipcMain, screen, shell } from 'electron'
import fs from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { shutdownDesktopBridge, startInputCapture } from './desktopBridge.js'
import { executeFlowRun, resolveRunApproval, rollbackRun } from './flowRunner.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_DEV_URL = 'http://localhost:5173'
const COMPACT_WIDTH = 200
const COMPACT_HEIGHT = 300
const SCREEN_MARGIN = 16
const DESKTOP_ACTION_TYPES = new Set([
  'focus_window',
  'mouse_click',
  'mouse_drag',
  'mouse_scroll',
  'key_type',
  'key_combo',
])

let mainWin = null
let recordingWin = null
let resolvedDevUrl = null
let stoppedByAction = false
let captureTimer = null
let inputCapture = null
let recordingStartedAt = 0
const activeDesktopRuns = new Set()

function getStorePath() {
  return path.join(app.getPath('userData'), 'sayflow-store.json')
}

function formatElapsed(ms) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = String(Math.floor(total / 3600)).padStart(2, '0')
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0')
  const s = String(total % 60).padStart(2, '0')
  return `${h}:${m}:${s}`
}

/**
 * Check whether a local Vite dev server is accepting connections.
 * @param {string} url
 * @returns {Promise<boolean>}
 */
const isServerReachable = (url) =>
  new Promise((resolve) => {
    const req = http.get(url, { timeout: 500 }, (res) => {
      res.resume()
      resolve(true)
    })
    req.on('error', () => resolve(false))
    req.on('timeout', () => {
      req.destroy()
      resolve(false)
    })
  })

/**
 * Resolve the Vite dev server URL once for unpackaged dev sessions, or null for built files.
 * @returns {Promise<string | null>}
 */
async function getDevServerUrl() {
  if (process.env.VITE_DEV_SERVER_URL) {
    return process.env.VITE_DEV_SERVER_URL
  }
  if (!app.isPackaged && (await isServerReachable(DEFAULT_DEV_URL))) {
    return DEFAULT_DEV_URL
  }
  return null
}

/**
 * Load the React entry page into a BrowserWindow with an optional mode query param.
 * @param {BrowserWindow} win
 * @param {string} [mode]
 */
async function loadAppPage(win, mode = '') {
  if (!resolvedDevUrl) {
    resolvedDevUrl = await getDevServerUrl()
  }

  if (resolvedDevUrl) {
    const url = new URL(resolvedDevUrl)
    if (mode) {
      url.searchParams.set('mode', mode)
    }
    await win.loadURL(url.toString())
    return
  }

  await win.loadFile(path.join(app.getAppPath(), 'dist-react', 'index.html'), {
    search: mode ? `mode=${encodeURIComponent(mode)}` : undefined,
  })
}

function stopCaptureWatcher() {
  if (captureTimer) {
    clearInterval(captureTimer)
    captureTimer = null
  }
  if (inputCapture) {
    const flushed = inputCapture.stop() ?? []
    inputCapture = null
    return flushed
  }
  return []
}

/**
 * Capture real mouse clicks, drags, scrolls, keystrokes, window switches, and clipboard changes.
 * @param {BrowserWindow} targetWin
 */
function startCaptureWatcher(targetWin) {
  stopCaptureWatcher()
  recordingStartedAt = Date.now()
  let lastClipboard = clipboard.readText()

  inputCapture = startInputCapture({
    ignorePid: process.pid,
    getElapsed: () => formatElapsed(Date.now() - recordingStartedAt),
    onStep: (step) => {
      if (targetWin && !targetWin.isDestroyed()) {
        targetWin.webContents.send('recording:step', step)
      }
    },
    onError: (err) => {
      console.error('Desktop input capture error:', err?.message || err)
    },
  })

  captureTimer = setInterval(() => {
    if (!targetWin || targetWin.isDestroyed()) {
      stopCaptureWatcher()
      return
    }

    const now = Date.now()
    const elapsed = formatElapsed(now - recordingStartedAt)

    const currentClipboard = clipboard.readText()
    if (currentClipboard && currentClipboard !== lastClipboard) {
      lastClipboard = currentClipboard
      const preview = currentClipboard.replace(/\s+/g, ' ').trim().slice(0, 28)
      if (preview) {
        targetWin.webContents.send('recording:step', {
          id: `clip-${now}`,
          kind: 'clipboard',
          before: 'Copy ',
          target: preview,
          after: '',
          time: elapsed,
          action: {
            type: 'clipboard_write',
            text: currentClipboard,
          },
        })
      }
    }
  }, 500)
}

/**
 * Restore the main dashboard window and notify it that recording ended.
 * @param {{ seconds: number, steps: Array<object> } | null} result
 */
function restoreMainWindow(result = null) {
  stopCaptureWatcher()
  if (mainWin && !mainWin.isDestroyed()) {
    if (!mainWin.isVisible()) {
      mainWin.show()
    }
    mainWin.focus()
    mainWin.webContents.send('recording:stopped', result)
  }
}

/**
 * Open the 200x300 frameless floating recording widget on the right side of the active display.
 */
async function openRecordingWindow() {
  if (!mainWin || mainWin.isDestroyed()) return

  if (recordingWin && !recordingWin.isDestroyed()) {
    recordingWin.show()
    recordingWin.focus()
    return
  }

  const display = screen.getDisplayMatching(mainWin.getBounds())
  const { x: areaX, y: areaY, width: areaW, height: areaH } = display.workArea
  const width = Math.min(COMPACT_WIDTH, areaW - SCREEN_MARGIN * 2)
  const height = Math.min(COMPACT_HEIGHT, areaH - SCREEN_MARGIN * 2)
  const x = areaX + areaW - width - SCREEN_MARGIN
  const y = areaY + Math.round((areaH - height) / 2)

  stoppedByAction = false
  const win = new BrowserWindow({
    width,
    height,
    x,
    y,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    alwaysOnTop: true,
    hasShadow: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  recordingWin = win
  win.setAlwaysOnTop(true, 'floating')

  win.once('ready-to-show', () => {
    if (mainWin && !mainWin.isDestroyed()) {
      mainWin.hide()
    }
    if (!win.isDestroyed()) {
      win.show()
      startCaptureWatcher(win)
    }
  })

  win.on('closed', () => {
    if (recordingWin === win) {
      recordingWin = null
    }
    stopCaptureWatcher()
    if (!stoppedByAction) {
      restoreMainWindow(null)
    }
  })

  await loadAppPage(win, 'recording')
}

ipcMain.handle('window:set-recording-mode', async (_event, isRecording, result = null) => {
  if (isRecording) {
    await openRecordingWindow()
    return
  }

  stoppedByAction = true
  const flushed = stopCaptureWatcher()
  const finalResult =
    result && Array.isArray(result.steps) && flushed.length > 0
      ? { ...result, steps: [...result.steps, ...flushed] }
      : result
  restoreMainWindow(finalResult)

  if (recordingWin && !recordingWin.isDestroyed()) {
    recordingWin.close()
  }
})

ipcMain.handle('recording:checkpoint', async (_event, elapsedSeconds = 0) => {
  const pt = screen.getCursorScreenPoint()
  return {
    capturedAt: new Date().toISOString(),
    elapsedSeconds,
    cursor: pt,
    clipboardSampled: Boolean(clipboard.readText()),
  }
})

ipcMain.handle('store:load', async () => {
  try {
    const raw = await fs.readFile(getStorePath(), 'utf8')
    return JSON.parse(raw)
  } catch {
    return null
  }
})

ipcMain.handle('store:save', async (_event, data) => {
  try {
    await fs.mkdir(path.dirname(getStorePath()), { recursive: true })
    await fs.writeFile(getStorePath(), JSON.stringify(data, null, 2), 'utf8')
    return true
  } catch (err) {
    console.error('Failed to save SayFlow store:', err)
    return false
  }
})

ipcMain.handle('hotkeys:sync', (_event, payload = {}) => {
  globalShortcut.unregisterAll()
  const { enabled = true, flows = [] } = payload
  if (!enabled) return { registered: [] }

  const registered = []
  for (const flow of flows) {
    if (flow.trigger !== 'hotkey' || !flow.hotkey) continue
    try {
      const ok = globalShortcut.register(flow.hotkey, () => {
        if (mainWin && !mainWin.isDestroyed()) {
          if (!mainWin.isVisible()) mainWin.show()
          mainWin.focus()
          mainWin.webContents.send('flow:trigger', flow.id)
        }
      })
      if (ok) registered.push(flow.hotkey)
    } catch {
      // Ignore invalid accelerator strings entered by user
    }
  }
  return { registered }
})

ipcMain.handle('dialog:pick-folder', async () => {
  const parent = mainWin && !mainWin.isDestroyed() ? mainWin : undefined
  const res = await dialog.showOpenDialog(parent, {
    properties: ['openDirectory', 'createDirectory'],
    title: 'Choose target folder for SayFlow',
  })
  if (res.canceled || !res.filePaths?.[0]) return null
  return res.filePaths[0]
})

ipcMain.handle('shell:open-folder', async (_event, folderPath) => {
  if (!folderPath) return ''
  return shell.openPath(folderPath)
})

function bringMainWindowToFront() {
  if (!mainWin || mainWin.isDestroyed()) return
  if (mainWin.isMinimized()) mainWin.restore()
  if (!mainWin.isVisible()) mainWin.show()
  mainWin.focus()
}

ipcMain.handle('flow:run', async (_event, { runId, flow, settings }) => {
  const hasDesktopActions = (flow?.steps ?? []).some((s) =>
    DESKTOP_ACTION_TYPES.has(s.action?.type)
  )

  if (hasDesktopActions) {
    activeDesktopRuns.add(runId)
    if (mainWin && !mainWin.isDestroyed() && !mainWin.isMinimized()) {
      mainWin.minimize()
    }
    await new Promise((r) => setTimeout(r, 260))
  }

  const emit = (payload) => {
    if (hasDesktopActions && ['approval-required', 'completed', 'error'].includes(payload.type)) {
      if (payload.type !== 'approval-required') {
        activeDesktopRuns.delete(runId)
      }
      bringMainWindowToFront()
    }
    if (mainWin && !mainWin.isDestroyed()) {
      mainWin.webContents.send('flow:event', payload)
    }
  }

  executeFlowRun({ runId, flow, settings, emit })
  return { started: true, runId }
})

ipcMain.handle('flow:resolve-approval', async (_event, { runId, decision }) => {
  if (
    activeDesktopRuns.has(runId) &&
    (decision === 'approve' || decision === 'skip') &&
    mainWin &&
    !mainWin.isDestroyed() &&
    !mainWin.isMinimized()
  ) {
    mainWin.minimize()
    await new Promise((r) => setTimeout(r, 220))
  }
  if (decision === 'abort') {
    activeDesktopRuns.delete(runId)
  }
  return resolveRunApproval(runId, decision)
})

ipcMain.handle('flow:rollback', async (_event, runId) => {
  return rollbackRun(runId)
})

const createWindow = async () => {
  mainWin = new BrowserWindow({
    width: 1000,
    height: 1000,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  mainWin.on('closed', () => {
    mainWin = null
    stopCaptureWatcher()
    if (recordingWin && !recordingWin.isDestroyed()) {
      stoppedByAction = true
      recordingWin.close()
    }
  })

  await loadAppPage(mainWin)
}

app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('will-quit', () => {
  stopCaptureWatcher()
  shutdownDesktopBridge()
  globalShortcut.unregisterAll()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
