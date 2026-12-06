import { app, BrowserWindow } from 'electron'
import http from 'node:http'
import path from 'node:path'

const DEFAULT_DEV_URL = 'http://localhost:5173'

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

const createWindow = async () => {
  const win = new BrowserWindow({
    width: 1000,
    height: 1000,
  })

  const devServerUrl = process.env.VITE_DEV_SERVER_URL
  if (devServerUrl) {
    await win.loadURL(devServerUrl)
    return
  }

  if (!app.isPackaged && (await isServerReachable(DEFAULT_DEV_URL))) {
    await win.loadURL(DEFAULT_DEV_URL)
    return
  }

  await win.loadFile(path.join(app.getAppPath(), 'dist-react', 'index.html'))
}

app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})