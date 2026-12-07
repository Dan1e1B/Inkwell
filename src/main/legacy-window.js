// The "legacy preview" window (opt-in).
//
// Older Inkwell builds opened a note in a separate, pop-out preview window. That
// window predates the security hardening of the main editor and is kept here,
// unchanged, as a teaching example of what the webPreferences flags actually
// protect against. The main editor window is secure; this one is not, and the
// two vulnerabilities it carries (V7 and V8) only exist because of that.

const path = require('path');
const { BrowserWindow, ipcMain } = require('electron');

function openLegacyPreview(note) {
  const win = new BrowserWindow({
    width: 640,
    height: 560,
    title: 'Legacy preview',
    // --8<-- [start:v7-webprefs]
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'legacy-preload.js'),
      // VULN: V7 - Insecure BrowserWindow configuration.
      // This is the Discord-era configuration (see CoinDef's figure): context
      // isolation off, sandbox off. With contextIsolation:false the page and
      // the preload share one JavaScript world, so the page can read and
      // overwrite anything the preload touches - including built-in prototypes
      // (V8). sandbox:false removes the OS-level sandbox from the renderer.
      // The fix is simply the secure baseline the main window already uses:
      // contextIsolation:true, sandbox:true, nodeIntegration:false.
      nodeIntegration: false,
      contextIsolation: false,
      sandbox: false,
      // The note is passed to the preload as a launch argument so the preload
      // can place it on the page before the page's own script runs.
      additionalArguments: ['--note=' + encodeURIComponent(JSON.stringify(note || {}))],
    },
    // --8<-- [end:v7-webprefs]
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
