# V1. Unsanitised content rendered as HTML

!!! abstract "What you'll learn"
    - How a markdown preview becomes a DOM-based XSS
    - Why `innerHTML` is a sink, and why `<script>` tags are a red herring
    - How to sanitise rendered HTML

**PIC class:** Unsanitised content rendered as HTML (§2.2; DOMTyping / GraSSHopper).

## Vulnerable code

Inkwell renders the live preview by running the note body through `marked` and
assigning the result to `innerHTML`:

```js
function renderPreview() {
  const note = activeNote();
  previewEl.innerHTML = note ? marked.parse(expandInlineCalc(note.body)) : '';
}
```

The important line is the assignment to `previewEl.innerHTML`. `marked.parse` turns
markdown into an HTML string, and by default it passes any raw HTML in the note
straight through. That string is inserted with no sanitiser in between.

## Exploit (benign PoC)

Create a note with this body (see
[`exploits/v1-unsanitised-html.md`](https://github.com/Dan1e1B/Inkwell/blob/main/exploits/v1-unsanitised-html.md)):

```markdown
# Shared study notes

<img src="x" onerror="alert('V1: script running from note content')">
```

The preview fires the `alert`. Script just ran from plain note text.

## Why it works

A common misconception is that `innerHTML` is safe because `<script>` tags inserted
this way do not execute. That is true, but *event handler attributes* do:

1. The `<img src="x">` tries to load an image called `x`.
2. That load fails, which fires the `onerror` handler.
3. The handler's JavaScript runs.

An `<iframe srcdoc="...">` works too, and it inherits the page's `file://` origin.
That detail matters in [V4](04-xss-to-rce.md).

On the open web this would be a contained XSS. In Electron it is the entry point:
once attacker JavaScript runs in the renderer, it can start reaching for the bridge
([V3](03-unsafe-ipc-preload.md)) and the command sink ([V4](04-xss-to-rce.md)).

## Fix

Sanitise the HTML before inserting it. [DOMPurify](https://github.com/cure53/DOMPurify)
is the standard choice:

```js
const dirty = note ? marked.parse(expandInlineCalc(note.body)) : '';
previewEl.innerHTML = DOMPurify.sanitize(dirty);
```

`DOMPurify.sanitize` strips `onerror`, `srcdoc` and other dangerous constructs while
keeping ordinary formatting. Pairing this with a strict Content-Security-Policy is
belt and braces.

!!! tip "Best practice"
    Treat all note content as untrusted, even "your own" notes. They can arrive via
    import or a [share link](06-deep-link-mpv.md).

## How detection tools see it

This is the class **DOMTyping** (NDSS 2023) targets: untrusted data reaching a DOM
sink. DOMTyping enforces DOM-tree types in Blink so that text cannot silently become
markup. A static linter such as **Electronegativity** can also flag `innerHTML`
assignments as a dangerous sink, though it cannot prove the data is attacker
controlled.

## Get the final file

[:material-file-code-outline: View renderer.js on GitHub](https://github.com/Dan1e1B/Inkwell/blob/main/src/renderer/renderer.js){ .md-button }
[:material-download: Download renderer.js](https://raw.githubusercontent.com/Dan1e1B/Inkwell/main/src/renderer/renderer.js){ .md-button }

→ Next: [V2. Code injection](02-code-injection.md)
