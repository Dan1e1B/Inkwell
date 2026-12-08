# Vulnerabilities by example

!!! danger "Benign exploits only"
    Every proof-of-concept in this chapter is harmless by design: it pops an
    `alert`, writes a marker file to `/tmp`, or opens a dialog. None exfiltrate data
    or call the network. Never swap in a real payload.

This chapter walks one vulnerability class at a time. Each maps to a pattern from the
PIC2 report *"A Dataset and Taxonomy of Vulnerable Electron Applications"* and every
post follows the same structure:

> **vulnerable code, then exploit, then why it works, then fix, then how detection
> tools see it.**

!!! info "Why these classes, and not others"
    This list is not arbitrary. Four of the classes are the patterns the PIC teaches by
    example (§2.2): XSS escalating to RCE (V1, V3, V4), unsanitised content rendered as
    HTML (V1), unsafe IPC / preload exposure (V3), and prototype pollution (V8). The
    deep-link message progression (V6) is the Paperlib zero-day the PIC walks through in
    §2.1. And the PIC's own dataset (§4.5) finds cross-site scripting, code injection
    (V2) and path traversal (V5) to be the three most reported weakness types across its
    450 real advisories, which is why those appear here too. Inkwell is kept small on
    purpose, so each class can be studied on its own before they are chained together.

## The classes

| ID | Class | PIC reference | Covered by |
|----|-------|---------------|-----------|
| [V1](01-unsanitised-html.md) | Unsanitised content rendered as HTML | §2.2, DOMTyping | `renderer.js` `innerHTML` |
| [V2](02-code-injection.md) | Code injection (eval-family sink) | §2.2 / §4.5 CWE-94, CoinDef | `renderer.js` `new Function` |
| [V3](03-unsafe-ipc-preload.md) | Unsafe IPC / over-exposed preload | §2.2, XGuard | `preload.js` `exportPdf` |
| [V4](04-xss-to-rce.md) | XSS escalating to RCE | §2.2 / §4.5 CWE-78, XGuard | `ipc-export.js` `exec` |
| [V5](05-path-traversal.md) | Path traversal via unvalidated IPC input | §4.5 CWE-22 | `ipc-notes.js` |
| [V6](06-deep-link-mpv.md) | Deep-link message progression | §2.1 Fig 3, Buzz to Boom | `deep-link.js` |
| [V7](07-insecure-configuration.md) | Insecure `BrowserWindow` config | §2.1 Table 1 | `legacy-window.js` |
| [V8](08-prototype-pollution.md) | Prototype pollution bypassing context isolation | §2.2, CoinDef | `legacy-preload.js` |

## How they chain

The individual flaws are small. The danger is in how they compose, exactly the
real-world chains the PIC describes.

```mermaid
flowchart LR
    V1[V1 unsanitised HTML] --> V3[V3 over-exposed bridge]
    V2[V2 code injection] --> V3
    V3 --> V4[V4 command sink = RCE]
    V6[V6 deep link] --> V1
    V7[V7 insecure config] --> V8[V8 prototype pollution]
    V8 --> sink[(command execution)]
```

- **XSS to RCE (Teams shape):** V1 then V3 then V4. Fix V3 or V4 and the RCE closes.
- **One-click deep link (Paperlib shape):** V6 then V1 then V3 then V4. Fix V6 and
  the progression breaks before the renderer.
- **Insecure window (Discord shape):** V7 enables V8, bypassing the guard on the sink.

Start with [V1](01-unsanitised-html.md).
