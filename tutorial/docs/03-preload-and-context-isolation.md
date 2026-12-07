# 3. Preload and context isolation

!!! abstract "What you'll learn"
    - What a preload script is and why it runs before the page
    - How `contextBridge` exposes a small, safe API instead of all of Node
    - What context isolation actually isolates

## Concept

If the renderer is sandboxed, something still has to connect it to the main
process. That something is the **preload script**: a file with access to Node and
to Electron's IPC modules that Electron runs *before* the page's own code.

The safe way for a preload to help the page is to expose a small, explicit API
through `contextBridge.exposeInMainWorld`, instead of handing over the raw
`ipcRenderer` object:

```js
// good: a tiny, named surface
contextBridge.exposeInMainWorld('inkwell', {
  saveNote: (note) => ipcRenderer.invoke('notes:save', note),
});

// bad: the page can now invoke ANY channel with ANY args
contextBridge.exposeInMainWorld('ipc', ipcRenderer);
```

### Context isolation

**Context isolation** (the default since Electron 12) runs the preload script and
the page's own JavaScript in two separate JavaScript worlds *inside the same
renderer*. The page cannot reach the preload's variables, prototypes or Node
globals directly — it can only call the functions the preload explicitly handed
over through `contextBridge`.

```mermaid
flowchart LR
    subgraph Renderer process
        direction TB
        subgraph World A [Isolated world: preload]
            PB[contextBridge API]
        end
        subgraph World B [Main world: page JS]
            PG[untrusted page code]
        end
        PG -.->|only the exposed API| PB
    end
    PB -->|IPC| M[Main process]
```

Turn context isolation **off** and those two worlds merge: the page can now read
and overwrite anything the preload touches, including built-in prototypes. That is
the door [V8 (prototype pollution)](vulns/08-prototype-pollution.md) walks
through.

!!! warning "Two ways to undo this protection"
    1. Expose too much through the bridge (a raw `ipcRenderer`, or a handler that
       forwards arbitrary arguments) — [V3](vulns/03-unsafe-ipc-preload.md).
    2. Disable context isolation, so the page shares a world with the preload —
       [V7](vulns/07-insecure-configuration.md) +
       [V8](vulns/08-prototype-pollution.md).

## Hands-on: Inkwell's bridge

Here is the real preload for the main window. Notice it exposes only named
functions — no raw `ipcRenderer`:

```js title="src/preload/preload.js"
--8<-- "src/preload/preload.js"
```

It looks careful, and mostly it is. The subtle problem (`exportPdf` forwarding the
caller's `extraArgs`, `// VULN: V3`) is the subject of
[V3](vulns/03-unsafe-ipc-preload.md): a bridge can be *present* and still expose
too much.

!!! tip "Key takeaways"
    - The preload is the only code with a foot in both worlds; keep its exposed
      API tiny.
    - Context isolation keeps the page out of the preload's world — do not
      disable it.
    - "Uses `contextBridge`" is not the same as "safe"; *what* you expose matters.

→ Next: [Security settings](04-security-settings.md)
