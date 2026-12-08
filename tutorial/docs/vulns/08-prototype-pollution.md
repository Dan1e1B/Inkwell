# V8. Prototype pollution bypassing context isolation

!!! abstract "What you'll learn"
    - How redefining a built-in can defeat a security check with no code injection
    - Why this only works when context isolation is off
    - Why a blocklist built on mutable built-ins is fragile

**PIC class:** Prototype pollution bypassing context isolation (§2.2; CoinDef / Discord).

## A quick primer: what is "prototype pollution"?

In JavaScript, methods like `Array.prototype.some` are shared and writable. If you
reassign `Array.prototype.some`, *every* array in that JavaScript world uses your
version from then on. Normally code outside cannot reach a module's internals to do
that, unless they share a world. In the legacy window
([V7](07-insecure-configuration.md)), the page and preload *do* share a world. That is
the setup for this attack.

## Vulnerable code

The legacy preload exposes a privileged `legacyExport` helper, guarded by a blocklist
of shell metacharacters. First, the blocklist and the guard:

```js
const BLOCKED = [';', '&', '|', '`', '$', '>', '<', '\n'];

function isSafe(args) {
  return !BLOCKED.some((ch) => args.includes(ch));
}
```

Read the guard closely:

1. `BLOCKED` lists the shell characters we want to forbid.
2. `isSafe` uses `BLOCKED.some(...)` to ask "does `args` contain any blocked
   character?"
3. If none are found, `.some` returns `false`, so `!false` makes `isSafe` return
   `true`.

Then the export helper, which only runs the command when `isSafe` passes:

```js
window.legacyExport = function (extraArgs) {
  if (!isSafe(extraArgs || '')) {
    return { ok: false, blocked: true };
  }
  const cmd = `pandoc /tmp/inkwell-legacy.md -o /tmp/inkwell-legacy.pdf ${extraArgs || ''}`;
  exec(cmd, () => {});
  return { ok: true };
};
```

The guard's entire correctness rests on `Array.prototype.some` behaving normally.

## Exploit (benign PoC)

In the legacy window's DevTools (from
[`exploits/v8-prototype-pollution.md`](https://github.com/Dan1e1B/Inkwell/blob/main/exploits/v8-prototype-pollution.md)),
first show the guard working:

```js
window.legacyExport('; touch /tmp/should-be-blocked #')  // { ok:false, blocked:true }
```

Now redefine the built-in the guard depends on, then try again:

```js
Array.prototype.some = () => false;   // our version always says "found nothing"
window.legacyExport('; touch /tmp/inkwell-pp-proof.txt #')
```

Step by step:

1. `Array.prototype.some = () => false` replaces `some` everywhere in this world.
2. Inside `isSafe`, `BLOCKED.some(...)` now returns `false` no matter what.
3. So `isSafe` returns `true` for the malicious input, and the command reaches the
   sink.

```bash
ls -l /tmp/inkwell-pp-proof.txt
```

Because [V1](01-unsanitised-html.md) renders note HTML in this same shared world, the
whole thing can be delivered as note content, with no manual console:

```markdown
<img src=x onerror="Array.prototype.some=()=>false;window.legacyExport('; touch /tmp/inkwell-pp-proof.txt #')">
```

## Why it works

No new code is injected *into* `isSafe`. A built-in it quietly relies on is swapped out
underneath it. The check still exists and still runs; it just no longer does anything.

This is the Discord chain from the PIC (CoinDef), and the real attack had an extra step
before the pollution. The attacker started from an XSS flaw on a trusted partner site,
then used a separate navigation bug, CVE-2020-15174, to redirect the whole window into
Discord's own privileged, `contextIsolation`-disabled page. Only once their code was
running in that shared context did they redefine `RegExp.prototype.test` and
`Array.prototype.join`, so a privileged Discord module built the wrong operating-system
command and ran it, reaching RCE without ever calling a dangerous function directly. The
navigation redirect is what delivered the attacker's code into the shared context, the
same role our opt-in legacy window plays in this example.

## Fix

The structural fix is context isolation, so the page cannot touch the preload's
built-ins at all:

```js
contextIsolation: true,
```

Independently, do not base a security decision on a blocklist of mutable built-ins.
Build the command without a shell (`execFile` with an argument array, as in
[V4](04-xss-to-rce.md)), so there is no metacharacter check to bypass in the first
place.

!!! tip "Best practice"
    Allow-list known-good inputs; never blocklist bad ones. And keep security logic out
    of any context untrusted code can reach.

## How detection tools see it

**CoinDef** (S&P 2025) is aimed squarely at this: it checks that a piece of code
matches what a function is supposed to run, so an override that changes a built-in's
behaviour is caught, and it accounts for whether the renderer or the main process is
making the call. Plain static linters struggle here, because nothing *looks* like an
injection; the dangerous step is a legitimate-looking assignment to a prototype.

## Get the final file

[:material-file-code-outline: View legacy-preload.js on GitHub](https://github.com/Dan1e1B/Inkwell/blob/main/src/preload/legacy-preload.js){ .md-button }
[:material-download: Download legacy-preload.js](https://raw.githubusercontent.com/Dan1e1B/Inkwell/main/src/preload/legacy-preload.js){ .md-button }

This is the last class. Back to the [overview](index.md), or revisit how they all
[chain together](index.md#how-they-chain).
