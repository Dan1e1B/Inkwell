# 4. Security settings

!!! abstract "What you'll learn"
    - The four `webPreferences` flags that decide a renderer's power
    - What each one protects against, and when its default changed
    - What a secure baseline `BrowserWindow` looks like

## Concept

Every `BrowserWindow` is created with a `webPreferences` object. Four flags
dominate its security posture. These are exactly the flags tabulated in the PIC2
report (§2.1, Table 1).

| Flag | Secure default since | Effect when disabled / set to `false` |
|------|----------------------|----------------------------------------|
| `nodeIntegration` | `false` (Electron 5) | Renderer JS (including remote web content) can `require()` Node modules directly. |
| `contextIsolation` | `true` (Electron 12) | Page JS and the preload share one context; the page can override built-ins the preload relies on. |
| `sandbox` | `true` (Electron 20) | The renderer runs without the OS-level sandbox restricting its system calls. |
| `webSecurity` | `true` (always) | Same-origin policy and mixed-content blocking are disabled for that window. |

Two things make this a live issue, not a solved one:

1. These defaults **tightened relatively recently**. Apps built on older Electron
   versions, or apps that explicitly opt back into the old behaviour "for
   convenience," are still common.
2. The flags interact. `nodeIntegration:true` alone turns any XSS into instant RCE
   (the page just calls `require('child_process')`). But even with it off,
   `contextIsolation:false` is enough for the subtler
   [prototype-pollution](vulns/08-prototype-pollution.md) escalation.

!!! danger "The classic beginner mistake"
    `nodeIntegration: true` + `contextIsolation: false` is the "it just works"
    configuration copied from old tutorials. With it, the
    [unsanitised-HTML bug](vulns/01-unsanitised-html.md) alone is remote code
    execution. The PIC report calls this out as the obvious, unrealistic case —
    which is why Inkwell's *main* window does not use it.

## Hands-on: Inkwell's two windows

Inkwell deliberately ships **two** windows with opposite postures, so you can see
the difference.

The **main editor window** uses the full secure baseline:

```js title="src/main/main.js"
--8<-- "src/main/main.js:create-main-window"
```

The opt-in **legacy preview window** is the pre-hardening configuration
(`contextIsolation:false`, `sandbox:false`), kept as a teaching example:

```js title="src/main/legacy-window.js"
--8<-- "src/main/legacy-window.js"
```

Everything dangerous that is impossible in the main window becomes possible in the
legacy one. That contrast is the whole point of
[V7](vulns/07-insecure-configuration.md) and
[V8](vulns/08-prototype-pollution.md).

### A note on Content-Security-Policy

The four flags control what a renderer can *reach*; a **Content-Security-Policy
(CSP)** controls what the page is allowed to *load and run* once content ends up in
it. An Electron app loading local files has no web server to send a CSP header, so
it must set one explicitly (a `<meta>` tag or a session response listener). Inkwell
ships without one, which is one reason injected markup runs so freely in
[V1](vulns/01-unsanitised-html.md).

!!! tip "Key takeaways"
    - `nodeIntegration`, `contextIsolation`, `sandbox`, `webSecurity` decide how
      much damage a renderer bug can do.
    - Keep all four at their secure defaults; set an explicit CSP too.
    - Old defaults linger in real apps, which is why these classes still matter.

→ Next: [Building the notes app](05-building-the-notes-app.md)
