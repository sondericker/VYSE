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

// The puzzle designer's files (dev copies only: run from the repository or from an unpacked build, never the installed
// game). Everything stays inside Documents/VYSE rooms: names are bare file names ending .vyse.json, never paths.
const DEV = !app.isPackaged || /-unpacked[\\/]/i.test(process.execPath);
if (DEV) {
  const fs = require("fs");
  const roomsDir = () => path.join(app.getPath("documents"), "VYSE rooms");
  const inside = (p) => { const full = path.resolve(roomsDir(), path.basename(String(p))); return full.endsWith(".vyse.json") ? full : null; };
  ipcMain.handle("rooms:folder", () => roomsDir());
  ipcMain.handle("rooms:list", () => {
    try {
      return fs.readdirSync(roomsDir()).filter((n) => n.endsWith(".vyse.json"))
        .map((n) => ({ name: n, path: path.join(roomsDir(), n), modified: fs.statSync(path.join(roomsDir(), n)).mtimeMs }));
    } catch { return []; }
  });
  ipcMain.handle("rooms:read", (_e, p) => { const f = inside(p); if (!f) throw new Error("not a room file"); return fs.readFileSync(f, "utf8"); });
  // `name` is the file name wanted; unless `replace`, a free name is found by adding -2, -3 ...
  ipcMain.handle("rooms:write", (_e, name, text, replace) => {
    const stem = String(name).replace(/\.vyse\.json$/i, "").replace(/[^\w.-]+/g, "-").replace(/^[.-]+|[.-]+$/g, "").slice(0, 80) || "room";
    fs.mkdirSync(roomsDir(), { recursive: true });
    let file = path.join(roomsDir(), stem + ".vyse.json");
    for (let n = 2; !replace && fs.existsSync(file); n++) file = path.join(roomsDir(), `${stem}-${n}.vyse.json`);
    fs.writeFileSync(file, String(text), "utf8");
    return file;
  });
}
app.whenReady().then(create);
app.on("window-all-closed", () => app.quit());
