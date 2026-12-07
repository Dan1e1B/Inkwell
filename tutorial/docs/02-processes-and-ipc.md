# 2. Processes and IPC

!!! abstract "What you'll learn"
    - The difference between the main process and renderer processes
    - Why the renderer cannot (and should not) touch the filesystem directly
    - How the two talk over IPC, one small piece at a time

## Concept

Like a modern browser, Electron does not run everything in one process. It splits
the app into two kinds of process, and the split is the whole point.

- **The main process** starts the app, has full Node.js and operating-system
  access, and creates windows. There is exactly one.
- **Renderer processes** each host one window and the web page inside it. By
  default they are sandboxed: they can draw a UI but have no direct access to files,
  processes, or the network.

```mermaid
flowchart TB
    subgraph R1[Renderer process]
        P1[page JS]
    end
    subgraph R2[Renderer process]
        P2[page JS]
    end
    M[Main process<br/>Node.js + OS access]
    P1 -->|IPC| M
    P2 -->|IPC| M
    M --> OS[(Operating system)]
```

Why split it this way? So that a bug in the web page you are showing cannot, by
itself, read the user's files. The renderer is treated as the untrusted part.

### If the renderer cannot touch files, how does "Save" work?

It asks the main process to do it, by sending a message. That messaging channel is
called **Inter-Process Communication (IPC)**. The recommended pattern is a simple
request and response:

- the renderer **calls** `ipcRenderer.invoke('some-channel', data)` and waits for a
  reply;
- the main process **answers** with `ipcMain.handle('some-channel', handler)`.

Think of `invoke` as "ask a question on this channel" and `handle` as "here is how
I answer questions on that channel." The channel name (a string) is just the
address they agree on.

```mermaid
sequenceDiagram
    participant R as Renderer (page)
    participant P as Preload (bridge)
    participant M as Main process
    R->>P: window.inkwell.saveNote(note)
    P->>M: ipcRenderer.invoke('notes:save', note)
    M->>M: write file to disk
    M-->>P: { ok: true }
    P-->>R: { ok: true }
```

## Hands-on: Inkwell's note handlers

Inkwell stores each note as a file. The renderer cannot write files, so saving goes
through a handler in the main process. Let's build it up one piece at a time.

First, the main process offers a service on the `notes:save` channel:

```js
ipcMain.handle('notes:save', (_event, note) => {
  // ...
});
```

`ipcMain.handle('notes:save', ...)` means "when a message arrives on the
`notes:save` channel, run this function." The function receives an `_event` object
(we do not use it, hence the underscore) and `note`, the data the renderer sent.

Inside, it makes sure the notes folder exists, then writes the note to its file:

```js
ensureNotesDir();
fs.writeFileSync(noteFilePath(note.id), serializeNote(note), 'utf8');
```

`noteFilePath(note.id)` works out *which* file to write from the note's `id`.
`serializeNote(note)` turns the note object into the text we store.

Finally, it sends a reply back to the renderer:

```js
return { ok: true };
```

The `notes:delete` handler has the same shape: it receives an `id`, works out the
file, and deletes it if it exists.

!!! warning "Every handler is a door"
    Each `ipcMain.handle(...)` is a new entry point that the renderer, and any
    attacker-controlled content running inside it, can call. So the main process
    must treat `note` and `id` as untrusted input. Notice the save handler trusts
    `note.id` completely to build a file path. That exact line is the flaw we study
    in [V5 (path traversal)](vulns/05-path-traversal.md).

!!! tip "Key takeaways"
    - One privileged main process; many sandboxed renderers.
    - Renderers ask the main process to do privileged work over IPC.
    - `invoke` asks, `handle` answers; the channel name is just an agreed address.
    - Every handler must validate its input, because untrusted code can call it.

## Get the final file

[:material-file-code-outline: View ipc-notes.js on GitHub](https://github.com/Dan1e1B/Inkwell/blob/main/src/main/ipc-notes.js){ .md-button }
[:material-download: Download ipc-notes.js](https://raw.githubusercontent.com/Dan1e1B/Inkwell/main/src/main/ipc-notes.js){ .md-button }

→ Next: [Preload and context isolation](03-preload-and-context-isolation.md)
