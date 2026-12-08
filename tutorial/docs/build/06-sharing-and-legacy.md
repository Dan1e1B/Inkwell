# 6. Sharing and the legacy window

!!! abstract "What you'll build in this step"
    Two last features: a share link that opens notes from a URL, and an opt-in
    "legacy preview" pop-out window kept from an older build. Between them they bring
    the final three vulnerabilities.

## The share link

Apps can register a custom URL scheme so a link opens them. Create
`src/main/deep-link.js` and register `inkwell://`:

```js
app.setAsDefaultProtocolClient('inkwell');
```

Now a link like `inkwell://open?src=<url>` reaches this handler, which fetches the URL
and sends the content to the renderer to import:

```js
const src = new URL(uri).searchParams.get('src');
const content = await fetchUrl(src);
win.webContents.send('import-note', content);
```

!!! danger "Vulnerability introduced: V6 (deep-link message progression)"
    `src` can point at any host, and the fetched content is handed straight to the
    renderer (which renders it as HTML, V1). One link therefore drives attacker data
    across three process boundaries. This is
    [V6 (deep-link message progression)](../vulns/06-deep-link-mpv.md). The fix
    (allow-list the host, or import only local files) is in that chapter.

The renderer listens for the imported note through one more bridge function,
`onImportNote`.

## The legacy preview window

Older Inkwell builds opened a note in a separate pop-out window. We keep it as an
opt-in button. Create `src/main/legacy-window.js`. The important part is its
`webPreferences`:

```js
webPreferences: {
  preload: path.join(__dirname, '..', 'preload', 'legacy-preload.js'),
  nodeIntegration: false,
  contextIsolation: false,
  sandbox: false,
},
```

Compare this to the secure main window from [step 1](01-project-setup.md): context
isolation and the sandbox are off.

!!! danger "Vulnerability introduced: V7 (insecure configuration)"
    `contextIsolation: false` merges the page and preload into one world, and
    `sandbox: false` drops the OS sandbox. This is
    [V7 (insecure BrowserWindow configuration)](../vulns/07-insecure-configuration.md).
    The fix is simply the secure baseline the main window already uses.

Here is that window running, showing a note:

![The legacy preview window rendering a note in its own pop-out](../images/app-legacy.png)

## The legacy preload

Because context isolation is off, the legacy preload shares one world with the page.
Create `src/preload/legacy-preload.js`. It exposes an export helper guarded by a
blocklist of shell characters:

```js
const BLOCKED = [';', '&', '|', '`', '$', '>', '<', '\n'];

function isSafe(args) {
  return !BLOCKED.some((ch) => args.includes(ch));
}
```

The guard asks "does the input contain a blocked character?" using
`Array.prototype.some`.

!!! danger "Vulnerability introduced: V8 (prototype pollution)"
    Because the page shares this world, page code can redefine
    `Array.prototype.some` so the guard always reports "nothing found" and passes any
    input. This is
    [V8 (prototype pollution bypassing context isolation)](../vulns/08-prototype-pollution.md).
    It only works because of V7. The fix is context isolation plus not basing checks on
    mutable built-ins.

## You have built Inkwell

The app is complete: notes, preview, export, sharing, and the legacy window. Along the
way you introduced eight vulnerabilities, each flagged where it appeared.

Now go break them. The [Vulnerabilities by example](../vulns/index.md) group takes each
one in turn: it shows the exploit (with a benign proof-of-concept), explains why it
works, and fixes it.

## Get the final files

[:material-file-code-outline: View deep-link.js](https://github.com/Dan1e1B/Inkwell/blob/main/src/main/deep-link.js){ .md-button }
[:material-file-code-outline: View legacy-window.js](https://github.com/Dan1e1B/Inkwell/blob/main/src/main/legacy-window.js){ .md-button }
[:material-file-code-outline: View legacy-preload.js](https://github.com/Dan1e1B/Inkwell/blob/main/src/preload/legacy-preload.js){ .md-button }

→ Next: [Vulnerabilities by example](../vulns/index.md)
