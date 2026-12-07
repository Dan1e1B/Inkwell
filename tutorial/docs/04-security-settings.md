# 4. Security settings

!!! abstract "What you'll learn"
    - The four `webPreferences` flags that decide how powerful a window is
    - What each flag protects against, in plain terms
    - What a secure window looks like next to an insecure one

## Concept

When the main process creates a window, it passes a `webPreferences` object. A few
flags in there decide how much damage a bug in that window's page could do. These are
the exact flags tabulated in the PIC2 report (§2.1, Table 1).

Here is each one, in plain language:

| Flag | Secure value | If you set it wrong |
|------|--------------|----------------------|
| `nodeIntegration` | `false` | `true` lets the page call `require('child_process')` and run programs directly. Any XSS becomes instant code execution. |
| `contextIsolation` | `true` | `false` merges the page and preload into one world, so the page can tamper with the preload's internals. |
| `sandbox` | `true` | `false` removes the operating system's sandbox around the renderer. |
| `webSecurity` | `true` | `false` switches off the same-origin policy for that window. |

Two reasons this still matters in real apps:

1. These safe defaults are relatively recent (context isolation only became the
   default in Electron 12). Older apps, and apps that copied old tutorials, often
   still turn them off.
2. The flags interact. `nodeIntegration: true` alone is game over. But even with it
   off, `contextIsolation: false` is enough for the subtler
   [prototype-pollution attack](vulns/08-prototype-pollution.md).

## Hands-on: Inkwell's two windows

Inkwell ships two windows on purpose, with opposite settings, so you can see the
contrast.

### The secure main window

The main window is created with this `webPreferences` block:

```js
webPreferences: {
  preload: path.join(__dirname, '..', 'preload', 'preload.js'),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
},
```

Reading it flag by flag:

- `preload` points at the preload script from the [last chapter](03-preload-and-context-isolation.md).
- `contextIsolation: true` keeps the page and preload in separate worlds.
- `nodeIntegration: false` means the page cannot `require` Node modules.
- `sandbox: true` keeps the OS sandbox around the renderer.

This is the baseline every window should use.

### The insecure legacy window

Inkwell also has an opt-in "Legacy preview" pop-out. It reproduces the old,
pre-hardening configuration as a teaching example:

```js
webPreferences: {
  preload: path.join(__dirname, '..', 'preload', 'legacy-preload.js'),
  nodeIntegration: false,
  contextIsolation: false,
  sandbox: false,
},
```

Compare it to the secure block above. Two flags are flipped:

- `contextIsolation: false` means the page and preload now share one world.
- `sandbox: false` means the OS sandbox is gone.

We deliberately leave `nodeIntegration: false`, so the window is not *trivially*
exploitable. The escalation has to work for its RCE. More on that in
[V7](vulns/07-insecure-configuration.md).

Everything dangerous that is impossible in the main window becomes possible in this
one. That is the whole point of [V7](vulns/07-insecure-configuration.md) and
[V8](vulns/08-prototype-pollution.md).

### One more layer: Content-Security-Policy

The four flags control what a window can *reach*. A **Content-Security-Policy (CSP)**
controls what the page may *load and run* once content is in it (which scripts, which
images, whether inline `onerror` handlers fire). A desktop app loading local files
has no web server to send a CSP, so it must set one itself. Inkwell ships without
one, which is part of why injected markup runs so freely in
[V1](vulns/01-unsanitised-html.md).

!!! tip "Key takeaways"
    - `nodeIntegration`, `contextIsolation`, `sandbox`, `webSecurity` decide how far
      a renderer bug can reach.
    - Keep all four at their secure defaults, and add a CSP.
    - Inkwell's two windows are a live before-and-after of these flags.

## Get the final files

[:material-file-code-outline: View main.js](https://github.com/Dan1e1B/Inkwell/blob/main/src/main/main.js){ .md-button }
[:material-file-code-outline: View legacy-window.js](https://github.com/Dan1e1B/Inkwell/blob/main/src/main/legacy-window.js){ .md-button }
[:material-download: Download legacy-window.js](https://raw.githubusercontent.com/Dan1e1B/Inkwell/main/src/main/legacy-window.js){ .md-button }

→ Next: [Building the notes app](05-building-the-notes-app.md)
