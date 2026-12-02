// --- temporary in-memory notes, just so the UI has something to show ---
// this will be replaced with real file-backed notes soon
const sampleNotes = [
  {
    id: '1',
    title: 'Welcome to Inkwell',
    body: 'This is a tiny notebook for lecture notes, todo lists, and half-finished blog posts.\n\nType markdown on the left, see it rendered on the right.',
    updated: Date.now(),
  },
  {
    id: '2',
    title: 'Linear Algebra — week 7',
    body: '## Eigenvalues\n\nRemember: `det(A - λI) = 0`\n\n- find characteristic polynomial\n- solve for λ\n- plug back in for eigenvectors',
    updated: Date.now() - 1000 * 60 * 60 * 5,
  },
];

let notes = sampleNotes;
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

function renderPreview() {
  const note = activeNote();
  // very small placeholder renderer for now — proper markdown comes later
  previewEl.textContent = note ? note.body : '';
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
  const note = { id: String(Date.now()), title: '', body: '', updated: Date.now() };
  notes = [note, ...notes];
  selectNote(note.id);
  titleInput.focus();
}

titleInput.addEventListener('input', () => {
  const note = activeNote();
  note.title = titleInput.value;
  note.updated = Date.now();
  renderNoteList();
});

bodyInput.addEventListener('input', () => {
  const note = activeNote();
  note.body = bodyInput.value;
  note.updated = Date.now();
  renderPreview();
  updateWordCount();
  renderNoteList();
});

document.getElementById('new-note-btn').addEventListener('click', newNote);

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

renderNoteList();
renderEditor();
