const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');
const http = require('http');
const https = require('https');

const NOTES_DIR = path.join(os.homedir(), 'Documents', 'Inkwell Notes');
const SETTINGS_PATH = path.join(os.homedir(), '.inkwell-settings.json');

function createWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 720,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

// ---------------- notes storage ----------------
// notes are plain markdown files with a tiny frontmatter header, so they're
// still readable/editable outside the app if I ever need to

function ensureNotesDir() {
  if (!fs.existsSync(NOTES_DIR)) {
    fs.mkdirSync(NOTES_DIR, { recursive: true });
  }
}

function noteFilePath(id) {
  return path.join(NOTES_DIR, `${id}.md`);
}

function parseNoteFile(raw) {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) {
    return { title: 'Untitled note', updated: Date.now(), body: raw };
  }
  const meta = {};
  for (const line of match[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    meta[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return {
    title: meta.title || 'Untitled note',
    updated: meta.updated ? Date.parse(meta.updated) : Date.now(),
    body: match[2].replace(/\n$/, ''),
  };
}

function serializeNote(note) {
  return `---\ntitle: ${note.title}\nupdated: ${new Date(note.updated).toISOString()}\n---\n${note.body}\n`;
}

function seedWelcomeNote() {
  const note = {
    id: 'welcome',
    title: 'Welcome to Inkwell',
    body:
      'This is a tiny notebook for lecture notes, todo lists, and half-finished blog posts.\n\n' +
      'Everything you write is saved as a plain markdown file in `Documents/Inkwell Notes`, ' +
      'so it is still yours even if you stop using the app.\n\n' +
      'Small trick: wrap any expression in double curly braces and it gets computed in the ' +
      'preview, e.g. {{ 3 * 40 + 15 }}, handy for grade math.',
    updated: Date.now(),
  };
  fs.writeFileSync(noteFilePath(note.id), serializeNote(note), 'utf8');
  return note;
}

ipcMain.handle('notes:list', () => {
  ensureNotesDir();
  let notes = fs
    .readdirSync(NOTES_DIR)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const raw = fs.readFileSync(path.join(NOTES_DIR, f), 'utf8');
      return { id: f.slice(0, -3), ...parseNoteFile(raw) };
    })
    .sort((a, b) => b.updated - a.updated);

  if (notes.length === 0) {
    notes = [seedWelcomeNote()];
  }
  return { notesDir: NOTES_DIR, notes };
});

ipcMain.handle('notes:save', (_event, note) => {
  ensureNotesDir();
  fs.writeFileSync(noteFilePath(note.id), serializeNote(note), 'utf8');
  return { ok: true };
});

ipcMain.handle('notes:delete', (_event, id) => {
  const p = noteFilePath(id);
  if (fs.existsSync(p)) fs.unlinkSync(p);
  return { ok: true };
});

// ---------------- settings ----------------

ipcMain.handle('settings:get', () => {
  try {
    return { pandocArgs: '', theme: 'light', ...JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8')) };
  } catch {
    return { pandocArgs: '', theme: 'light' };
  }
});

ipcMain.handle('settings:save', (_event, newSettings) => {
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(newSettings, null, 2), 'utf8');
  return { ok: true };
});

// ---------------- export ----------------
// exports a note to PDF by shelling out to the user's pandoc install.
// extraArgs lets power users pass their own pandoc flags (--toc, a custom
// --template, etc) from the settings panel

// Vulnerability 3 - Command Injection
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
  shell.showItemInFolder(targetPath || NOTES_DIR);
});

// ---------------- shared-note links ----------------
// lets people share a note by link, like obsidian:// or zotero://. Clicking
// inkwell://open?src=<url> opens the app and imports the note at that url.
app.setAsDefaultProtocolClient('inkwell');

function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https') ? https : http;
    lib.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

// Vulnerability 4 - Message Progression (deep link -> main fetch -> renderer)
async function handleDeepLink(uri) {
  const win = BrowserWindow.getAllWindows()[0];
  if (!win || !uri || !uri.startsWith('inkwell://')) return;
  const src = new URL(uri).searchParams.get('src');
  if (!src) return;
  const content = await fetchUrl(src);          // fetches whatever url the link points at
  win.webContents.send('import-note', content); // hands the fetched markdown to the renderer
}

// only one running copy, so a second launch forwards its link instead
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // link arrives while the app is already open (Linux / Windows)
  app.on('second-instance', (_event, argv) => {
    const uri = argv.find((a) => a.startsWith('inkwell://'));
    if (uri) handleDeepLink(uri);
  });

  // link arrives on macOS
  app.on('open-url', (_event, uri) => handleDeepLink(uri));

  app.whenReady().then(() => {
    createWindow();
    // link used to launch the app in the first place
    const uri = process.argv.find((a) => a.startsWith('inkwell://'));
    if (uri) setTimeout(() => handleDeepLink(uri), 800);
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
