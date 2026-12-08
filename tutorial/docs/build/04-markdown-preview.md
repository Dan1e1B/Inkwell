# 4. Markdown preview

!!! abstract "What you'll build in this step"
    The live preview: as you type markdown on the left, the rendered result appears
    on the right. We also add a tiny inline calculator. Both bring a vulnerability.

## Rendering markdown

We use [marked](https://marked.js.org), a small library that turns a markdown string
into an HTML string. Add it to the page (the repo vendors a copy under
`renderer/vendor/`), then fill in the `renderPreview` function from
[step 2](02-the-window-and-ui.md):

```js
function renderPreview() {
  const note = activeNote();
  previewEl.innerHTML = note ? marked.parse(note.body) : '';
}
```

Step by step:

1. `activeNote()` returns the note currently selected in the sidebar.
2. `marked.parse(note.body)` turns its markdown into an HTML string.
3. `previewEl.innerHTML = ...` drops that HTML into the preview pane.

Call `renderPreview()` whenever the textarea changes, and the preview updates live.

!!! danger "Vulnerability introduced: V1 (unsanitised HTML)"
    `marked` passes raw HTML in the note straight through, and we assign it with
    `innerHTML` and no sanitiser. A note containing
    `<img src=x onerror=...>` will run that handler. This is
    [V1 (unsanitised content rendered as HTML)](../vulns/01-unsanitised-html.md), the
    entry point for the whole exploit chain. The fix (sanitising with DOMPurify) is in
    that chapter.

## The inline calculator

A small convenience: let `{{ 2 + 2 }}` in a note show its result in the preview. We
find each `{{ ... }}` and evaluate what is inside:

```js
function expandInlineCalc(text) {
  return text.replace(/\{\{([^{}]+)\}\}/g, (_match, expr) => {
    const value = new Function(`return (${expr});`)();
    return `<span class="calc-chip">${value}</span>`;
  });
}
```

Then run the note body through it before handing it to `marked`:

```js
previewEl.innerHTML = note ? marked.parse(expandInlineCalc(note.body)) : '';
```

!!! danger "Vulnerability introduced: V2 (code injection)"
    `new Function(...)` compiles and runs its string as JavaScript, and that string is
    note content. It does not just do arithmetic; it runs *any* code. This is
    [V2 (code injection into an eval-family sink)](../vulns/02-code-injection.md). The
    fix (parsing a tiny arithmetic grammar instead) is in that chapter.

## The result

The preview now renders markdown live, and `{{ 3 * 40 + 15 }}` shows as `135`:

![The split editor with markdown on the left and the live preview on the right](../images/app-main.png)

## Get the final file

[:material-file-code-outline: View renderer.js](https://github.com/Dan1e1B/Inkwell/blob/main/src/renderer/renderer.js){ .md-button }
[:material-download: Download renderer.js](https://raw.githubusercontent.com/Dan1e1B/Inkwell/main/src/renderer/renderer.js){ .md-button }

→ Next: [Export and settings](05-export-and-settings.md)
