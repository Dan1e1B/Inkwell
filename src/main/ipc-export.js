// IPC handlers for "Export as PDF" and for the settings file.
//
// Export shells out to the user's pandoc install, with an optional power-user
// pandoc-flags setting. That convenience is what V4 abuses.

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
      // VULN: V4 - OS command injection: extraArgs is interpolated into a shell string.
      const cmd = `pandoc "${tmpMd}" -o "${filePath}" ${extraArgs || ''}`;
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
}

module.exports = { registerExportHandlers };
