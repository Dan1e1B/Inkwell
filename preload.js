const { ipcRenderer } = require('electron');

window.inkwell = {
  exportPdf: (payload) => ipcRenderer.invoke('export-pdf', payload),
  revealInFolder: (targetPath) => ipcRenderer.invoke('reveal-in-folder', targetPath),
};
