# V7. Insecure `BrowserWindow` configuration

!!! abstract "What you'll learn"
    - What flipping the security flags actually changes at runtime
    - Why `contextIsolation:false` merges two worlds that should stay apart
    - How to confirm the difference yourself

**PIC class:** Insecure `BrowserWindow` configuration (§2.1, Table 1).

## Vulnerable code

Inkwell's main window is hardened. Its opt-in **legacy preview** window is not — it
reproduces the Discord-era configuration on purpose:

```js title="src/main/legacy-window.js"
--8<-- "src/main/legacy-window.js"
```

`contextIsolation:false` and `sandbox:false` are the dangerous choices here. (We
leave `nodeIntegration:false` so that escalation has to go through
[V8](08-prototype-pollution.md) rather than a trivial `require`.)

## Exploit (benign PoC)

Observation, not a payload (see [`exploits/v7-insecure-configuration.md`](https://github.com/Dan1e1B/Inkwell/blob/main/exploits/v7-insecure-configuration.md)).
Open any note, click **Legacy preview**, open its DevTools:

```js
typeof window.legacyExport   // "function"  -> preload globals are reachable
typeof window.__legacyNote   // "object"    -> shared context
```

In the hardened main window both are `undefined`: the page cannot see the preload's
world at all.

## Why it works

With `contextIsolation:true`, the preload and the page run in two separate
JavaScript worlds inside the same renderer. Turn it off and they share one world:
every variable, function and built-in prototype the preload touches is now readable
and writable by the page's untrusted scripts. `sandbox:false` additionally removes
the OS-level sandbox from the renderer.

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

This single setting is what makes [V8](08-prototype-pollution.md) possible.

!!! danger "The worse variant"
    If you also set `nodeIntegration:true`, the page gets `require` directly and the
    [V1](01-unsanitised-html.md) injection alone becomes instant RCE — no bridge, no
    pollution needed. That is the classic copied-from-an-old-tutorial mistake the
    PIC calls out as unrealistically easy.

## Fix

Use the same secure baseline as the main window, and pass per-window data through
`contextBridge` instead of shared globals:

```diff
   webPreferences: {
     preload: path.join(__dirname, '..', 'preload', 'legacy-preload.js'),
-    nodeIntegration: false,
-    contextIsolation: false,
-    sandbox: false,
+    nodeIntegration: false,
+    contextIsolation: true,
+    sandbox: true,
   },
```

## How detection tools see it

Insecure `webPreferences` are the easiest Electron problem to catch *statically*,
because they are visible in the source without running anything. **Electronegativity**
and XGuard's companion scanner both flag `contextIsolation:false`,
`nodeIntegration:true` and `sandbox:false` directly.

→ Next: [V8. Prototype pollution](08-prototype-pollution.md)
