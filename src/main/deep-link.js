// The inkwell:// share link.
//
// Like obsidian:// or zotero://, a note can be shared by link. Clicking
//   inkwell://open?src=<url>
// opens the app and imports the note hosted at <url>. This single feature
// stretches attacker-controlled data across three process boundaries, which is
// exactly the shape of a "message progression" vulnerability: external link ->
// main process (fetch) -> renderer (render) -> back to main (export sink).

const http = require('http');
const https = require('https');
const { BrowserWindow } = require('electron');

function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https') ? https : http;
    lib
      .get(url, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => resolve(data));
      })
      .on('error', reject);
  });
}

// VULN: V6 - Custom-protocol / deep-link message-progression (MPV).
// The host of `src` is never validated, so the app can be told to fetch content
// from any server the attacker controls (a server-side request forgery step),
// and then hands that attacker content straight to the renderer, which renders
// it as HTML (V1) and from there can reach the export sink (V4). Each hop reuses
// a legitimate feature. The fix is to break the progression early: restrict
// `src` to an allow-list of trusted hosts, or drop the remote fetch and only
// import from a local file the user explicitly picked.
// --8<-- [start:v6-handler]
async function handleDeepLink(uri) {
  const win = BrowserWindow.getAllWindows()[0];
  if (!win || !uri || !uri.startsWith('inkwell://')) return;
  const src = new URL(uri).searchParams.get('src');
  if (!src) return;
  const content = await fetchUrl(src); // fetches whatever url the link points at
  win.webContents.send('import-note', content); // hands the fetched markdown to the renderer
}
// --8<-- [end:v6-handler]

// Pull an inkwell:// link out of a set of process arguments (used both for the
// initial launch and for the second-instance / open-url events).
function linkFromArgs(argv) {
  return argv.find((a) => a.startsWith('inkwell://'));
}

function handleLaunchArgs(argv) {
  const uri = linkFromArgs(argv);
  if (uri) setTimeout(() => handleDeepLink(uri), 800);
}

function registerDeepLink(app) {
  app.setAsDefaultProtocolClient('inkwell');

  // link arrives while the app is already open (Linux / Windows)
  app.on('second-instance', (_event, argv) => {
    const uri = linkFromArgs(argv);
    if (uri) handleDeepLink(uri);
  });

  // link arrives on macOS
  app.on('open-url', (_event, uri) => handleDeepLink(uri));
}

module.exports = { registerDeepLink, handleLaunchArgs, handleDeepLink };
