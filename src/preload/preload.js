// Preload for the main editor window.
//
// The renderer runs sandboxed with context isolation on, so it can reach the
// main process only through the small API exposed here. contextBridge is the
// right tool; the mistake is in what we choose to expose.

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('inkwell', {
  listNotes: () => ipcRenderer.invoke('notes:list'),
  saveNote: (note) => ipcRenderer.invoke('notes:save', note),
  deleteNote: (id) => ipcRenderer.invoke('notes:delete', id),

  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),

  // VULN: V3 - over-exposed bridge: forwards the whole payload (incl. extraArgs) to export-pdf.
  exportPdf: (payload) => ipcRenderer.invoke('export-pdf', payload),

  revealInFolder: (targetPath) => ipcRenderer.invoke('reveal-in-folder', targetPath),
  openLegacyPreview: (note) => ipcRenderer.invoke('legacy:open', note),

  onImportNote: (cb) => ipcRenderer.on('import-note', (_event, content) => cb(content)),
});
