# Build the notes app

!!! abstract "What this group is"
    The [Electron internals](../01-what-is-electron.md) chapters taught the ideas.
    This group puts them to work: we build Inkwell from an empty folder into the
    finished app, one feature at a time, explaining every line.

Here is what we are building towards:

![The finished Inkwell app: sidebar of notes, split editor, live preview](../images/app-main.png)

A markdown notebook with a sidebar of notes, a split editor with live preview, a
little inline calculator, PDF export, a share link, and an opt-in "legacy" preview
window.

## Before you start

You should have:

- **Node.js and npm** installed (`node --version` should print something).
- Comfort with basic JavaScript.
- Read the [Electron internals](../01-what-is-electron.md) group, so the words
  "main process", "renderer", "preload" and "IPC" are familiar.

## The plan

We build the app in six steps. Each step ends with a result you can run and see.

1. [Project setup](01-project-setup.md): an empty window that opens.
2. [The window and UI](02-the-window-and-ui.md): the sidebar, editor and preview
   layout.
3. [Storing notes](03-storing-notes.md): saving and loading notes from disk.
4. [Markdown preview](04-markdown-preview.md): turning note text into a live preview.
5. [Export and settings](05-export-and-settings.md): "Export as PDF" and a settings
   panel.
6. [Sharing and the legacy window](06-sharing-and-legacy.md): the `inkwell://` share
   link and the insecure pop-out window.

!!! danger "We build it the insecure way on purpose"
    Inkwell is a teaching app. As we build each feature, we write it the way a
    careless real app would, and we stop to flag the vulnerability it introduces
    with a box like this one. Each box links to the
    [Vulnerabilities by example](../vulns/index.md) chapter that exploits and then
    fixes it. **Do not ship code written like this.**

Ready? Start with [Project setup](01-project-setup.md).
