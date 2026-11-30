import { app, BrowserWindow } from 'electron'
import path from 'path'

const createWindow = () => {
    const win = new BrowserWindow({
        width: 1000,
        height: 1000
    })

    win.loadFile(path.join(app.getAppPath() + "/dist-react/index.html"))
}

app.on('ready', () => {
    createWindow()
})