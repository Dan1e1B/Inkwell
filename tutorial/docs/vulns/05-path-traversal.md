# V5. Path traversal via unvalidated IPC input

!!! abstract "What you'll learn"
    - Why IPC handlers must validate every argument, not just trust the UI
    - How an unchecked identifier becomes an arbitrary-file write
    - How to anchor filesystem paths safely

**PIC class:** Path traversal (§4.5 CWE-22). The PIC flags this as the next class
worth adding to the taxonomy — it is the third most common weakness in the dataset.

## Vulnerable code

Notes are stored one file per note. The filename is derived from the note `id`:

```js title="src/main/ipc-notes.js"
--8<-- "src/main/ipc-notes.js"
```

`noteFilePath(id)` joins the `id` straight into a path. The handlers `notes:save`
and `notes:delete` then read and write that path. Nothing checks that the id stays
inside the notes folder.

## Exploit (benign PoC)

From the main window's DevTools console (see [`exploits/v5-path-traversal.md`](https://github.com/Dan1e1B/Inkwell/blob/main/exploits/v5-path-traversal.md)):

```js
window.inkwell.saveNote({
  id: '../../../../../../tmp/inkwell-traversal-proof',
  title: 'x',
  body: 'written outside the notes folder',
  updated: Date.now(),
})
```

The file lands in `/tmp`, not in `~/Documents/Inkwell Notes`:

```bash
cat /tmp/inkwell-traversal-proof.md
```

A traversal `id` passed to `notes:delete` would likewise delete an arbitrary `.md`
file.

## Why it works

`path.join('/notes', '../../../../tmp/evil')` resolves *out* of `/notes`. The
handler treated the `id` as a trusted slug, but it arrives over IPC from the
renderer — the same renderer that renders untrusted note content. Because a note's
`id` can be influenced by imported content ([V6](06-deep-link-mpv.md)), this is
reachable without the user ever opening DevTools.

## Fix

Validate the identifier, and anchor the result inside the notes directory:

```diff
 function noteFilePath(id) {
+  if (!/^[A-Za-z0-9_-]+$/.test(id)) {
+    throw new Error('invalid note id');
+  }
   return path.join(NOTES_DIR, `${id}.md`);
 }
```

As defence in depth, resolve the final path and confirm it is still a child of
`NOTES_DIR` (`path.resolve(p).startsWith(path.resolve(NOTES_DIR) + path.sep)`)
before any filesystem call.

!!! tip "Best practice"
    Validate IPC arguments at the handler, every time. "The UI only ever sends
    good values" is not a security property — the UI is attacker-reachable.

## How detection tools see it

Path traversal is a classic taint-analysis target: untrusted input flowing into a
filesystem path. The dynamic and static tools in the PIC's related work focus on
the Electron-specific RCE chains rather than CWE-22 specifically, which is part of
why the PIC proposes adding it to the taxonomy — a reminder that the well-known web
weaknesses still apply inside Electron.

→ Next: [V6. Deep-link message progression](06-deep-link-mpv.md)
