# V7. Insecure `BrowserWindow` configuration

!!! abstract "What you'll learn"
    - What flipping the security flags actually changes at runtime
    - Why `contextIsolation:false` merges two worlds that should stay apart
    - How to confirm the difference yourself

**PIC class:** Insecure `BrowserWindow` configuration (§2.1, Table 1).

## Vulnerable code

Inkwell's main window is hardened. Its opt-in "legacy preview" window is not. It
reproduces the Discord-era configuration on purpose:

```js
webPreferences: {
  preload: path.join(__dirname, '..', 'preload', 'legacy-preload.js'),
  nodeIntegration: false,
  contextIsolation: false,
  sandbox: false,
},
```

The two dangerous lines:

```js
contextIsolation: false,
sandbox: false,
```

- `contextIsolation: false` means the page's JavaScript and the preload's JavaScript
  now run in one shared world, instead of two separate ones.
- `sandbox: false` means the operating-system sandbox around the renderer is removed.

We deliberately keep `nodeIntegration: false`, so the window is not *trivially*
exploitable. The escalation in [V8](08-prototype-pollution.md) has to work for its RCE.

## Exploit (benign PoC)

This post is an observation, not a payload. Open any note, click **Legacy preview**,
open that window's DevTools, and run (from
[`exploits/v7-insecure-configuration.md`](https://github.com/Dan1e1B/Inkwell/blob/main/exploits/v7-insecure-configuration.md)):

```js
typeof window.legacyExport   // "function"  -> preload globals are reachable
typeof window.__legacyNote   // "object"    -> shared context
```

Now do the same in the hardened main window: both are `undefined`. The page there
cannot see the preload's world at all. That difference is the whole effect of the flag.

## Why it works

With `contextIsolation: true`, the preload and the page run in two separate JavaScript
worlds inside one window. Turn it off and they share a world: every variable, function
and built-in prototype the preload touches is now readable and writable by the page's
untrusted scripts.

```mermaid
flowchart TB
    subgraph Secure [Main window: contextIsolation true]
        direction LR
        pa[preload world] -.->|only exposed API| ga[page world]
    end
    subgraph Insecure [Legacy window: contextIsolation false]
        direction LR
        pb[preload + page share ONE world]
    end
```

That shared world is precisely what makes [V8](08-prototype-pollution.md) possible.

!!! danger "The worse variant"
    If you also set `nodeIntegration: true`, the page gets `require` directly, and the
    [V1](01-unsanitised-html.md) injection alone becomes instant RCE: no bridge, no
    pollution needed. That is the classic copied-from-an-old-tutorial mistake the PIC
    calls out as unrealistically easy.

## Fix

Use the same secure baseline as the main window, and pass per-window data through
`contextBridge` instead of shared globals:

```js
webPreferences: {
  preload: path.join(__dirname, '..', 'preload', 'legacy-preload.js'),
  nodeIntegration: false,
  contextIsolation: true,
  sandbox: true,
},
```

## How detection tools see it

Insecure `webPreferences` are the easiest Electron problem to catch statically,
because they are visible in the source without running anything. **Electronegativity**
and XGuard's companion scanner both flag `contextIsolation:false`,
`nodeIntegration:true` and `sandbox:false` directly.

## Get the final file

[:material-file-code-outline: View legacy-window.js on GitHub](https://github.com/Dan1e1B/Inkwell/blob/main/src/main/legacy-window.js){ .md-button }
[:material-download: Download legacy-window.js](https://raw.githubusercontent.com/Dan1e1B/Inkwell/main/src/main/legacy-window.js){ .md-button }

→ Next: [V8. Prototype pollution](08-prototype-pollution.md)
