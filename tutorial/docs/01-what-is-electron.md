# 1. What is Electron?

!!! abstract "What you'll learn"
    - What Electron actually bundles, and why that combination is special
    - Why a bug that is harmless on the web can be dangerous in Electron
    - How Inkwell is laid out, so the later chapters have a map

## Concept

Electron is a framework for building desktop apps with web technologies. It
packages two things that normally never meet:

- **Chromium**, the same browser engine that renders web pages (Blink for layout,
  V8 for JavaScript).
- **Node.js**, a JavaScript runtime with full access to the operating system: the
  filesystem, child processes, the network.

A single JavaScript, HTML and CSS codebase can therefore render a UI *and* read
files, spawn processes, and call OS APIs like a native application. That is how
Visual Studio Code, Microsoft Teams, Slack and Discord are built.

```mermaid
flowchart TB
    subgraph Electron app
        C[Chromium<br/>Blink + V8<br/>renders the UI]
        N[Node.js<br/>filesystem, processes, network]
    end
    C <-->|same app| N
    N --> OS[(Operating system)]
```

### Why this is a security problem

On the open web, the browser is a sandbox. If an attacker injects a script into a
web page (cross-site scripting, or XSS), the damage is bounded by what a web page
can do: steal cookies, deface the page, make requests. It cannot read your files or
run programs.

In Electron, that boundary is thinner. The part that shows the page sits one API
call away from Node.js. If an attacker gets a script running in the page *and* that
script can reach Node, an ordinary web bug becomes **remote code execution (RCE)**
on the user's machine. Closing that gap is what the rest of this tutorial is about.

!!! warning "The one-sentence version"
    In a browser, XSS stays in the browser. In a careless Electron app, XSS can
    become "run any command on the victim's computer."

## Hands-on: meet Inkwell

Inkwell is a markdown notebook: a sidebar of notes, a split editor with live
preview, PDF export, and a settings panel. Notes are saved as plain `.md` files.

Clone and run it:

```bash
git clone https://github.com/Dan1e1B/Inkwell
cd Inkwell
npm install
npm start
```

The code is organised so each concern lives in its own small file:

```
src/
├── main/            # the privileged "main process"
│   ├── main.js          # app lifecycle + window creation
│   ├── notes-store.js   # reading/writing note files
│   ├── ipc-notes.js     # note CRUD over IPC
│   ├── ipc-export.js    # "Export as PDF" + settings
│   ├── deep-link.js     # the inkwell:// share link
│   └── legacy-window.js # the opt-in legacy preview window
├── preload/         # the bridge between the two worlds
│   ├── preload.js        # main editor window bridge
│   └── legacy-preload.js # legacy window bridge
└── renderer/        # the UI (plain HTML/CSS/JS)
    ├── index.html
    ├── renderer.js
    └── legacy-preview.js
```

The split between `main/`, `preload/` and `renderer/` is not cosmetic. It is the
security boundary itself. The [next chapter](02-processes-and-ipc.md) explains why.

!!! tip "Key takeaways"
    - Electron is Chromium plus Node.js in one app.
    - The renderer is close enough to Node that web bugs can escalate to RCE.
    - Inkwell's folder layout mirrors Electron's trust boundary.

## Get the code

[:material-github: Browse the Inkwell repository](https://github.com/Dan1e1B/Inkwell){ .md-button }

→ Next: [Processes and IPC](02-processes-and-ipc.md)
