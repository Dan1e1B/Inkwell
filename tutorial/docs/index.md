---
hide:
  - toc
---

<div class="ink-hero" markdown>

# How Electron Works, and How It Breaks

<p class="ink-tagline">The desktop apps you use every day, VS Code, Slack, Discord and Teams, are not native programs. They are web pages bundled with a browser and full access to your files and your shell. That single design choice can turn an ordinary web bug into code running on your machine. This is a hands-on tour of exactly how, built on one small app you get to break, and then fix, yourself.</p>

[Start the tutorial](01-what-is-electron.md){ .md-button .md-button--primary }
[Jump to the attacks](vulns/index.md){ .md-button }

</div>

## One note. One command. No warning.

Open a shared study note in the app this tutorial builds, and with the wrong (and very
common) configuration, that note can quietly run a command on your computer, from plain
text alone. No download, no prompt, no exploit kit. That is not a quirk of one app. It is
the shape of an entire family of Electron bugs that has produced real one-click
remote-code-execution flaws in software used by millions.

By the end of this tutorial you will have triggered that attack with your own hands,
followed every process it hops through, and closed it.

## What you will walk away with

<div class="grid cards" markdown>

-   :material-brain: **A real mental model**

    ---

    How Electron actually works under the hood: the main and renderer processes, the
    preload bridge, context isolation, and the handful of flags that hold the whole
    security model together.

-   :material-hammer-wrench: **Something you built**

    ---

    A complete Electron notes app, assembled from an empty folder one feature at a time,
    so the architecture is yours, not a black box.

-   :material-sword-cross: **Eight attacks, exploited and fixed**

    ---

    Eight vulnerability classes, each drawn from a documented real-world CVE, that you
    exploit safely and then patch, so you understand both the break and the repair.

-   :material-eye-outline: **An attacker's eye**

    ---

    The instinct to look at any Electron app and spot the small, innocent-looking
    decisions that let a web bug escalate to remote code execution.

</div>

!!! danger "Intentionally vulnerable software"
    The app in this tutorial, Inkwell, contains real, exploitable flaws on purpose.
    **Do not use it for real notes, and do not deploy it.** Every flaw is marked in the
    source with a `// VULN: <ID>` comment, and every exploit here is a harmless
    proof-of-concept that only writes a marker file or pops an alert.

## How it is organised

Three parts, meant to be read in order: learn how it works, build it, then break it.

<div class="grid cards" markdown>

-   :material-book-open-variant: **Electron internals**

    ---

    What the framework is, how its processes talk, and what the preload bridge and the
    security flags do. The mental model, before any attacks.

    [:octicons-arrow-right-24: Start here](01-what-is-electron.md)

-   :material-hammer-wrench: **Build the notes app**

    ---

    Build Inkwell from an empty folder to the finished app, one feature at a time, with a
    flag raised each time a vulnerability sneaks in.

    [:octicons-arrow-right-24: Start building](build/index.md)

-   :material-bug: **Vulnerabilities by example**

    ---

    One post per vulnerability class: vulnerable code, a live exploit, why it works, the
    fix, and how real detection tools catch it.

    [:octicons-arrow-right-24: See the attacks](vulns/index.md)

</div>

## The eight ways it breaks

Every class below is grounded in the PIC2 study of real Electron vulnerabilities, and
each one has its own walkthrough with a working, benign exploit.

| ID | Class | Real-world shape |
|----|-------|------------------|
| [V1](vulns/01-unsanitised-html.md) | Unsanitised content rendered as HTML | GraSSHopper (DOMTyping) |
| [V2](vulns/02-code-injection.md) | Code injection (eval-family sink) | CoinDef targets |
| [V3](vulns/03-unsafe-ipc-preload.md) | Unsafe IPC / over-exposed preload | Twinkle Tray (XGuard) |
| [V4](vulns/04-xss-to-rce.md) | XSS escalating to RCE | Microsoft Teams (XGuard) |
| [V5](vulns/05-path-traversal.md) | Path traversal via unvalidated IPC input | CWE-22 |
| [V6](vulns/06-deep-link-mpv.md) | Custom-protocol / deep-link message progression | Paperlib (Buzz to Boom) |
| [V7](vulns/07-insecure-configuration.md) | Insecure `BrowserWindow` configuration | (none) |
| [V8](vulns/08-prototype-pollution.md) | Prototype pollution bypassing context isolation | Discord (CoinDef) |

## Run it while you read

```bash
git clone https://github.com/Dan1e1B/Inkwell
cd Inkwell
npm install
npm start
```

Then open [What is Electron?](01-what-is-electron.md) and start breaking things.
