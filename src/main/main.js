// Inkwell - main process entry point.
//
// This file is deliberately small: it only creates the main editor window and
// wires up the pieces that live in the sibling modules. Each feature that can
// go wrong from a security point of view has its own module so that the
// tutorial can show one concern at a time:
//
//   ipc-notes.js     note CRUD over IPC        (V5 path traversal)
//   ipc-export.js    "Export as PDF" + settings (V4 command-injection sink)
//   deep-link.js     the inkwell:// share link  (V6 message-progression chain)
//   legacy-window.js the optional legacy window  (V7 config, V8 prototype pollution)
//
// The main editor window itself keeps every protection switched on; the
// interesting flaws live behind IPC and in the opt-in legacy window.

const { app, BrowserWindow } = require('electron');
const path = require('path');

const { registerNoteHandlers } = require('./ipc-notes');
const { registerExportHandlers } = require('./ipc-export');
const { registerDeepLink, handleLaunchArgs } = require('./deep-link');
const { registerLegacyWindow } = require('./legacy-window');

// --8<-- [start:create-main-window]
function createMainWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 720,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      // Secure baseline for the editor window (see Electron's Table 1 of
      // security-relevant flags). The renderer has no require, no Node globals
      // and does not share a context with the preload. Any bug in here has to
      // cross the IPC boundary to do real damage.
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  return win;
}
// --8<-- [end:create-main-window]

// Only one running copy of the app, so a second launch forwards its link to the
// first instance instead of starting over.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  registerNoteHandlers();
  registerExportHandlers();
  registerLegacyWindow();
  registerDeepLink(app);

  app.whenReady().then(() => {
    createMainWindow();
    handleLaunchArgs(process.argv);
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
