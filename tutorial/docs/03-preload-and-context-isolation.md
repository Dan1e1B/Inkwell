# 3. Preload and context isolation

!!! abstract "What you'll learn"
    - What a preload script is and why it runs before the page
    - How `contextBridge` hands the page a small, safe set of functions
    - What "context isolation" actually isolates

## Concept

We said the renderer is sandboxed and can't reach the main process on its own. So
something has to sit in the middle and pass messages. That something is the
**preload script**.

A preload script is a special file that:

- runs **before** the web page's own JavaScript, and
- is allowed to use Node and Electron's IPC (the page is not).

Its job is to hand the page a *small, deliberate* set of functions — never the raw
machinery. The tool for that is `contextBridge.exposeInMainWorld(name, api)`, which
places an object called `name` on the page's `window`.

Compare the safe and unsafe way to do this:

```js
// GOOD: the page gets exactly one named function, nothing else
contextBridge.exposeInMainWorld('inkwell', {
  saveNote: (note) => ipcRenderer.invoke('notes:save', note),
});

// BAD: the page can now call ANY channel with ANY data
contextBridge.exposeInMainWorld('ipc', ipcRenderer);
```

In the good version the page can only do the one thing you allowed. In the bad
version you handed over the whole phone switchboard.

### What "context isolation" means

**Context isolation** (on by default since Electron 12) runs the preload and the
page's own JavaScript in **two separate JavaScript worlds**, even though they're in
the same window. The page can't see the preload's variables or Node globals — it
can only call the functions you passed through `contextBridge`.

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

Turn context isolation off and the two worlds merge into one — the page can then
read and overwrite everything the preload touches. That is the door
[V8 (prototype pollution)](vulns/08-prototype-pollution.md) walks through.

## Hands-on: Inkwell's bridge

Here is the bridge for the main editor window. Read it in three groups:

```js title="src/preload/preload.js (the exposed bridge)"
--8<-- "src/preload/preload.js:v3-bridge"
```

**Group 1 — the note functions:**

```js
listNotes: () => ipcRenderer.invoke('notes:list'),
saveNote: (note) => ipcRenderer.invoke('notes:save', note),
deleteNote: (id) => ipcRenderer.invoke('notes:delete', id),
```

Each line wraps one IPC channel in a friendly function. After this runs, the page
can call `window.inkwell.saveNote(...)` and nothing lower-level. Good — this is the
narrow surface we want.

**Group 2 — settings:** the same idea for reading and writing the settings file
(`getSettings`, `saveSettings`).

**Group 3 — the one that's too generous:**

```js
exportPdf: (payload) => ipcRenderer.invoke('export-pdf', payload),
```

This looks just like the others, but notice the argument is called `payload` and is
passed straight through, whole. Whatever the caller puts in `payload` reaches the
export handler untouched. The Settings UI only ever puts safe values there — but
the bridge can't tell who is calling. That subtlety is
[V3 (over-exposed preload)](vulns/03-unsafe-ipc-preload.md), and it's what lets the
[XSS→RCE chain](vulns/04-xss-to-rce.md) complete.

!!! warning "Present is not the same as safe"
    This file *does* use `contextBridge` and *does* keep context isolation on. It
    still has a hole, because security depends on **what** you expose, not just
    that you used the bridge at all.

!!! tip "Key takeaways"
    - The preload is the only code with a foot in both worlds; keep its exposed API
      tiny and specific.
    - Context isolation keeps the page out of the preload's world — never disable
      it.
    - A function that forwards its whole argument can be as dangerous as exposing
      the raw IPC object.

→ Next: [Security settings](04-security-settings.md)
