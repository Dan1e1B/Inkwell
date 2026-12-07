// Preload for the legacy preview window.
//
// This window runs with contextIsolation:false (see legacy-window.js), so this
// preload shares one JavaScript world with the page it is attached to. Anything
// it puts on `window`, and any built-in it relies on, is reachable and
// writable by the page's own (untrusted) scripts.

const { exec } = require('child_process');

// The note to preview is handed in as a launch argument. Because context
// isolation is off, we can drop it straight onto the shared window object.
const noteArg = process.argv.find((a) => a.startsWith('--note='));
window.__legacyNote = noteArg
  ? JSON.parse(decodeURIComponent(noteArg.slice('--note='.length)))
  : {};

// A privileged "export" helper, exposed directly on window (no contextBridge,
// because context isolation is already off here). It guards the shell command
// with a blocklist of metacharacters.
const BLOCKED = [';', '&', '|', '`', '$', '>', '<', '\n'];

// VULN: V8 - Prototype pollution bypassing context isolation.
// isSafe() is the only thing between caller input and exec(). It uses
// Array.prototype.some to scan for shell metacharacters. Because the page shares
// this JavaScript context, page code can redefine Array.prototype.some so the
// scan always reports "nothing found", and the check passes for any input. No
// code is injected into isSafe itself - a trusted built-in is swapped out from
// underneath it. The fix is contextIsolation:true (separate worlds) and not
// basing a security decision on mutable built-ins.
// --8<-- [start:v8-guard]
function isSafe(args) {
  return !BLOCKED.some((ch) => args.includes(ch)); // VULN: V8
}

window.legacyExport = function (extraArgs) {
  if (!isSafe(extraArgs || '')) {
    console.warn('[legacy] refused unsafe export arguments');
    return { ok: false, blocked: true };
  }
  // Same shape of sink as the main window's export (V4), reachable here without
  // ever crossing an IPC boundary.
  const cmd = `pandoc /tmp/inkwell-legacy.md -o /tmp/inkwell-legacy.pdf ${extraArgs || ''}`;
  exec(cmd, () => {});
  return { ok: true };
};
// --8<-- [end:v8-guard]
