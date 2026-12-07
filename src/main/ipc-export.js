// IPC handlers for "Export as PDF" and for the settings file.
//
// Export shells out to the user's pandoc install. A power-user setting lets you
// pass extra pandoc flags (--toc, a custom --template, ...). That one
// convenience is what turns an ordinary renderer bug into remote code
// execution: see the command built below.

const path = require('path');
const fs = require('fs');
const os = require('os');
const { exec } = require('child_process');
const { app, ipcMain, dialog, shell } = require('electron');

const SETTINGS_PATH = path.join(os.homedir(), '.inkwell-settings.json');

function getSettings() {
  try {
    return { pandocArgs: '', theme: 'light', ...JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8')) };
  } catch {
    return { pandocArgs: '', theme: 'light' };
  }
}

function registerExportHandlers() {
  ipcMain.handle('settings:get', () => getSettings());

  ipcMain.handle('settings:save', (_event, newSettings) => {
    fs.writeFileSync(SETTINGS_PATH, JSON.stringify(newSettings, null, 2), 'utf8');
    return { ok: true };
  });

  ipcMain.handle('reveal-in-folder', (_event, targetPath) => {
    shell.showItemInFolder(targetPath);
  });

  // VULN: V4 - OS command injection / XSS escalating to RCE (CWE-78).
  // `extraArgs` is interpolated into a shell string and handed to exec(). The
  // settings UI only ever sends benign pandoc flags, but the IPC channel does
  // not know or care who the caller is, so any renderer code (including a
  // script injected via V1/V2) can call it with its own `extraArgs` such as
  // '; touch /tmp/pwned #' and run an arbitrary command in the main process.
  // The fix is to never build a shell string from caller input: use
  // execFile('pandoc', [tmpMd, '-o', filePath]) and drop extraArgs, or
  // validate it against a strict allow-list of known pandoc flags.
  // --8<-- [start:v4-handler]
  ipcMain.handle('export-pdf', async (_event, { markdown, title, extraArgs }) => {
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Export as PDF',
      defaultPath: path.join(app.getPath('documents'), `${title || 'note'}.pdf`),
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    });
    if (canceled || !filePath) return { ok: false, canceled: true };

    const tmpMd = path.join(os.tmpdir(), `inkwell-export-${Date.now()}.md`);
    fs.writeFileSync(tmpMd, markdown, 'utf8');

    return new Promise((resolve) => {
      const cmd = `pandoc "${tmpMd}" -o "${filePath}" ${extraArgs || ''}`; // VULN: V4
      exec(cmd, (error, _stdout, stderr) => {
        fs.unlink(tmpMd, () => {});
        if (error) {
          resolve({ ok: false, error: stderr || error.message });
        } else {
          resolve({ ok: true, filePath });
        }
      });
    });
  });
  // --8<-- [end:v4-handler]
}

module.exports = { registerExportHandlers };
