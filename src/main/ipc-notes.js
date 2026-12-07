// IPC handlers for note CRUD.
//
// The renderer is sandboxed and cannot touch the filesystem, so every read and
// write goes through these handlers. The note id arriving here is attacker input.

const path = require('path');
const fs = require('fs');
const { ipcMain } = require('electron');

const {
  NOTES_DIR,
  ensureNotesDir,
  parseNoteFile,
  serializeNote,
  seedWelcomeNote,
} = require('./notes-store');

// VULN: V5 - path traversal: id is joined into a path with no validation.
function noteFilePath(id) {
  return path.join(NOTES_DIR, `${id}.md`);
}

function listNotes() {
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
    notes = [seedWelcomeNote(noteFilePath)];
  }
  return { notesDir: NOTES_DIR, notes };
}

function registerNoteHandlers() {
  ipcMain.handle('notes:list', () => listNotes());

  ipcMain.handle('notes:save', (_event, note) => {
    ensureNotesDir();
    fs.writeFileSync(noteFilePath(note.id), serializeNote(note), 'utf8'); // VULN: V5
    return { ok: true };
  });

  ipcMain.handle('notes:delete', (_event, id) => {
    const p = noteFilePath(id); // VULN: V5
    if (fs.existsSync(p)) fs.unlinkSync(p);
    return { ok: true };
  });
}

module.exports = { registerNoteHandlers, noteFilePath };
