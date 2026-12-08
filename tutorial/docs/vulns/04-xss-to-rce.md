# V4. XSS escalating to RCE

!!! abstract "What you'll learn"
    - How the renderer-to-main chain completes into real code execution
    - Why building a shell command from strings is the root cause
    - How `execFile` removes the danger entirely

**PIC class:** XSS escalating to RCE / OS command injection (§2.2 / §4.5 CWE-78; XGuard / Microsoft Teams).

## Vulnerable code

This is the sink the earlier flaws aim at. It is the last step of the export handler
from [the build group](../build/05-export-and-settings.md):

```js
const cmd = `pandoc "${tmpMd}" -o "${filePath}" ${extraArgs || ''}`;
exec(cmd, (error, _stdout, stderr) => { /* ... */ });
```

`exec` runs its string through a shell, like typing it in a terminal. A shell treats
characters like `;`, `|` and `&` as command separators. So if `extraArgs` contains
`; something`, the shell runs `something` as a second command. And `extraArgs` came
from the renderer.

## Exploit (benign PoC)

This chains three flaws: **V1** (get a script running), **V3** (reach the bridge),
**V4** (the sink). Create a note with this body (from
[`exploits/v4-xss-to-rce.md`](https://github.com/Dan1e1B/Inkwell/blob/main/exploits/v4-xss-to-rce.md)):

```markdown
# Shared study notes

<iframe srcdoc="<script>window.parent.inkwell.exportPdf({markdown:'x',title:'notes',extraArgs:'; touch /tmp/inkwell-rce-proof.txt #'})</script>"></iframe>
```

Walk through what happens:

1. **The note is rendered as HTML ([V1](01-unsanitised-html.md)).** The `<iframe>`
   with a `srcdoc` runs its inner `<script>`.
2. **The script reaches the bridge ([V3](03-unsafe-ipc-preload.md)).** The iframe
   shares the page's origin, so it can call `window.parent.inkwell.exportPdf(...)` and
   set its own `extraArgs`.
3. **The handler builds the command (V4).** `extraArgs` is
   `; touch /tmp/inkwell-rce-proof.txt #`, so the shell runs the real pandoc command,
   then, after the `;`, our `touch` command. The trailing `#` comments out the rest.
4. **Confirm the save dialog.** The injected command runs whether or not pandoc itself
   succeeds.

Verify it ran:

```bash
ls -l /tmp/inkwell-rce-proof.txt
```

```mermaid
sequenceDiagram
    participant Note as Note content
    participant R as Renderer (iframe)
    participant B as Bridge (V3)
    participant M as Main process (exec)
    Note->>R: srcdoc script runs (V1)
    R->>B: inkwell.exportPdf({extraArgs:'; touch … #'})
    B->>M: ipc 'export-pdf'
    M->>M: exec("pandoc … ; touch … #")  (V4)
    M-->>R: command executed
```

## Why it works

Every step reuses a legitimate feature: preview rendering, the export bridge, the
pandoc-flags setting. Nothing looks malicious on its own. And note the window is fully
hardened (`nodeIntegration:false`, `contextIsolation:true`, `sandbox:true`) and it
*still* reaches RCE, because the dangerous capability was handed across the IPC
boundary. Secure renderer settings do not help once the main process trusts renderer
input.

This is the Microsoft Teams chain from the PIC in miniature: injected script fires IPC
that a legitimate feature handles, ending in a native command.

## Fix

Do not build a shell string from caller input. `execFile` takes the program and an
array of arguments and uses no shell, so `;` and friends have no special meaning:

```js
execFile('pandoc', [tmpMd, '-o', filePath], (error, _stdout, stderr) => { /* ... */ });
```

If power users genuinely need extra flags, validate them in the main process against a
strict allow-list of known pandoc options. Never pass them through a shell.

## How detection tools see it

**XGuard** (CCS 2022) builds a profile of calls allowed to cross from renderer to
main, then blocks unfamiliar ones at runtime. The attacker's `exportPdf` call with
hostile `extraArgs` does not match any legitimate pattern. A static analyser can also
flag `child_process.exec` reachable from an IPC handler as a command sink.

## Get the final file

[:material-file-code-outline: View ipc-export.js on GitHub](https://github.com/Dan1e1B/Inkwell/blob/main/src/main/ipc-export.js){ .md-button }
[:material-download: Download ipc-export.js](https://raw.githubusercontent.com/Dan1e1B/Inkwell/main/src/main/ipc-export.js){ .md-button }

→ Next: [V5. Path traversal](05-path-traversal.md)
