// Renderer for the main editor window.
//
// marked is loaded as a plain browser script in index.html, so it is available
// as a global here (the renderer is sandboxed and has no require). All
// privileged work (file I/O, export, opening windows) goes through the
// window.inkwell bridge set up by the preload.

marked.setOptions({ breaks: true });

let notes = [];
let activeId = null;
let notesDir = '';
let settings = { pandocArgs: '', theme: 'light' };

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

// --8<-- [start:v2-code-injection]
// quick little convenience for study notes: {{ 2 + 2 }} is computed in the preview.
//
// VULN: V2 - Code injection into an eval-family sink (CWE-94).
// The text between the braces is any note content, and it is handed straight to
// new Function and executed in the renderer. Besides doing arithmetic, a note
// can run arbitrary JavaScript, e.g. {{ window.inkwell.exportPdf({markdown:'x',
// title:'t', extraArgs:'; touch /tmp/pwned #'}) }}, which reaches the export
// bridge (V3) and the command sink (V4). The fix is to not evaluate note content
// as code: parse a tiny arithmetic grammar, or drop the feature.
function expandInlineCalc(text) {
  return text.replace(/\{\{([^{}]+)\}\}/g, (_match, expr) => {
    try {
      const value = new Function(`return (${expr});`)(); // VULN: V2
      return `<span class="calc-chip">${value}</span>`;
    } catch (err) {
      return `<span class="calc-chip calc-error">#ERR</span>`;
    }
  });
}
// --8<-- [end:v2-code-injection]

// --8<-- [start:v1-unsanitised-html]
// VULN: V1 - Unsanitised content rendered as HTML (DOM-based XSS).
// marked.parse turns the note into an HTML string, which is written to the DOM
// with innerHTML and no sanitiser. A note body can therefore inject arbitrary
// markup. Script does not run from a plain innerHTML assignment, but event
// handlers do: an <img src=x onerror=...> or an <iframe srcdoc=...> fires and
// becomes the entry point for the chain into V3/V4. The fix is to sanitise the
// HTML (e.g. DOMPurify.sanitize) before inserting it, or render to text.
function renderPreview() {
  const note = activeNote();
  previewEl.innerHTML = note ? marked.parse(expandInlineCalc(note.body)) : ''; // VULN: V1
}
// --8<-- [end:v1-unsanitised-html]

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

async function newNote() {
  const note = { id: `note-${Date.now()}`, title: '', body: '', updated: Date.now() };
  await window.inkwell.saveNote(note);
  notes = [note, ...notes];
  selectNote(note.id);
  titleInput.focus();
}

async function deleteActiveNote() {
  const note = activeNote();
  if (!note) return;
  if (!confirm(`Delete "${note.title || 'Untitled note'}"? This can't be undone.`)) return;

  await window.inkwell.deleteNote(note.id);
  notes = notes.filter((n) => n.id !== note.id);

  if (notes.length === 0) {
    // main seeds a fresh welcome note when the folder is empty
    const { notes: reloaded } = await window.inkwell.listNotes();
    notes = reloaded;
  }
  selectNote(notes[0].id);
}

let saveTimer = null;
function scheduleSave(note) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => window.inkwell.saveNote(note), 400);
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

function applyTheme() {
  document.documentElement.dataset.theme = settings.theme;
}

const settingsModal = document.getElementById('settings-modal');
const pandocArgsInput = document.getElementById('pandoc-args-input');
const notesFolderDisplay = document.getElementById('notes-folder-display');

document.getElementById('theme-toggle-btn').addEventListener('click', () => {
  settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
  window.inkwell.saveSettings(settings);
  applyTheme();
});

document.getElementById('settings-btn').addEventListener('click', () => {
  pandocArgsInput.value = settings.pandocArgs || '';
  notesFolderDisplay.value = notesDir;
  settingsModal.classList.remove('hidden');
});

document.getElementById('settings-cancel').addEventListener('click', () => {
  settingsModal.classList.add('hidden');
});

document.getElementById('settings-save').addEventListener('click', () => {
  settings.pandocArgs = pandocArgsInput.value;
  window.inkwell.saveSettings(settings);
  settingsModal.classList.add('hidden');
});

document.getElementById('reveal-folder-btn').addEventListener('click', () => {
  window.inkwell.revealInFolder(notesDir);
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
    flashStatus(`Export failed, is pandoc installed? (${result.error})`, true);
  }
}

document.getElementById('export-btn').addEventListener('click', () => {
  const note = activeNote();
  if (note) exportAsPdf(note);
});

document.getElementById('legacy-preview-btn').addEventListener('click', () => {
  const note = activeNote();
  if (note) window.inkwell.openLegacyPreview(note);
});

window.inkwell.onImportNote(async (content) => {
  const note = { id: `note-${Date.now()}`, title: 'Imported note', body: content, updated: Date.now() };
  await window.inkwell.saveNote(note);
  notes = [note, ...notes];
  selectNote(note.id);
});

// ---------------- startup ----------------

async function init() {
  settings = await window.inkwell.getSettings();
  applyTheme();

  const listing = await window.inkwell.listNotes();
  notesDir = listing.notesDir;
  notes = listing.notes;
  activeId = notes[0].id;

  renderNoteList();
  renderEditor();
}

init();
