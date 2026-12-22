// The desktop shell for Windows and macOS: one window showing the built game.
const { app, BrowserWindow, ipcMain, Menu } = require("electron");
const path = require("path");

// Saved progress stays in the folder the game used when it was called Penumra, whatever the product is named.
// Tests set VYSE_PROFILE to a folder of their own, so they never touch it.
app.setPath("userData", process.env.VYSE_PROFILE || path.join(app.getPath("appData"), "penumra"));
// A game, not a web page: its sound may start at once, without waiting for a key, a click or a touch.
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");

let win;
function create() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 960, minHeight: 600,
    backgroundColor: "#05060c", show: false, title: "VYSE",
    autoHideMenuBar: true,
    icon: path.join(__dirname, "..", "build", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, backgroundThrottling: false },
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  win.once("ready-to-show", () => win.show());
  win.webContents.on("before-input-event", (e, input) => {
    if (input.type === "keyDown" && input.key === "F11") { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
}
ipcMain.on("fullscreen", () => win && win.setFullScreen(!win.isFullScreen()));
ipcMain.on("quit", () => app.quit());
app.whenReady().then(create);
app.on("window-all-closed", () => app.quit());
