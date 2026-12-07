# How Electron Works, and How It Breaks

A hands-on tutorial that builds up Electron from first principles and then takes
it apart. Every concept is grounded in one small, real app: **Inkwell**, a
markdown notebook that is *deliberately* vulnerable.

!!! danger "Intentionally vulnerable software"
    Inkwell is for education and research only. It contains real, exploitable
    flaws on purpose. **Do not use it for real notes, and do not deploy it.**
    Every intentional flaw is marked in the source with a `// VULN: <ID>` comment
    and listed in [`VULNERABILITIES.md`](https://github.com/Dan1e1B/Inkwell/blob/main/VULNERABILITIES.md).

## Who this is for

Developers and security students who know JavaScript but have never looked inside
Electron. You will come out knowing how the main/renderer split works, why a
web bug in a desktop app can become remote code execution, and what each of
Electron's security settings actually protects against.

## How it is organised

The tutorial has two halves.

1. **Electron internals** — what the framework is, how its processes talk, and
   what the preload bridge and the security flags do. No attacks yet, just the
   mental model you need.
2. **Vulnerabilities by example** — one post per vulnerability class, each
   following the same rhythm:

    > **Vulnerable code → Exploit (benign PoC) → Why it works → Fix → How
    > detection tools see it.**

## The vulnerability classes

These map one-to-one onto the taxonomy in the PIC2 report *"A Dataset and
Taxonomy of Vulnerable Electron Applications"*. The same names and classes are
used throughout.

| ID | Class | Real-world shape |
|----|-------|------------------|
| [V1](vulns/01-unsanitised-html.md) | Unsanitised content rendered as HTML | GraSSHopper (DOMTyping) |
| [V2](vulns/02-code-injection.md) | Code injection (eval-family sink) | CoinDef targets |
| [V3](vulns/03-unsafe-ipc-preload.md) | Unsafe IPC / over-exposed preload | Twinkle Tray (XGuard) |
| [V4](vulns/04-xss-to-rce.md) | XSS escalating to RCE | Microsoft Teams (XGuard) |
| [V5](vulns/05-path-traversal.md) | Path traversal via unvalidated IPC input | CWE-22 |
| [V6](vulns/06-deep-link-mpv.md) | Custom-protocol / deep-link message progression | Paperlib (Buzz to Boom) |
| [V7](vulns/07-insecure-configuration.md) | Insecure `BrowserWindow` configuration | — |
| [V8](vulns/08-prototype-pollution.md) | Prototype pollution bypassing context isolation | Discord (CoinDef) |

## Run the app first

```bash
git clone https://github.com/Dan1e1B/Inkwell
cd Inkwell
npm install
npm start
```

Then start with [What is Electron?](01-what-is-electron.md).
