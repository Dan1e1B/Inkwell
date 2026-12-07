# V3. Unsafe IPC / over-exposed preload

!!! abstract "What you'll learn"
    - Why a `contextBridge` can be present and still unsafe
    - How forwarding caller-controlled arguments hands power to the renderer
    - How to design a minimal, safe bridge API

**PIC class:** Unsafe IPC / over-exposed preload (§2.2; XGuard / Twinkle Tray).

## Vulnerable code

Inkwell's preload does the right thing in form — named functions, no raw
`ipcRenderer` — but one function forwards the entire caller payload to a dangerous
handler:

```js title="src/preload/preload.js"
--8<-- "src/preload/preload.js"
```

Look at `exportPdf`: it passes `payload` straight through, and that payload includes
`extraArgs`. The settings UI only ever sends benign pandoc flags, but the bridge
does not know or care who is calling.

## Exploit (benign PoC)

Any renderer code can set `extraArgs` itself. From the main window's DevTools
console (see [`exploits/v3-unsafe-ipc-preload.md`](https://github.com/Dan1e1B/Inkwell/blob/main/exploits/v3-unsafe-ipc-preload.md)):

```js
window.inkwell.exportPdf({ markdown: 'x', title: 't', extraArgs: '--version' })
```

The handler is reached with a renderer-chosen argument. On its own that is
harmless; combined with the sink in [V4](04-xss-to-rce.md) it is RCE.

## Why it works

Context isolation and a `contextBridge` limit the *surface* to the functions the
preload chose to expose — but they do nothing about what those functions *do* with
their arguments. `exportPdf` is effectively "let the renderer choose part of a
shell command." The renderer is where untrusted content runs, so this is handing a
dangerous capability to the least trusted place.

This is the **enabling condition** for the whole XSS→RCE chain. V1 and V2 only give
attacker code in the renderer; it is V3 that lets that code reach a sink.

## Fix

Expose the narrowest possible API. The renderer should not choose shell arguments
at all:

```diff
- exportPdf: (payload) => ipcRenderer.invoke('export-pdf', payload),
+ // only the note is forwarded; extra flags (if any) are chosen by the main process
+ exportPdf: ({ markdown, title }) => ipcRenderer.invoke('export-pdf', { markdown, title }),
```

Then drop `extraArgs` from the handler too (see [V4](04-xss-to-rce.md)). Closing V3
neutralises the RCE even with V1 and V2 still present.

!!! tip "Best practice"
    Design bridge functions around *intents* ("export this note"), never around
    *mechanisms* ("run pandoc with these flags"). Validate every argument in the
    main process as well — defence in depth.

## How detection tools see it

**XGuard** (CCS'22) addresses this class two ways. Its companion static analysis
scans source for over-permissive bridges — handing over a full API, wrapping it
loosely, or restricting it only partially — which is exactly how it confirmed the
Twinkle Tray case in the PIC. Its runtime defence profiles which calls may cross
from renderer to main and blocks unfamiliar ones.

→ Next: [V4. XSS escalating to RCE](04-xss-to-rce.md)
