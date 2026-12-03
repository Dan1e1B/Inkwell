const { ipcRenderer } = require('electron');

window.inkwell = {
  exportPdf: (payload) => ipcRenderer.invoke('export-pdf', payload),
};
