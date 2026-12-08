# 5. Export and settings

!!! abstract "What you'll build in this step"
    "Export as PDF", which shells out to [pandoc](https://pandoc.org), and a settings
    panel where power users can add pandoc flags. This step brings the two flaws that
    complete the remote-code-execution chain.

## The export handler

Create `src/main/ipc-export.js`. The handler receives a note, writes it to a temp
file, and asks pandoc to convert it. The full handler also opens a save dialog and
cleans up the temp file; here is the final step, where the command is assembled:

```js
const cmd = `pandoc "${tmpMd}" -o "${filePath}" ${extraArgs || ''}`;
exec(cmd, (error, _stdout, stderr) => { /* ... */ });
```

- `tmpMd` is the temp markdown file, `filePath` is where to save the PDF.
- `extraArgs` is the power-user flags string (for example `--toc`).
- `exec` runs the whole thing through a shell.

!!! danger "Vulnerability introduced: V4 (command injection to RCE)"
    `exec` runs its string through a shell, so shell characters like `;` in
    `extraArgs` start a second command. Since `extraArgs` comes from the renderer, this
    is [V4 (XSS escalating to RCE)](../vulns/04-xss-to-rce.md). The fix (`execFile` with
    an argument array, no shell) is in that chapter.

## The settings panel

The `extraArgs` value comes from a settings panel. The main process reads and writes a
small JSON file:

```js
ipcMain.handle('settings:get', () => getSettings());
ipcMain.handle('settings:save', (_event, newSettings) => {
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(newSettings, null, 2), 'utf8');
  return { ok: true };
});
```

In the renderer, the panel has one field that matters here: "Extra Pandoc arguments".

![The settings panel, with the Extra Pandoc arguments field](../images/app-settings.png)

That text box is where a legitimate power user types `--toc`. It is also exactly the
value an attacker needs to control, which the next vulnerability makes possible.

## Exposing export to the page

Add export and settings to the bridge in `src/preload/preload.js`:

```js
getSettings: () => ipcRenderer.invoke('settings:get'),
saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),

exportPdf: (payload) => ipcRenderer.invoke('export-pdf', payload),
```

!!! danger "Vulnerability introduced: V3 (over-exposed bridge)"
    Look at `exportPdf`. Unlike `saveNote` (which forwards a note) it forwards the
    whole `payload` unchanged, including `extraArgs`. So any script in the page, not
    just the settings panel, can choose the pandoc flags. This is
    [V3 (unsafe IPC / over-exposed preload)](../vulns/03-unsafe-ipc-preload.md), and it
    is what lets V1 or V2 reach the V4 sink. The fix (forward only `markdown` and
    `title`) is in that chapter.

## The chain so far

With this step done, the three pieces of the main exploit chain all exist:
[V1](../vulns/01-unsanitised-html.md) gets a script running, it reaches the bridge
through [V3](../vulns/03-unsafe-ipc-preload.md), and lands in the shell at
[V4](../vulns/04-xss-to-rce.md). The [V4 chapter](../vulns/04-xss-to-rce.md) walks the
full attack.

## Get the final file

[:material-file-code-outline: View ipc-export.js](https://github.com/Dan1e1B/Inkwell/blob/main/src/main/ipc-export.js){ .md-button }
[:material-download: Download ipc-export.js](https://raw.githubusercontent.com/Dan1e1B/Inkwell/main/src/main/ipc-export.js){ .md-button }

→ Next: [Sharing and the legacy window](06-sharing-and-legacy.md)
