# 5. Building the notes app

!!! abstract "What you'll learn"
    - How Inkwell's features map onto the main, preload and renderer split
    - How one IPC handler works from start to finish
    - The full picture before we start attacking it

## Concept

You now have all the pieces: a privileged main process, sandboxed renderers, a
preload bridge, and the security flags. Inkwell is just those pieces wired together
around a handful of features.

| Feature | Renderer | Preload bridge | Main process |
|---------|----------|----------------|--------------|
| List, edit, save, delete notes | UI + markdown preview | `listNotes`, `saveNote`, `deleteNote` | `ipc-notes.js` writes files |
| Markdown preview | `marked.parse` to DOM | none | none |
| Export to PDF | "Export" button | `exportPdf` | `ipc-export.js` shells out to pandoc |
| Settings (incl. pandoc flags) | settings modal | `getSettings`, `saveSettings` | `ipc-export.js` reads/writes JSON |
| Share a note by link | import listener | `onImportNote` | `deep-link.js` handles `inkwell://` |
| Legacy pop-out preview | none | `openLegacyPreview` | `legacy-window.js` opens a window |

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

## Hands-on: the "Export as PDF" handler

Almost every attack later in the tutorial ends in this one handler, so let's read it
carefully now. It lives in the main process and converts a note to a PDF using
[pandoc](https://pandoc.org). We will read it in four small steps.

**Step 1: register the handler and read the arguments.**

```js
ipcMain.handle('export-pdf', async (_event, { markdown, title, extraArgs }) => {
```

The renderer sends an object; we pull three fields out of it: the note's `markdown`,
its `title`, and `extraArgs`. The last one is extra command-line flags for pandoc
that a power user can set in Settings (for example `--toc` for a table of contents).

**Step 2: ask the user where to save.**

```js
const { canceled, filePath } = await dialog.showSaveDialog({ /* ... */ });
if (canceled || !filePath) return { ok: false, canceled: true };
```

`showSaveDialog` opens the native "Save as" window. If the user cancels, we stop.

**Step 3: write the note to a temporary file.**

```js
const tmpMd = path.join(os.tmpdir(), `inkwell-export-${Date.now()}.md`);
fs.writeFileSync(tmpMd, markdown, 'utf8');
```

pandoc reads from a file, so we drop the markdown into a temp `.md` first.

**Step 4: build the pandoc command and run it.**

```js
const cmd = `pandoc "${tmpMd}" -o "${filePath}" ${extraArgs || ''}`;
exec(cmd, (error, _stdout, stderr) => { /* ... */ });
```

This is the step to remember. We build a single shell command string by gluing pieces
together, including `extraArgs` which came from the renderer, and hand it to `exec`,
which runs it through a shell.

That is reasonable-looking code: power users genuinely want to pass pandoc flags. But
"run a shell command that includes text chosen by the renderer" is exactly the sink
that [V4 (XSS to RCE)](vulns/04-xss-to-rce.md) exploits. Hold that thought.

!!! tip "Key takeaways"
    - Inkwell is a thin UI over a few IPC handlers; nothing exotic.
    - The export handler builds a shell command containing renderer-supplied text,
      the sink most attacks aim for.
    - With the architecture clear, every later chapter can point at exactly one line.

## Get the final file

[:material-file-code-outline: View ipc-export.js on GitHub](https://github.com/Dan1e1B/Inkwell/blob/main/src/main/ipc-export.js){ .md-button }
[:material-download: Download ipc-export.js](https://raw.githubusercontent.com/Dan1e1B/Inkwell/main/src/main/ipc-export.js){ .md-button }

→ Next: [Vulnerabilities by example](vulns/index.md)
