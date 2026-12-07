// Plain-file note storage shared by the IPC handlers.
//
// Notes are stored as ordinary markdown files in Documents/Inkwell Notes, one
// file per note, with a small YAML-ish front matter block for the title and
// timestamp. There is nothing security-sensitive about the serialisation
// itself; the interesting part is how the note *id* is turned into a path,
// which lives in ipc-notes.js.

const path = require('path');
const fs = require('fs');
const os = require('os');

const NOTES_DIR = path.join(os.homedir(), 'Documents', 'Inkwell Notes');

function ensureNotesDir() {
  if (!fs.existsSync(NOTES_DIR)) {
    fs.mkdirSync(NOTES_DIR, { recursive: true });
  }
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

function seedWelcomeNote(noteFilePath) {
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

module.exports = {
  NOTES_DIR,
  ensureNotesDir,
  parseNoteFile,
  serializeNote,
  seedWelcomeNote,
};
