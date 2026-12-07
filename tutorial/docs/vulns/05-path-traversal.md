# V5. Path traversal via unvalidated IPC input

!!! abstract "What you'll learn"
    - Why IPC handlers must validate every argument, not trust the UI
    - How an unchecked identifier becomes an arbitrary-file write
    - How to anchor filesystem paths safely

**PIC class:** Path traversal (§4.5 CWE-22). The PIC flags this as the next class
worth adding to the taxonomy; it is the third most common weakness in the dataset.

## Vulnerable code

Inkwell stores each note as one file, named after the note's `id`. A tiny helper turns
an `id` into a file path:

```js
function noteFilePath(id) {
  return path.join(NOTES_DIR, `${id}.md`);
}
```

That is the whole bug, in one line. `path.join` just glues path pieces together; it
does not keep you inside `NOTES_DIR`. If `id` contains `../` (the "go up one folder"
sequence), the result climbs out of the notes folder. Nothing here checks that `id` is
a plain name.

Now see where the helper is used:

```js
ipcMain.handle('notes:save', (_event, note) => {
  ensureNotesDir();
  fs.writeFileSync(noteFilePath(note.id), serializeNote(note), 'utf8');
  return { ok: true };
});
```

`notes:save` writes to `noteFilePath(note.id)`, and `notes:delete` deletes
`noteFilePath(id)`. Both take the id straight from the renderer.

## Exploit (benign PoC)

Open the main window's DevTools and save a "note" whose id climbs out of the folder
(from
[`exploits/v5-path-traversal.md`](https://github.com/Dan1e1B/Inkwell/blob/main/exploits/v5-path-traversal.md)):

```js
window.inkwell.saveNote({
  id: '../../../../../../tmp/inkwell-traversal-proof',
  title: 'x',
  body: 'written outside the notes folder',
  updated: Date.now(),
})
```

Step by step:

1. The id is `../../../../../../tmp/inkwell-traversal-proof`.
2. `path.join(NOTES_DIR, id + '.md')` resolves to `/tmp/inkwell-traversal-proof.md`;
   the `../` sequences cancel out `NOTES_DIR` entirely.
3. The handler writes the file there.

Confirm it escaped the notes folder:

```bash
cat /tmp/inkwell-traversal-proof.md
```

A traversal id passed to `notes:delete` would likewise delete an arbitrary `.md` file.

## Why it works

The handler treated `id` as a trusted, well-formed name. But it arrives over IPC from
the renderer, the same renderer that renders untrusted note content. And because an
imported note's `id` can be influenced by content from a
[share link](06-deep-link-mpv.md), this is reachable without the user ever opening
DevTools.

## Fix

Validate the identifier before building any path, and reject anything that is not a
simple name:

```js
function noteFilePath(id) {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) {
    throw new Error('invalid note id');
  }
  return path.join(NOTES_DIR, `${id}.md`);
}
```

The regular expression `^[A-Za-z0-9_-]+$` means "letters, digits, underscores and
dashes only," so no slashes, no dots, no `../`. As defence in depth, you can also
resolve the final path and confirm it still starts with `NOTES_DIR`.

!!! tip "Best practice"
    Validate IPC arguments in the handler, every time. "The UI only ever sends good
    values" is not a security property, because the UI is reachable by untrusted code.

## How detection tools see it

Path traversal is a classic taint-analysis target: untrusted input flowing into a
filesystem path. The tools in the PIC's related work focus on the Electron-specific
RCE chains rather than CWE-22 specifically, part of why the PIC proposes adding it to
the taxonomy. A reminder that the well-known web weaknesses still apply inside
Electron.

## Get the final file

[:material-file-code-outline: View ipc-notes.js on GitHub](https://github.com/Dan1e1B/Inkwell/blob/main/src/main/ipc-notes.js){ .md-button }
[:material-download: Download ipc-notes.js](https://raw.githubusercontent.com/Dan1e1B/Inkwell/main/src/main/ipc-notes.js){ .md-button }

→ Next: [V6. Deep-link message progression](06-deep-link-mpv.md)
