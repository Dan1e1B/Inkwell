# 2. Processes and IPC

!!! abstract "What you'll learn"
    - The difference between the main process and renderer processes
    - Why the renderer cannot (and should not) touch the filesystem directly
    - How the two talk over IPC with `invoke`/`handle`

## Concept

Like a modern browser, Electron does not run everything in one process.

- **The main process** starts the app, has full Node.js and OS access, and
  creates windows. There is exactly one.
- **Renderer processes** each host one `BrowserWindow` and the web page in it.
  By default they are sandboxed Chromium processes with *no* direct Node access.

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

This separation is deliberate. Only the main process should freely touch Node and
the OS; a bug in untrusted web content loaded by a renderer should, in principle,
be confined to that renderer.

So how does a renderer "save this file" or "export to PDF"? It asks the main
process to do it, over **Inter-Process Communication (IPC)**. The recommended
pattern is the asynchronous request/response pair:

- the renderer calls `ipcRenderer.invoke('channel', args)`
- the main process registers `ipcMain.handle('channel', handler)` and returns a
  result.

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

!!! warning "Every handler is a door"
    Each `ipcMain.handle(...)` is a new entry point that the renderer — and any
    attacker-controlled content inside it — can call. The main process must treat
    every argument arriving over IPC as untrusted. We will see what happens when
    it doesn't in [V4](vulns/04-xss-to-rce.md) and [V5](vulns/05-path-traversal.md).

## Hands-on: Inkwell's note handlers

Because Inkwell's renderer is sandboxed, it cannot read or write files. All note
storage lives behind IPC in the main process:

```js title="src/main/ipc-notes.js"
--8<-- "src/main/ipc-notes.js"
```

The renderer never sees the filesystem — it only ever calls `notes:list`,
`notes:save`, `notes:delete`. That is good design. The flaw hiding in here (the
unvalidated `id` → path, `// VULN: V5`) is not that IPC was used, but that the
handler trusted its input. We will return to it.

!!! tip "Key takeaways"
    - One privileged main process; many sandboxed renderers.
    - Renderers ask the main process to do privileged work over IPC.
    - `invoke`/`handle` is the request/response pattern; every handler is an
      entry point that must validate its input.

→ Next: [Preload and context isolation](03-preload-and-context-isolation.md)
