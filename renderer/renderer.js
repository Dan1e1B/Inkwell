const fs = require('fs');
const path = require('path');
const os = require('os');
const { marked } = require('marked');

marked.setOptions({ breaks: true });

const NOTES_DIR = path.join(os.homedir(), 'Documents', 'Inkwell Notes');

function ensureNotesDir() {
  if (!fs.existsSync(NOTES_DIR)) {
    fs.mkdirSync(NOTES_DIR, { recursive: true });
  }
}

function noteFilePath(id) {
  return path.join(NOTES_DIR, `${id}.md`);
}

// notes are plain markdown files with a tiny frontmatter header, so they're
// still readable/editable outside the app if I ever need to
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

function loadNotes() {
  ensureNotesDir();
  const files = fs.readdirSync(NOTES_DIR).filter((f) => f.endsWith('.md'));
  return files
    .map((f) => {
      const raw = fs.readFileSync(path.join(NOTES_DIR, f), 'utf8');
      return { id: f.slice(0, -3), ...parseNoteFile(raw) };
    })
    .sort((a, b) => b.updated - a.updated);
}

function saveNote(note) {
  ensureNotesDir();
  fs.writeFileSync(noteFilePath(note.id), serializeNote(note), 'utf8');
}

function deleteNoteFile(id) {
  const p = noteFilePath(id);
  if (fs.existsSync(p)) fs.unlinkSync(p);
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
      'preview, e.g. {{ 3 * 40 + 15 }} — handy for grade math.',
    updated: Date.now(),
  };
  saveNote(note);
  return note;
}

let notes = loadNotes();
if (notes.length === 0) {
  notes = [seedWelcomeNote()];
}
let activeId = notes[0].id;

const noteListEl = document.getElementById('note-list');
const titleInput = document.getElementById('note-title');
const bodyInput = document.getElementById('note-body');
const previewEl = document.getElementById('note-preview');
const updatedEl = document.getElementById('note-updated');
const wordCountEl = document.getElementById('word-count');
const editorBody = document.getElementById('editor-body');

function activeNote() {
  return notes.find((n) => n.id === activeId);
}

function formatRelativeDate(ts) {
  const diffMin = Math.round((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ts).toLocaleDateString();
}

function renderNoteList() {
  noteListEl.innerHTML = '';

  if (notes.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'note-list-empty';
    empty.textContent = 'No notes yet';
    noteListEl.appendChild(empty);
    return;
  }

  for (const note of notes) {
    const li = document.createElement('li');
    li.className = 'note-item' + (note.id === activeId ? ' active' : '');
    li.dataset.id = note.id;

    const title = document.createElement('div');
    title.className = 'note-item-title';
    title.textContent = note.title || 'Untitled note';

    const snippet = document.createElement('div');
    snippet.className = 'note-item-snippet';
    snippet.textContent = note.body.replace(/\n/g, ' ').slice(0, 80);

    const date = document.createElement('div');
    date.className = 'note-item-date';
    date.textContent = formatRelativeDate(note.updated);

    li.append(title, snippet, date);
    li.addEventListener('click', () => selectNote(note.id));
    noteListEl.appendChild(li);
  }
}

// quick little convenience for study notes: {{ 2 + 2 }} shows up as a
// computed chip in the preview, handy for grade calculations etc.
function expandInlineCalc(text) {
  return text.replace(/\{\{([^{}]+)\}\}/g, (_match, expr) => {
    try {
      const value = new Function(`return (${expr});`)();
      return `<span class="calc-chip">${value}</span>`;
    } catch (err) {
      return `<span class="calc-chip calc-error">#ERR</span>`;
    }
  });
}

function renderPreview() {
  const note = activeNote();
  previewEl.innerHTML = note ? marked.parse(expandInlineCalc(note.body)) : '';
}

function renderEditor() {
  const note = activeNote();
  if (!note) return;
  titleInput.value = note.title;
  bodyInput.value = note.body;
  updatedEl.textContent = 'edited ' + formatRelativeDate(note.updated);
  renderPreview();
  updateWordCount();
}

function updateWordCount() {
  const words = bodyInput.value.trim().split(/\s+/).filter(Boolean).length;
  wordCountEl.textContent = `${words} word${words === 1 ? '' : 's'}`;
}

function selectNote(id) {
  activeId = id;
  renderNoteList();
  renderEditor();
}

function newNote() {
  const note = { id: `note-${Date.now()}`, title: '', body: '', updated: Date.now() };
  saveNote(note);
  notes = [note, ...notes];
  selectNote(note.id);
  titleInput.focus();
}

function deleteActiveNote() {
  const note = activeNote();
  if (!note) return;
  if (!confirm(`Delete "${note.title || 'Untitled note'}"? This can't be undone.`)) return;

  deleteNoteFile(note.id);
  notes = notes.filter((n) => n.id !== note.id);

  if (notes.length === 0) {
    notes = [seedWelcomeNote()];
  }
  selectNote(notes[0].id);
}

let saveTimer = null;
function scheduleSave(note) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveNote(note), 400);
}

titleInput.addEventListener('input', () => {
  const note = activeNote();
  note.title = titleInput.value;
  note.updated = Date.now();
  renderNoteList();
  scheduleSave(note);
});

bodyInput.addEventListener('input', () => {
  const note = activeNote();
  note.body = bodyInput.value;
  note.updated = Date.now();
  renderPreview();
  updateWordCount();
  renderNoteList();
  scheduleSave(note);
});

document.getElementById('new-note-btn').addEventListener('click', newNote);
document.getElementById('delete-note-btn').addEventListener('click', deleteActiveNote);

const WRAP_SYNTAX = { bold: '**', italic: '_', code: '`' };

function wrapSelection(syntax) {
  const start = bodyInput.selectionStart;
  const end = bodyInput.selectionEnd;
  const value = bodyInput.value;
  const selected = value.slice(start, end);

  bodyInput.value = value.slice(0, start) + syntax + selected + syntax + value.slice(end);
  bodyInput.focus();
  bodyInput.setSelectionRange(start + syntax.length, end + syntax.length);
  bodyInput.dispatchEvent(new Event('input'));
}

function insertLink() {
  const start = bodyInput.selectionStart;
  const end = bodyInput.selectionEnd;
  const value = bodyInput.value;
  const label = value.slice(start, end) || 'link text';
  const snippet = `[${label}](https://)`;

  bodyInput.value = value.slice(0, start) + snippet + value.slice(end);
  bodyInput.focus();
  const urlPos = start + label.length + 3;
  bodyInput.setSelectionRange(urlPos, urlPos + 8);
  bodyInput.dispatchEvent(new Event('input'));
}

document.querySelectorAll('.tool-btn[data-action]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const action = btn.dataset.action;
    if (action === 'link') insertLink();
    else wrapSelection(WRAP_SYNTAX[action]);
  });
});

document.querySelectorAll('.view-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.view-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    editorBody.className = 'editor-body mode-' + btn.dataset.view;
  });
});

document.getElementById('search-input').addEventListener('input', (e) => {
  const q = e.target.value.toLowerCase();
  document.querySelectorAll('.note-item').forEach((li) => {
    const note = notes.find((n) => n.id === li.dataset.id);
    const match = note.title.toLowerCase().includes(q) || note.body.toLowerCase().includes(q);
    li.style.display = match ? '' : 'none';
  });
});

// ---------------- settings ----------------

const SETTINGS_PATH = path.join(os.homedir(), '.inkwell-settings.json');

function loadSettings() {
  try {
    return { pandocArgs: '', theme: 'light', ...JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8')) };
  } catch {
    return { pandocArgs: '', theme: 'light' };
  }
}

function saveSettings(newSettings) {
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(newSettings, null, 2), 'utf8');
}

let settings = loadSettings();

function applyTheme() {
  document.documentElement.dataset.theme = settings.theme;
}
applyTheme();

document.getElementById('theme-toggle-btn').addEventListener('click', () => {
  settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
  saveSettings(settings);
  applyTheme();
});

const settingsModal = document.getElementById('settings-modal');
const pandocArgsInput = document.getElementById('pandoc-args-input');
const notesFolderDisplay = document.getElementById('notes-folder-display');

document.getElementById('settings-btn').addEventListener('click', () => {
  pandocArgsInput.value = settings.pandocArgs || '';
  notesFolderDisplay.value = NOTES_DIR;
  settingsModal.classList.remove('hidden');
});

document.getElementById('settings-cancel').addEventListener('click', () => {
  settingsModal.classList.add('hidden');
});

document.getElementById('settings-save').addEventListener('click', () => {
  settings.pandocArgs = pandocArgsInput.value;
  saveSettings(settings);
  settingsModal.classList.add('hidden');
});

document.getElementById('reveal-folder-btn').addEventListener('click', () => {
  window.inkwell.revealInFolder(NOTES_DIR);
});

// ---------------- export ----------------

const statusMsgEl = document.getElementById('status-msg');
let statusTimer = null;

function flashStatus(message, isError = false) {
  statusMsgEl.textContent = message;
  statusMsgEl.classList.toggle('status-error', isError);
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    statusMsgEl.textContent = '';
  }, 5000);
}

function exportAsHtml(note) {
  const outPath = path.join(NOTES_DIR, `${note.id}.html`);
  const html =
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${note.title}</title></head>` +
    `<body>${marked.parse(expandInlineCalc(note.body))}</body></html>`;
  fs.writeFileSync(outPath, html, 'utf8');
  flashStatus(`Exported to ${outPath}`);
}

async function exportAsPdf(note) {
  flashStatus('Exporting with pandoc…');
  const result = await window.inkwell.exportPdf({
    markdown: note.body,
    title: note.title || 'note',
    extraArgs: settings.pandocArgs,
  });
  if (result.canceled) {
    flashStatus('');
    return;
  }
  if (result.ok) {
    flashStatus(`Exported to ${result.filePath}`);
  } else {
    flashStatus(`Export failed — is pandoc installed? (${result.error})`, true);
  }
}

const exportBtn = document.getElementById('export-btn');
const exportMenu = document.getElementById('export-menu');

exportBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  exportMenu.classList.toggle('hidden');
});

document.addEventListener('click', () => exportMenu.classList.add('hidden'));

exportMenu.querySelectorAll('button[data-export]').forEach((btn) => {
  btn.addEventListener('click', () => {
    exportMenu.classList.add('hidden');
    const note = activeNote();
    if (!note) return;
    if (btn.dataset.export === 'html') exportAsHtml(note);
    if (btn.dataset.export === 'pdf') exportAsPdf(note);
  });
});

renderNoteList();
renderEditor();
