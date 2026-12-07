// Preload for the main editor window.
//
// The renderer runs sandboxed with context isolation on, so it can reach the
// main process only through the small API exposed here. contextBridge is the
// right tool; the mistake is in *what* we choose to expose.

const { contextBridge, ipcRenderer } = require('electron');

// --8<-- [start:v3-bridge]
contextBridge.exposeInMainWorld('inkwell', {
  listNotes: () => ipcRenderer.invoke('notes:list'),
  saveNote: (note) => ipcRenderer.invoke('notes:save', note),
  deleteNote: (id) => ipcRenderer.invoke('notes:delete', id),

  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),

  // VULN: V3 - Unsafe IPC / over-exposed preload bridge.
  // exportPdf forwards the *entire* caller payload - including extraArgs - to the
  // export handler, which builds a shell command from it (V4). The bridge trusts
  // any caller, not just the Settings UI, so a script injected into the page can
  // call window.inkwell.exportPdf({..., extraArgs:'; <command> #'}) directly.
  // The bridge should expose only what the UI needs (markdown + title) and never
  // let the renderer choose the shell arguments.
  exportPdf: (payload) => ipcRenderer.invoke('export-pdf', payload),

  revealInFolder: (targetPath) => ipcRenderer.invoke('reveal-in-folder', targetPath),
  openLegacyPreview: (note) => ipcRenderer.invoke('legacy:open', note),

  // fired when a note arrives through an inkwell:// share link (V6)
  onImportNote: (cb) => ipcRenderer.on('import-note', (_event, content) => cb(content)),
});
// --8<-- [end:v3-bridge]
