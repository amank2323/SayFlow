const { contextBridge, ipcRenderer } = require('electron')

/**
 * Subscribe helper that returns an unsubscribe function.
 * @param {string} channel
 * @param {(...args: any[]) => void} callback
 * @returns {() => void}
 */
function subscribe(channel, callback) {
  const listener = (_event, ...args) => callback(...args)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

contextBridge.exposeInMainWorld('sayflow', {
  // Window & recording mode
  setRecordingMode: (isRecording, result) =>
    ipcRenderer.invoke('window:set-recording-mode', Boolean(isRecording), result),
  onRecordingStopped: (callback) => subscribe('recording:stopped', callback),

  // Live recording capture & checkpoints
  createCheckpoint: (elapsedSeconds) =>
    ipcRenderer.invoke('recording:checkpoint', elapsedSeconds),
  onRecordingStep: (callback) => subscribe('recording:step', callback),

  // Persistent local workflow store
  loadStore: () => ipcRenderer.invoke('store:load'),
  saveStore: (data) => ipcRenderer.invoke('store:save', data),

  // Global hotkey triggers
  syncHotkeys: (payload) => ipcRenderer.invoke('hotkeys:sync', payload),
  onTriggerFlow: (callback) => subscribe('flow:trigger', callback),

  // Folder picker & OS shell helpers
  pickFolder: () => ipcRenderer.invoke('dialog:pick-folder'),
  openFolder: (folderPath) => ipcRenderer.invoke('shell:open-folder', folderPath),

  // Real flow execution, approval gates & checkpoint rollback
  runFlow: (payload) => ipcRenderer.invoke('flow:run', payload),
  resolveApproval: (runId, decision) =>
    ipcRenderer.invoke('flow:resolve-approval', { runId, decision }),
  rollbackRun: (runId) => ipcRenderer.invoke('flow:rollback', runId),
  onFlowEvent: (callback) => subscribe('flow:event', callback),
})
