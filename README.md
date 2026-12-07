# Inkwell

> ⚠️ **Intentionally vulnerable — for education and research only.**
> Inkwell contains real, deliberate security flaws used to teach Electron
> security. **Do not use it for real notes, and do not deploy it.** It never
> contacts remote servers except for links you click on purpose, or a share URL
> you explicitly open.

A tiny markdown notebook app, used as the running example for the tutorial
**"How Electron Works, and How It Breaks."** It is a normal-looking Electron notes
app (sidebar, split editor with live preview, PDF export, settings, dark mode)
that happens to demonstrate one vulnerability per class in the PIC2 taxonomy.

## Features

- split editor with live markdown preview
- notes saved as plain markdown files in `Documents/Inkwell Notes`
- inline quick-calc: `{{ 2 + 2 }}` computed in the preview
- export a note to PDF (needs [pandoc](https://pandoc.org) installed)
- a "legacy preview" pop-out window (an intentionally insecure configuration)
- dark mode and a settings panel

## Running it

```bash
npm install
npm start
```

Electron is pinned in `package.json` (`^33.2.0`).

## Project layout

```
src/
├── main/            # privileged main process (one module per concern)
│   ├── main.js          # app lifecycle + secure main window
│   ├── notes-store.js   # note file read/write helpers
│   ├── ipc-notes.js     # note CRUD over IPC            (V5)
│   ├── ipc-export.js    # Export as PDF + settings        (V4)
│   ├── deep-link.js     # inkwell:// share link           (V6)
│   └── legacy-window.js # opt-in insecure window          (V7)
├── preload/
│   ├── preload.js        # main window contextBridge       (V3)
│   └── legacy-preload.js # legacy window bridge            (V8)
└── renderer/        # plain HTML/CSS/JS UI                 (V1, V2)
exploits/            # one benign proof-of-concept per vulnerability
tutorial/            # the MkDocs Material tutorial site
VULNERABILITIES.md   # the registry: every flaw, where it is, and its fix
```

The main editor window runs with Electron's secure defaults
(`nodeIntegration:false`, `contextIsolation:true`, `sandbox:true`). The flaws that
require an insecure window live in the clearly-labelled **legacy preview** window.

## The vulnerabilities

See [`VULNERABILITIES.md`](VULNERABILITIES.md) for the full registry. Each flaw is
marked in the source with a `// VULN: <ID>` comment and has a benign
proof-of-concept in [`exploits/`](exploits/). The IDs and classes match the PIC2
report *"A Dataset and Taxonomy of Vulnerable Electron Applications."*

```bash
grep -rn "VULN: V" src --include="*.js"   # locate every intentional flaw
```

## The tutorial

The tutorial is a [MkDocs Material](https://squidstack.github.io/mkdocs-material/)
site under [`tutorial/`](tutorial/). Posts include code **straight from `src/`** via
snippets, so they never drift from the real app.

```bash
cd tutorial
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
mkdocs serve           # local preview at http://127.0.0.1:8000
```

Pushing to `main` builds and deploys the site to GitHub Pages via
[`.github/workflows/tutorial.yml`](.github/workflows/tutorial.yml). One-time setup
in GitHub: **Settings → Pages → Source: GitHub Actions**.

## Resetting state

```bash
rm -rf ~/Documents/Inkwell\ Notes ~/.inkwell-settings.json /tmp/inkwell-*-proof.txt
```
