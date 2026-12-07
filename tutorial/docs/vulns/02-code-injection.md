# V2. Code injection (eval-family sink)

!!! abstract "What you'll learn"
    - How a convenience feature becomes an arbitrary-code sink
    - Why `new Function` and `eval` are the same risk
    - How to evaluate untrusted expressions safely

**PIC class:** Code injection into an eval-family sink (§2.2 / §4.5 CWE-94; CoinDef).

## Vulnerable code

Inkwell has a quick-calc: write `{{ 2 + 2 }}` in a note and the preview shows `4`. It
is implemented by evaluating the text between the braces:

```js
function expandInlineCalc(text) {
  return text.replace(/\{\{([^{}]+)\}\}/g, (_match, expr) => {
    try {
      const value = new Function(`return (${expr});`)();
      return `<span class="calc-chip">${value}</span>`;
    } catch (err) {
      return `<span class="calc-chip calc-error">#ERR</span>`;
    }
  });
}
```

The key line is `new Function(\`return (${expr});\`)()`. `new Function(...)` compiles
and runs its string argument as JavaScript, and `expr` is note content.

## Exploit (benign PoC)

A note body of (see
[`exploits/v2-code-injection.md`](https://github.com/Dan1e1B/Inkwell/blob/main/exploits/v2-code-injection.md)):

```markdown
Result: {{ (alert('V2: new Function executed note content'), 21 * 2) }}
```

shows the alert, then renders a `42` chip. The expression ran as real code.

## Why it works

`new Function` and `eval` do not distinguish "arithmetic" from "any statement."
Whatever lands between the braces runs with the renderer's full capabilities. That
includes reaching the bridge directly, which makes this a second independent entry
into the same chain as [V1](01-unsanitised-html.md). For example, a note containing:

```js
{{ window.inkwell.exportPdf({markdown:'x', title:'t', extraArgs:'; touch /tmp/pwned #'}) }}
```

reaches the sink in [V4](04-xss-to-rce.md) with no HTML injection at all.

## Fix

Never evaluate untrusted input as code. For a tiny calculator, parse a restricted
arithmetic grammar instead:

```js
const value = evalArithmetic(expr); // accepts only numbers and + - * / ( )
```

where `evalArithmetic` accepts only digits, whitespace, and the operators
`+ - * / ( )` and refuses everything else. If the feature is not essential, delete
it: the simplest fix is removing the sink.

## How detection tools see it

**CoinDef** (S&P 2025) targets exactly this: untrusted strings reaching
`eval`/`Function`-family sinks. It enforces the structural integrity of the code that
runs, so injected statements that change the program's shape are rejected. A static
linter will also flag `new Function` and `eval` as dangerous sinks on sight.

## Get the final file

[:material-file-code-outline: View renderer.js on GitHub](https://github.com/Dan1e1B/Inkwell/blob/main/src/renderer/renderer.js){ .md-button }
[:material-download: Download renderer.js](https://raw.githubusercontent.com/Dan1e1B/Inkwell/main/src/renderer/renderer.js){ .md-button }

→ Next: [V3. Unsafe IPC / preload exposure](03-unsafe-ipc-preload.md)
