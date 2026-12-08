# 1. Project setup

!!! abstract "What you'll build in this step"
    An empty Electron window that opens when you run `npm start`. By the end you
    will have the folder structure every later step fills in.

## Create the project

Make a folder and initialise it:

```bash
mkdir inkwell && cd inkwell
npm init -y
npm install --save-dev electron
```

`npm init -y` writes a `package.json`. Open it and set two things: the entry point
and a `start` script.

```json
{
  "name": "inkwell",
  "version": "1.0.0",
  "main": "src/main/main.js",
  "scripts": {
    "start": "electron ."
  }
}
```

- `main` tells Electron which file is the main process.
- `npm start` now runs `electron .`, which reads `main` and launches the app.

## The folder structure

Create three folders under `src/`, one per part of the trust boundary from the
[internals group](../02-processes-and-ipc.md):

```
src/
├── main/        # the privileged main process
├── preload/     # the bridge
└── renderer/    # the UI (web page)
```

## The main process

Create `src/main/main.js`. The main process has one job for now: open a window when
the app is ready.

```js
const { app, BrowserWindow } = require('electron');
const path = require('path');

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 720,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  return win;
}

app.whenReady().then(createMainWindow);
```

Reading it top to bottom:

1. We import `app` (the lifecycle) and `BrowserWindow` (a window) from Electron.
2. `createMainWindow` makes a 1100 by 720 window.
3. The `webPreferences` block is the secure baseline from
   [chapter 4](../04-security-settings.md): context isolation on, node integration
   off, sandbox on, and a preload script.
4. `win.loadFile(...)` loads our HTML into the window.
5. `app.whenReady().then(createMainWindow)` waits until Electron is ready, then opens
   the window.

!!! note "We are starting secure on purpose"
    The main window uses the safe flags from the start. Later, in
    [step 6](06-sharing-and-legacy.md), we add a second window that turns them off,
    and that insecure window is
    [V7 (insecure configuration)](../vulns/07-insecure-configuration.md).

## A placeholder bridge and page

Create an empty preload at `src/preload/preload.js` for now:

```js
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('inkwell', {});
```

And a minimal page at `src/renderer/index.html`:

```html
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Inkwell</title>
  </head>
  <body>
    <h1>Inkwell</h1>
  </body>
</html>
```

## Run it

```bash
npm start
```

A window opens with the word **Inkwell** in it, like this:

![An empty Inkwell window showing just the app name](../images/app-step1-empty.png)

It does nothing yet, but the main process, the preload, and the renderer are now
wired together. Everything from here is filling in these three files.

## The finished files

The completed files for this step. Switch tabs to see each one.

=== "src/main/main.js"

    ```js
    --8<-- "src/main/main.js"
    ```

=== "src/preload/preload.js"

    ```js
    --8<-- "src/preload/preload.js"
    ```

→ Next: [The window and UI](02-the-window-and-ui.md)
