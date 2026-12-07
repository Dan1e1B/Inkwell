// The "legacy preview" window (opt-in).
//
// Older Inkwell builds opened a note in a separate, pop-out preview window. That
// window predates the security hardening of the main editor and is kept here as a
// teaching example of what the webPreferences flags protect against. The main
// editor window is secure; this one is not, and V7 and V8 only exist because of it.

const path = require('path');
const { BrowserWindow, ipcMain } = require('electron');

function openLegacyPreview(note) {
  const win = new BrowserWindow({
    width: 640,
    height: 560,
    title: 'Legacy preview',
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'legacy-preload.js'),
      // VULN: V7 - insecure config: context isolation and sandbox disabled (Discord-era).
      nodeIntegration: false,
      contextIsolation: false,
      sandbox: false,
      additionalArguments: ['--note=' + encodeURIComponent(JSON.stringify(note || {}))],
    },
  });

  win.loadFile(path.join(__dirname, '..', 'renderer', 'legacy-preview.html'));
  return win;
}

function registerLegacyWindow() {
  ipcMain.handle('legacy:open', (_event, note) => {
    openLegacyPreview(note);
    return { ok: true };
  });
}

module.exports = { registerLegacyWindow, openLegacyPreview };
