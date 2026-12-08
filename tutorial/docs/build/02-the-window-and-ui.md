# 2. The window and UI

!!! abstract "What you'll build in this step"
    The visible layout: a sidebar for the note list, a toolbar, and a split editor
    with the markdown on the left and a preview on the right. No data yet, just the
    shell.

## The page structure

Replace the placeholder `src/renderer/index.html` body with the real layout. At its
heart it is just a sidebar next to an editor:

```html
<body>
  <aside id="sidebar">
    <div id="note-list"></div>
  </aside>

  <main id="editor">
    <header id="toolbar"></header>
    <textarea id="note-body"></textarea>
    <div id="preview"></div>
  </main>

  <script src="renderer.js"></script>
</body>
```

The four elements that matter later:

- `#note-list`: where the sidebar list of notes is drawn.
- `#note-body`: the `<textarea>` you type markdown into.
- `#preview`: the pane that shows the rendered result.
- `#toolbar`: holds the Split/Edit/Preview buttons and the export button.

The styling lives in a separate `styles.css` (link it from the `<head>`). The CSS is
not important to the security story, so we will not walk through it; grab it from the
repo if you want the exact look.

## The renderer skeleton

Create `src/renderer/renderer.js`. Start by grabbing the elements we just named:

```js
const noteListEl = document.getElementById('note-list');
const bodyInput = document.getElementById('note-body');
const previewEl = document.getElementById('preview');
```

Then sketch the three functions that redraw the UI. They are empty for now; the next
steps fill them in:

```js
function renderSidebar() { /* draw the note list */ }
function renderEditor()  { /* put the active note into the textarea */ }
function renderPreview() { /* show the rendered markdown */ }
```

The idea is simple: whenever something changes, call these to repaint. There is no
framework here, just plain DOM updates.

## The result

Once the layout and CSS are in place, the window looks like this (we have jumped
ahead and filled in a few notes so there is something to see):

![The Inkwell layout: sidebar on the left, split editor and preview on the right](../images/app-main.png)

The left column is `#sidebar`, the middle is the `#note-body` textarea, and the right
is the `#preview` pane. The next step makes the sidebar real by loading notes from
disk.

## Get the final files

[:material-file-code-outline: View index.html](https://github.com/Dan1e1B/Inkwell/blob/main/src/renderer/index.html){ .md-button }
[:material-file-code-outline: View renderer.js](https://github.com/Dan1e1B/Inkwell/blob/main/src/renderer/renderer.js){ .md-button }

→ Next: [Storing notes](03-storing-notes.md)
