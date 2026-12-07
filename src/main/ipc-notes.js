// IPC handlers for note CRUD.
//
// The renderer is sandboxed and cannot touch the filesystem, so every read and
// write goes through these handlers. That makes this file the trust boundary:
// the `note.id` and `id` values arriving here come from the renderer, which in
// turn renders untrusted note content, so they must be treated as attacker
// input.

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

// Turn a note id into the file it is stored in.
//
// VULN: V5 - Missing IPC input validation -> path traversal (CWE-22).
// The id is concatenated straight into a path with no check that it stays
// inside NOTES_DIR. An id like "../../../../tmp/evil" (or one that deletes a
// file outside the notes folder) escapes the notes directory entirely. The fix
// is to reject anything that is not a plain slug, e.g.
//   if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error('bad note id');
// or to anchor with path.basename(id).
// --8<-- [start:v5-path]
function noteFilePath(id) {
  return path.join(NOTES_DIR, `${id}.md`);
}
// --8<-- [end:v5-path]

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

  // --8<-- [start:v5-handlers]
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
  // --8<-- [end:v5-handlers]
}

module.exports = { registerNoteHandlers, noteFilePath };
