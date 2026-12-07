// The inkwell:// share link.
//
// Clicking inkwell://open?src=<url> opens the app and imports the note hosted at
// <url>. Attacker data crosses three process boundaries: a "message progression".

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

async function handleDeepLink(uri) {
  const win = BrowserWindow.getAllWindows()[0];
  if (!win || !uri || !uri.startsWith('inkwell://')) return;
  const src = new URL(uri).searchParams.get('src');
  if (!src) return;
  // VULN: V6 - src host is never validated; fetched content is handed to the renderer.
  const content = await fetchUrl(src);
  win.webContents.send('import-note', content);
}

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
