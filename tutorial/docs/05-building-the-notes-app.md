# 5. Building the notes app

!!! abstract "What you'll learn"
    - How Inkwell's features map onto the main/preload/renderer split
    - Where each feature's privileged work happens
    - The full picture before we start attacking it

## Concept

You now have all the pieces: a privileged main process, sandboxed renderers, a
preload bridge, and the security flags. Inkwell is just those pieces wired
together around a handful of features.

| Feature | Renderer | Preload bridge | Main process |
|---------|----------|----------------|--------------|
| List / edit / save / delete notes | UI + markdown preview | `listNotes`/`saveNote`/`deleteNote` | `ipc-notes.js` writes files |
| Markdown preview | `marked.parse` → DOM | — | — |
| Export to PDF | "Export" button | `exportPdf` | `ipc-export.js` shells out to pandoc |
| Settings (incl. pandoc flags) | settings modal | `getSettings`/`saveSettings` | `ipc-export.js` reads/writes JSON |
| Share a note by link | import listener | `onImportNote` | `deep-link.js` handles `inkwell://` |
| Legacy pop-out preview | — | `openLegacyPreview` | `legacy-window.js` opens a window |

```mermaid
flowchart TB
    subgraph Renderer [Renderer: renderer.js]
        UI[editor + preview]
    end
    subgraph Preload [Preload: preload.js]
        BR[window.inkwell bridge]
    end
    subgraph Main [Main process]
        N[ipc-notes.js]
        E[ipc-export.js]
        D[deep-link.js]
        L[legacy-window.js]
    end
    UI --> BR
    BR -->|IPC| N & E & L
    D -->|import-note| UI
    E --> PD[(pandoc / shell)]
    N --> FS[(note files)]
```

## Hands-on: the export feature

The export feature is worth reading now, because almost every attack in the next
chapter ends here. The renderer sends the note's markdown, title, and the user's
saved pandoc flags; the main process shells out to pandoc:

```js title="src/main/ipc-export.js"
--8<-- "src/main/ipc-export.js"
```

Read the `export-pdf` handler closely. The feature is reasonable — power users
genuinely want to pass `--toc` or a custom template. But the command is built by
**string-concatenating caller input into a shell line** (`// VULN: V4`). Hold that
thought; it is the sink that [V4](vulns/04-xss-to-rce.md) reaches.

!!! tip "Key takeaways"
    - Inkwell is a thin UI over a few IPC handlers; nothing exotic.
    - The export handler's `exec` is the shared sink most attacks aim for.
    - With the architecture clear, every later post can point at exactly one line.

→ Next: [Vulnerabilities by example](vulns/index.md)
