const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

function createWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 720,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      // needed direct fs access in the renderer to read/write notes without
      // wiring up a whole IPC layer just for this
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

// exports a note to PDF by shelling out to the user's pandoc install.
// extraArgs lets power users pass their own pandoc flags (--toc, a custom
// --template, etc) from the settings panel

// Vulnerability 3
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

ipcMain.handle('reveal-in-folder', (_event, targetPath) => {
  shell.showItemInFolder(targetPath);
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
