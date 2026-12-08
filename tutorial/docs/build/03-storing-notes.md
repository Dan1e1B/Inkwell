# 3. Storing notes

!!! abstract "What you'll build in this step"
    Notes that persist. We save each note as a markdown file, load them on startup,
    and show them in the sidebar. This is where the first vulnerability sneaks in.

Remember from [chapter 2 of the internals group](../02-processes-and-ipc.md): the
renderer is sandboxed and cannot touch files. So all file work happens in the main
process, and the renderer asks for it over IPC.

## Where notes live

Create `src/main/notes-store.js`. It decides the folder and knows how to turn a note
into file text and back. The folder:

```js
const NOTES_DIR = path.join(app.getPath('documents'), 'Inkwell Notes');
```

It also has small helpers to read and write that format (a bit of front matter plus
the body). They are plumbing, not security relevant, so we will not walk through each
line; the key one is next.

## Turning an id into a file path

Create `src/main/ipc-notes.js`. Each note has an `id`, and we store it in a file named
after that id:

```js
function noteFilePath(id) {
  return path.join(NOTES_DIR, `${id}.md`);
}
```

!!! danger "Vulnerability introduced: V5 (path traversal)"
    `path.join` does not keep you inside `NOTES_DIR`. If `id` contains `../`, the path
    climbs out of the notes folder, and nothing here checks for that. This is
    [V5 (path traversal via unvalidated IPC input)](../vulns/05-path-traversal.md).
    We leave it unvalidated for now; the fix is in that chapter.

## The handlers

Still in `ipc-notes.js`, register the handlers the renderer will call. Listing notes
reads the folder:

```js
ipcMain.handle('notes:list', () => listNotes());
```

Saving writes the file, and deleting removes it:

```js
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
```

Both take their `id` straight from the renderer and hand it to `noteFilePath`, which
is why the V5 flaw above is reachable.

Finally, register these when the app starts by calling `registerNoteHandlers()` from
`main.js`.

## Exposing them to the page

The page cannot call `ipcMain` directly. Add three functions to the bridge in
`src/preload/preload.js`:

```js
listNotes: () => ipcRenderer.invoke('notes:list'),
saveNote: (note) => ipcRenderer.invoke('notes:save', note),
deleteNote: (id) => ipcRenderer.invoke('notes:delete', id),
```

!!! tip "Good habit: expose intents, not machinery"
    Each function wraps exactly one channel with a clear name. The page gets
    `window.inkwell.saveNote(...)` and nothing lower level. Keep bridges this narrow.
    In [step 5](05-export-and-settings.md) we break this habit, and that becomes
    [V3](../vulns/03-unsafe-ipc-preload.md).

## Wiring the renderer

Back in `src/renderer/renderer.js`, load the notes when the app starts and draw them:

```js
async function init() {
  const { notes } = await window.inkwell.listNotes();
  allNotes = notes;
  activeId = notes[0].id;
  renderSidebar();
  renderEditor();
}

init();
```

Then save whenever the user edits the textarea, and refresh the sidebar.

## The result

The sidebar now lists real notes loaded from disk, and selecting one shows its text
in the editor. The preview pane on the right is still empty, because we add the
markdown preview in the next step.

![The sidebar listing notes from disk, with the editor filled and the preview still empty](../images/app-step3-notes.png)

## The finished files

=== "src/main/ipc-notes.js"

    ```js
    --8<-- "src/main/ipc-notes.js"
    ```

=== "src/main/notes-store.js"

    ```js
    --8<-- "src/main/notes-store.js"
    ```

=== "src/preload/preload.js"

    ```js
    --8<-- "src/preload/preload.js"
    ```

→ Next: [Markdown preview](04-markdown-preview.md)
