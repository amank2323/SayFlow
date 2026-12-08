import { app, clipboard, nativeImage, shell } from 'electron'
import fs from 'node:fs/promises'
import path from 'node:path'
import {
  getDesktopCursorPos,
  replayDesktopAction,
  restoreDesktopCursor,
} from './desktopBridge.js'

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png'])
const TEMP_EXTS = new Set(['.tmp', '.log', '.bak', '.old'])

const CATEGORY_BY_EXT = {
  '.jpg': 'Images',
  '.jpeg': 'Images',
  '.png': 'Images',
  '.gif': 'Images',
  '.webp': 'Images',
  '.svg': 'Images',
  '.pdf': 'Documents',
  '.doc': 'Documents',
  '.docx': 'Documents',
  '.txt': 'Documents',
  '.md': 'Documents',
  '.csv': 'Spreadsheets',
  '.xlsx': 'Spreadsheets',
  '.xls': 'Spreadsheets',
  '.zip': 'Archives',
  '.tar': 'Archives',
  '.gz': 'Archives',
  '.rar': 'Archives',
  '.7z': 'Archives',
}

const activeRuns = new Map()

function getSnapshotsRoot() {
  return path.join(app.getPath('userData'), 'snapshots')
}

function getRunSnapshotDir(runId) {
  return path.join(getSnapshotsRoot(), runId)
}

function getManifestPath(runId) {
  return path.join(getRunSnapshotDir(runId), 'manifest.json')
}

async function readManifest(runId) {
  const raw = await fs.readFile(getManifestPath(runId), 'utf8')
  return JSON.parse(raw)
}

async function writeManifest(runId, manifest) {
  const dir = getRunSnapshotDir(runId)
  await fs.mkdir(dir, { recursive: true })
  await fs.writeFile(getManifestPath(runId), JSON.stringify(manifest, null, 2), 'utf8')
}

async function listTopLevelFiles(folderPath) {
  const entries = await fs.readdir(folderPath, { withFileTypes: true })
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(folderPath, entry.name))
}

async function moveFileSafe(src, dest) {
  await fs.mkdir(path.dirname(dest), { recursive: true })
  try {
    await fs.rename(src, dest)
  } catch (err) {
    if (err?.code === 'EXDEV') {
      await fs.copyFile(src, dest)
      await fs.unlink(src)
    } else {
      throw err
    }
  }
}

async function ensureFolderExists(folderPath) {
  if (!folderPath) {
    throw new Error('No target folder selected for this flow.')
  }
  const stat = await fs.stat(folderPath).catch(() => null)
  if (!stat || !stat.isDirectory()) {
    throw new Error(`Target folder does not exist: ${folderPath}`)
  }
}

function recordCheckpointEntry(ctx, entry) {
  if (!ctx.currentCheckpoint) {
    ctx.currentCheckpoint = {
      index: ctx.stepIndex,
      label: ctx.lastCheckpointLabel,
      createdAt: new Date().toISOString(),
      entries: [],
    }
    ctx.manifest.checkpoints.push(ctx.currentCheckpoint)
  }
  ctx.currentCheckpoint.entries.push(entry)
}

async function snapshotFiles(ctx, files) {
  const backupDir = path.join(getRunSnapshotDir(ctx.runId), `step-${ctx.stepIndex}`)
  await fs.mkdir(backupDir, { recursive: true })

  for (let i = 0; i < files.length; i += 1) {
    const filePath = files[i]
    const backupName = `${i}_${path.basename(filePath)}`
    const backupPath = path.join(backupDir, backupName)
    await fs.copyFile(filePath, backupPath)
    recordCheckpointEntry(ctx, {
      type: 'restore_file',
      originalPath: filePath,
      backupPath,
    })
  }
  await writeManifest(ctx.runId, ctx.manifest)
}

async function snapshotDesktopState(ctx, label) {
  const cursor = await getDesktopCursorPos().catch(() => null)
  const clipboardText = clipboard.readText()
  ctx.currentCheckpoint = {
    index: ctx.stepIndex,
    label: label || ctx.lastCheckpointLabel,
    createdAt: new Date().toISOString(),
    entries: [],
  }
  ctx.manifest.checkpoints.push(ctx.currentCheckpoint)
  recordCheckpointEntry(ctx, {
    type: 'restore_desktop',
    cursor,
    clipboardText,
  })
  ctx.lastCheckpointLabel = ctx.currentCheckpoint.label
  ctx.lastCheckpointIndex = ctx.stepIndex
  ctx.desktopSnapshotted = true
  ctx.canRollback = true
  await writeManifest(ctx.runId, ctx.manifest)
}

function shouldPromptApproval(step, settings) {
  if (!step?.risky) return false
  const text = `${step.label ?? ''} ${step.detail ?? ''} ${step.riskReason ?? ''}`.toLowerCase()
  const isSend = text.includes('send') || text.includes('email') || text.includes('message')
  const isDeleteOrOverwrite =
    text.includes('delete') ||
    text.includes('trash') ||
    text.includes('overwrite') ||
    text.includes('remove')

  if (isSend) return settings?.confirmExternalSends ?? true
  if (isDeleteOrOverwrite) return settings?.confirmDeletions ?? true
  return true
}

function waitForApproval(runState) {
  return new Promise((resolve) => {
    runState.approvalResolver = resolve
  })
}

async function executeActionStep(ctx, step) {
  const action = step.action ?? { type: 'simulated' }
  const delayMs = ctx.settings?.visiblePlaybackDelayMs ?? 700
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

  switch (action.type) {
    case 'scan_images': {
      await ensureFolderExists(ctx.targetFolder)
      const allFiles = await listTopLevelFiles(ctx.targetFolder)
      const images = allFiles.filter((f) => IMAGE_EXTS.has(path.extname(f).toLowerCase()))
      if (images.length === 0) {
        throw new Error(`No .jpg, .jpeg, or .png images found in ${ctx.targetFolder}`)
      }
      ctx.matchedFiles = images
      await sleep(Math.min(delayMs, 450))
      return `Found ${images.length} image${images.length === 1 ? '' : 's'} in ${path.basename(ctx.targetFolder)}`
    }

    case 'snapshot_files': {
      await ensureFolderExists(ctx.targetFolder)
      const files =
        ctx.matchedFiles.length > 0 ? ctx.matchedFiles : await listTopLevelFiles(ctx.targetFolder)
      ctx.currentCheckpoint = {
        index: ctx.stepIndex,
        label: step.detail || step.label,
        createdAt: new Date().toISOString(),
        entries: [],
      }
      ctx.manifest.checkpoints.push(ctx.currentCheckpoint)
      await snapshotFiles(ctx, files)
      ctx.lastCheckpointLabel = ctx.currentCheckpoint.label
      ctx.lastCheckpointIndex = ctx.stepIndex
      ctx.canRollback = true
      await sleep(Math.min(delayMs, 450))
      return `Snapshotted ${files.length} file${files.length === 1 ? '' : 's'} for rollback`
    }

    case 'resize_images': {
      if (ctx.matchedFiles.length === 0) {
        throw new Error('No images scanned to resize.')
      }
      const maxDim = Number(ctx.resizeMaxDimension || action.maxDimension || 1200)
      const quality = action.quality ?? 85
      ctx.lastResizeMaxDim = maxDim
      ctx.stagedWrites = []
      ctx.resizedSummary = []
      ctx.skippedResizeCount = 0

      for (const filePath of ctx.matchedFiles) {
        const img = nativeImage.createFromPath(filePath)
        if (img.isEmpty()) {
          throw new Error(`Could not decode image: ${path.basename(filePath)}`)
        }
        const { width, height } = img.getSize()
        if (width <= maxDim && height <= maxDim) {
          ctx.skippedResizeCount += 1
          continue
        }

        const scale = maxDim / Math.max(width, height)
        const targetWidth = Math.max(1, Math.round(width * scale))
        const targetHeight = Math.max(1, Math.round(height * scale))
        const resized = img.resize({
          width: targetWidth,
          height: targetHeight,
          quality: 'good',
        })
        const ext = path.extname(filePath).toLowerCase()
        const buffer = ext === '.png' ? resized.toPNG() : resized.toJPEG(quality)
        ctx.stagedWrites.push({ filePath, buffer })
        ctx.resizedSummary.push(`${path.basename(filePath)} (${width}×${height} → ${targetWidth}×${targetHeight})`)
      }
      await sleep(Math.min(delayMs, 500))
      if (ctx.stagedWrites.length === 0) {
        return `All ${ctx.matchedFiles.length} image${ctx.matchedFiles.length === 1 ? '' : 's'} already ≤ ${maxDim}px`
      }
      const preview = ctx.resizedSummary.slice(0, 2).join(', ')
      const extra = ctx.resizedSummary.length > 2 ? ` +${ctx.resizedSummary.length - 2} more` : ''
      const skippedNote = ctx.skippedResizeCount > 0 ? ` (${ctx.skippedResizeCount} already ≤ ${maxDim}px)` : ''
      return `Staged ${ctx.stagedWrites.length} resized: ${preview}${extra}${skippedNote}`
    }

    case 'write_resized_files': {
      if (ctx.stagedWrites.length === 0 && ctx.skippedResizeCount > 0) {
        await sleep(Math.min(delayMs, 300))
        return `No files modified — all images already ≤ ${ctx.lastResizeMaxDim}px`
      }
      if (ctx.stagedWrites.length === 0) {
        throw new Error('No resized images staged to write.')
      }
      if (ctx.manifest.checkpoints.length === 0) {
        await snapshotFiles(
          ctx,
          ctx.stagedWrites.map((w) => w.filePath)
        )
        ctx.canRollback = true
      }
      for (const item of ctx.stagedWrites) {
        await fs.writeFile(item.filePath, item.buffer)
      }
      await writeManifest(ctx.runId, ctx.manifest)
      await sleep(Math.min(delayMs, 400))
      return `Updated ${ctx.stagedWrites.length} image file${ctx.stagedWrites.length === 1 ? '' : 's'} on disk`
    }

    case 'scan_organize': {
      await ensureFolderExists(ctx.targetFolder)
      const files = await listTopLevelFiles(ctx.targetFolder)
      if (files.length === 0) {
        throw new Error(`No top-level files to organize in ${ctx.targetFolder}`)
      }
      ctx.organizePlan = files.map((fromPath) => {
        const ext = path.extname(fromPath).toLowerCase()
        const category = CATEGORY_BY_EXT[ext] ?? 'Other'
        const toDir = path.join(ctx.targetFolder, category)
        return {
          fromPath,
          toDir,
          toPath: path.join(toDir, path.basename(fromPath)),
          category,
        }
      })
      const categories = new Set(ctx.organizePlan.map((p) => p.category))
      await sleep(Math.min(delayMs, 450))
      return `Planned ${ctx.organizePlan.length} files across ${categories.size} categories`
    }

    case 'organize_move': {
      if (ctx.organizePlan.length === 0) {
        throw new Error('No files scanned to organize.')
      }
      const createdDirs = new Set()
      for (const item of ctx.organizePlan) {
        const existsDir = await fs.stat(item.toDir).catch(() => null)
        if (!existsDir && !createdDirs.has(item.toDir)) {
          await fs.mkdir(item.toDir, { recursive: true })
          createdDirs.add(item.toDir)
          recordCheckpointEntry(ctx, { type: 'remove_dir_if_empty', dirPath: item.toDir })
        }

        let targetPath = item.toPath
        const conflict = await fs.stat(targetPath).catch(() => null)
        if (conflict) {
          const parsed = path.parse(item.toPath)
          targetPath = path.join(item.toDir, `${parsed.name}_${Date.now()}${parsed.ext}`)
        }
        await moveFileSafe(item.fromPath, targetPath)
        recordCheckpointEntry(ctx, {
          type: 'move_back',
          fromPath: targetPath,
          toPath: item.fromPath,
        })
      }
      ctx.canRollback = true
      await writeManifest(ctx.runId, ctx.manifest)
      await sleep(Math.min(delayMs, 450))
      return `Moved ${ctx.organizePlan.length} files into category folders`
    }

    case 'backup_copy': {
      await ensureFolderExists(ctx.targetFolder)
      const files = await listTopLevelFiles(ctx.targetFolder)
      if (files.length === 0) {
        throw new Error(`No files found to back up in ${ctx.targetFolder}`)
      }
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
      const backupDir = path.join(ctx.targetFolder, `SayFlow_Backup_${stamp}`)
      await fs.mkdir(backupDir, { recursive: true })
      recordCheckpointEntry(ctx, { type: 'remove_dir_if_empty', dirPath: backupDir })

      for (const src of files) {
        const dest = path.join(backupDir, path.basename(src))
        await fs.copyFile(src, dest)
        recordCheckpointEntry(ctx, { type: 'delete_created', createdPath: dest })
      }
      ctx.canRollback = true
      await writeManifest(ctx.runId, ctx.manifest)
      await sleep(Math.min(delayMs, 450))
      return `Copied ${files.length} files to ${path.basename(backupDir)}`
    }

    case 'scan_temp_files': {
      await ensureFolderExists(ctx.targetFolder)
      const files = await listTopLevelFiles(ctx.targetFolder)
      const exts = new Set(action.extensions ?? [...TEMP_EXTS])
      const matched = files.filter((f) => exts.has(path.extname(f).toLowerCase()))
      if (matched.length === 0) {
        throw new Error(`No matching temp files (.tmp, .log, .bak, .old) in ${ctx.targetFolder}`)
      }
      ctx.matchedFiles = matched
      await sleep(Math.min(delayMs, 450))
      return `Found ${matched.length} temp file${matched.length === 1 ? '' : 's'}`
    }

    case 'trash_files': {
      if (ctx.matchedFiles.length === 0) {
        throw new Error('No files matched to trash.')
      }
      if (ctx.manifest.checkpoints.length === 0) {
        await snapshotFiles(ctx, ctx.matchedFiles)
        ctx.canRollback = true
      }
      for (const filePath of ctx.matchedFiles) {
        await shell.trashItem(filePath)
      }
      await writeManifest(ctx.runId, ctx.manifest)
      await sleep(Math.min(delayMs, 400))
      return `Moved ${ctx.matchedFiles.length} file${ctx.matchedFiles.length === 1 ? '' : 's'} to Trash`
    }

    case 'snapshot_desktop': {
      await snapshotDesktopState(ctx, step.detail || step.label)
      await sleep(Math.min(delayMs, 300))
      return 'Saved cursor & clipboard checkpoint'
    }

    case 'focus_window':
    case 'mouse_click':
    case 'mouse_drag':
    case 'mouse_scroll':
    case 'key_type':
    case 'key_combo': {
      if (!ctx.desktopSnapshotted && ctx.settings?.autoSnapshotEveryStep !== false) {
        await snapshotDesktopState(ctx, `Before step ${ctx.stepIndex + 1}`)
      }
      const detail = await replayDesktopAction(action, process.pid)
      await sleep(Math.min(delayMs, 350))
      return detail
    }

    case 'clipboard_write': {
      if (!ctx.desktopSnapshotted && ctx.settings?.autoSnapshotEveryStep !== false) {
        await snapshotDesktopState(ctx, `Before step ${ctx.stepIndex + 1}`)
      }
      clipboard.writeText(action.text ?? step.label ?? '')
      await sleep(Math.min(delayMs, 400))
      return 'Copied output to clipboard'
    }

    default: {
      await sleep(delayMs)
      return step.detail || 'Completed step'
    }
  }
}

/**
 * Roll back a previously executed run using its saved snapshot manifest.
 * @param {string} runId
 * @returns {Promise<{ ok: boolean, restoredCount: number, checkpointLabel: string }>}
 */
export async function rollbackRun(runId) {
  const active = activeRuns.get(runId)
  if (active) {
    active.cancelled = true
    if (active.approvalResolver) {
      active.approvalResolver('abort')
      active.approvalResolver = null
    }
  }

  const manifest = await readManifest(runId)
  let restoredCount = 0
  let checkpointLabel = 'Initial Snapshot'

  const checkpoints = [...(manifest.checkpoints ?? [])].reverse()
  if (checkpoints.length > 0) {
    checkpointLabel = checkpoints[0].label || checkpointLabel
  }

  for (const cp of checkpoints) {
    const entries = [...(cp.entries ?? [])].reverse()
    for (const entry of entries) {
      if (entry.type === 'restore_file') {
        await fs.mkdir(path.dirname(entry.originalPath), { recursive: true })
        await fs.copyFile(entry.backupPath, entry.originalPath)
        restoredCount += 1
      } else if (entry.type === 'move_back') {
        const exists = await fs.stat(entry.fromPath).catch(() => null)
        if (exists) {
          await moveFileSafe(entry.fromPath, entry.toPath)
          restoredCount += 1
        }
      } else if (entry.type === 'delete_created') {
        await fs.unlink(entry.createdPath).catch(() => {})
        restoredCount += 1
      } else if (entry.type === 'remove_dir_if_empty') {
        await fs.rmdir(entry.dirPath).catch(() => {})
      } else if (entry.type === 'restore_desktop') {
        if (typeof entry.clipboardText === 'string') {
          clipboard.writeText(entry.clipboardText)
        }
        if (entry.cursor && typeof entry.cursor.x === 'number' && typeof entry.cursor.y === 'number') {
          await restoreDesktopCursor(entry.cursor.x, entry.cursor.y).catch(() => {})
        }
        restoredCount += 1
      }
    }
  }

  manifest.rolledBack = true
  manifest.rolledBackAt = new Date().toISOString()
  await writeManifest(runId, manifest)

  return { ok: true, restoredCount, checkpointLabel }
}

/**
 * Resolve a pending risky-step approval gate.
 * @param {string} runId
 * @param {'approve' | 'skip' | 'abort'} decision
 */
export function resolveRunApproval(runId, decision) {
  const state = activeRuns.get(runId)
  if (!state || !state.approvalResolver) return false
  const resolver = state.approvalResolver
  state.approvalResolver = null
  resolver(decision)
  return true
}

/**
 * Execute a flow step-by-step and emit live progress events back to the renderer.
 * @param {{ runId: string, flow: object, settings: object, emit: (event: object) => void }} params
 */
export async function executeFlowRun({ runId, flow, settings, emit }) {
  const steps = flow.steps ?? []
  const ctx = {
    runId,
    flowId: flow.id,
    flowName: flow.name,
    targetFolder: flow.targetFolder || '',
    resizeMaxDimension: flow.resizeMaxDimension || null,
    settings: settings ?? {},
    stepIndex: 0,
    matchedFiles: [],
    stagedWrites: [],
    resizedSummary: [],
    skippedResizeCount: 0,
    lastResizeMaxDim: 1200,
    organizePlan: [],
    currentCheckpoint: null,
    lastCheckpointLabel: 'Initial Snapshot',
    lastCheckpointIndex: 0,
    desktopSnapshotted: false,
    canRollback: false,
    manifest: {
      runId,
      flowId: flow.id,
      flowName: flow.name,
      targetFolder: flow.targetFolder || '',
      createdAt: new Date().toISOString(),
      checkpoints: [],
      rolledBack: false,
    },
  }

  const runState = { cancelled: false, approvalResolver: null }
  activeRuns.set(runId, runState)

  try {
    await writeManifest(runId, ctx.manifest)

    for (let i = 0; i < steps.length; i += 1) {
      if (runState.cancelled) return
      const step = steps[i]
      ctx.stepIndex = i

      const skipEmptyResizeWrite =
        step.action?.type === 'write_resized_files' &&
        ctx.stagedWrites.length === 0 &&
        ctx.skippedResizeCount > 0

      if (!skipEmptyResizeWrite && shouldPromptApproval(step, settings)) {
        emit({
          type: 'approval-required',
          runId,
          stepIndex: i,
          step,
          checkpointLabel: ctx.lastCheckpointLabel,
        })

        const decision = await waitForApproval(runState)
        if (runState.cancelled || decision === 'abort') {
          return
        }
        if (decision === 'skip') {
          emit({
            type: 'step-done',
            runId,
            stepIndex: i,
            detail: 'Skipped by user',
            checkpointLabel: ctx.lastCheckpointLabel,
            checkpointIndex: ctx.lastCheckpointIndex,
            canRollback: ctx.canRollback,
            skipped: true,
          })
          continue
        }
      }

      emit({ type: 'step-active', runId, stepIndex: i })
      const detail = await executeActionStep(ctx, step)
      if (runState.cancelled) return

      if (!step.action || step.action.type === 'simulated') {
        if (step.checkpoint || settings?.autoSnapshotEveryStep) {
          ctx.lastCheckpointLabel = step.detail || `Before step ${i + 2}`
          ctx.lastCheckpointIndex = i
          ctx.canRollback = true
        }
      }

      emit({
        type: 'step-done',
        runId,
        stepIndex: i,
        detail,
        checkpointLabel: ctx.lastCheckpointLabel,
        checkpointIndex: ctx.lastCheckpointIndex,
        canRollback: ctx.canRollback,
      })
    }

    emit({
      type: 'completed',
      runId,
      checkpointLabel: ctx.lastCheckpointLabel,
      canRollback: ctx.canRollback,
    })
  } catch (err) {
    if (!runState.cancelled) {
      emit({
        type: 'error',
        runId,
        stepIndex: ctx.stepIndex,
        message: err?.message || 'Step execution failed',
        checkpointLabel: ctx.lastCheckpointLabel,
        canRollback: ctx.canRollback,
      })
    }
  } finally {
    activeRuns.delete(runId)
  }
}
