// Preload for the legacy preview window.
//
// This window runs with contextIsolation:false (see legacy-window.js), so this
// preload shares one JavaScript world with the page it is attached to. Anything it
// puts on window, and any built-in it relies on, is writable by the page's scripts.

const { exec } = require('child_process');

// The note to preview is handed in as a launch argument. Because context isolation
// is off, we can drop it straight onto the shared window object.
const noteArg = process.argv.find((a) => a.startsWith('--note='));
window.__legacyNote = noteArg
  ? JSON.parse(decodeURIComponent(noteArg.slice('--note='.length)))
  : {};

// A privileged export helper, guarded by a blocklist of shell metacharacters.
const BLOCKED = [';', '&', '|', '`', '$', '>', '<', '\n'];

// VULN: V8 - prototype pollution: isSafe relies on Array.prototype.some, which the page can redefine.
function isSafe(args) {
  return !BLOCKED.some((ch) => args.includes(ch)); // VULN: V8
}

window.legacyExport = function (extraArgs) {
  if (!isSafe(extraArgs || '')) {
    console.warn('[legacy] refused unsafe export arguments');
    return { ok: false, blocked: true };
  }
  const cmd = `pandoc /tmp/inkwell-legacy.md -o /tmp/inkwell-legacy.pdf ${extraArgs || ''}`;
  exec(cmd, () => {});
  return { ok: true };
};
