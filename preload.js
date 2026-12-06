const { contextBridge, ipcRenderer } = require('electron');

// the renderer runs sandboxed with context isolation on, so it reaches the
// main process only through the small API exposed here
contextBridge.exposeInMainWorld('inkwell', {
  listNotes: () => ipcRenderer.invoke('notes:list'),
  saveNote: (note) => ipcRenderer.invoke('notes:save', note),
  deleteNote: (id) => ipcRenderer.invoke('notes:delete', id),

  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),

  // forwards the note plus the user's saved pandoc flags to the exporter
  exportPdf: (payload) => ipcRenderer.invoke('export-pdf', payload),
  revealInFolder: (targetPath) => ipcRenderer.invoke('reveal-in-folder', targetPath),

  // fired when a note arrives through an inkwell:// share link
  onImportNote: (cb) => ipcRenderer.on('import-note', (_event, content) => cb(content)),
});
