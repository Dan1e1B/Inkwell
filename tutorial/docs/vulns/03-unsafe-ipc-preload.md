# V3. Unsafe IPC / over-exposed preload

!!! abstract "What you'll learn"
    - Why a `contextBridge` can be present and still unsafe
    - How forwarding a whole argument hands power to the renderer
    - How to design a minimal, safe bridge API

**PIC class:** Unsafe IPC / over-exposed preload (§2.2; XGuard / Twinkle Tray).

## Vulnerable code

Inkwell's preload does the right thing in form: it exposes named functions, not the
raw `ipcRenderer`. The mistake is in one of those functions:

```js
exportPdf: (payload) => ipcRenderer.invoke('export-pdf', payload),
```

Step by step, here is why it is a problem:

1. The function takes one argument, `payload`, and passes it to the `export-pdf`
   channel unchanged.
2. The export handler reads `payload.extraArgs` and puts it into a shell command (we
   saw this in [the export step](../build/05-export-and-settings.md)).
3. So whoever calls `exportPdf` effectively chooses part of a shell command.
4. The Settings UI calls it with safe flags, but the bridge has no way to know the
   caller *is* the Settings UI. Any script running in the page can call it too.

## Exploit (benign PoC)

Any renderer code can set `extraArgs` itself. Open the main window's DevTools
(++ctrl+shift+i++) and run (see
[`exploits/v3-unsafe-ipc-preload.md`](https://github.com/Dan1e1B/Inkwell/blob/main/exploits/v3-unsafe-ipc-preload.md)):

```js
window.inkwell.exportPdf({ markdown: 'x', title: 't', extraArgs: '--version' })
```

The handler runs with an argument the page chose. On its own that is harmless. The
point is only that the page could choose it at all. Combined with the sink in
[V4](04-xss-to-rce.md), that choice becomes remote code execution.

## Why it works

Context isolation and `contextBridge` limit the surface, which functions the page can
call. They do nothing about what those functions do with their arguments. `exportPdf`
is effectively "let the renderer choose part of a shell command," handed to the least
trusted place in the app.

This is the enabling condition for the whole XSS to RCE chain. V1 and V2 only get
attacker code *running* in the renderer; it is V3 that lets that code reach a
dangerous sink.

## Fix

Expose the narrowest thing that works. The renderer should not pick shell arguments
at all, so do not accept them:

```js
exportPdf: ({ markdown, title }) => ipcRenderer.invoke('export-pdf', { markdown, title }),
```

Then drop `extraArgs` from the handler too (see [V4](04-xss-to-rce.md)). Closing V3
neutralises the RCE even with V1 and V2 still present.

!!! tip "Best practice"
    Design bridge functions around intents ("export this note"), never around
    mechanisms ("run pandoc with these flags"). And validate every argument in the
    main process as well, for defence in depth.

## How detection tools see it

**XGuard** (CCS 2022) addresses this class two ways. Its companion static analysis
scans source for over-permissive bridges, such as handing over a full API or
forwarding arguments loosely, which is how it confirmed the Twinkle Tray case in the
PIC. Its runtime defence profiles which calls legitimately cross from renderer to
main and blocks unfamiliar ones.

## Get the final file

[:material-file-code-outline: View preload.js on GitHub](https://github.com/Dan1e1B/Inkwell/blob/main/src/preload/preload.js){ .md-button }
[:material-download: Download preload.js](https://raw.githubusercontent.com/Dan1e1B/Inkwell/main/src/preload/preload.js){ .md-button }

→ Next: [V4. XSS escalating to RCE](04-xss-to-rce.md)
