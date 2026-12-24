// The desktop shell for Windows and macOS: one window showing the built game.
const { app, BrowserWindow, ipcMain, Menu, dialog } = require("electron");
const path = require("path");

// Saved progress stays in the folder the game used when it was called Penumra, whatever the product is named.
// Tests set VYSE_PROFILE to a folder of their own, so they never touch it.
app.setPath("userData", process.env.VYSE_PROFILE || path.join(app.getPath("appData"), "penumra"));
// A game, not a web page: its sound may start at once, without waiting for a key, a click or a touch.
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");

let win;
// Full screen (and the window's size) is remembered between runs, in window.json beside the saved progress.
const fs0 = require("fs");
const winFile = () => path.join(app.getPath("userData"), "window.json");
const readWin = () => { try { return JSON.parse(fs0.readFileSync(winFile(), "utf8")) || {}; } catch { return {}; } };
function storeWin() {
  if (!win || win.isDestroyed()) return;
  const was = readWin();
  // the size kept is the plain window's, never the full-screen or maximized one
  const plain = !win.isFullScreen() && !win.isMaximized() && !win.isMinimized();
  const st = { full: win.isFullScreen(), max: win.isMaximized(), w: plain ? win.getBounds().width : was.w, h: plain ? win.getBounds().height : was.h };
  try { fs0.writeFileSync(winFile(), JSON.stringify(st)); } catch {}
}
function create() {
  const st = readWin();
  win = new BrowserWindow({
    width: st.w || 1440, height: st.h || 900, minWidth: 960, minHeight: 600, fullscreen: !!st.full,
    backgroundColor: "#05060c", show: false, title: "VYSE",
    autoHideMenuBar: true,
    icon: path.join(__dirname, "..", "build", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, backgroundThrottling: false },
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  win.once("ready-to-show", () => { if (st.max && !st.full) win.maximize(); win.show(); });
  for (const ev of ["enter-full-screen", "leave-full-screen", "maximize", "unmaximize", "resized"]) win.on(ev, storeWin);
  win.on("close", storeWin);
  win.webContents.on("before-input-event", (e, input) => {
    if (input.type === "keyDown" && input.key === "F11") { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
}
ipcMain.on("fullscreen", () => win && win.setFullScreen(!win.isFullScreen()));
ipcMain.on("quit", () => app.quit());

// The puzzle designer's files (dev copies only; while ALL_DEV is true that is every copy, the installed game too
// game). They end .vyse (.vyse.json, the older name, still opens). Files are kept in Documents/VYSE rooms, by bare
// name; a room file opened from Windows (double-clicked, or VYSE launched with it) may also be read and saved where it lies.
// every copy counts as a dev build for now: keep in step with ALL_DEV in src/devmode.ts
const ALL_DEV = true;
const DEV = ALL_DEV || !app.isPackaged || /-unpacked[\\/]/i.test(process.execPath);
const ROOM_FILE = /\.vyse(\.json)?$/i;
const opened = new Set();   // room files Windows gave the app, which it may save back to
const roomArg = (argv) => { const fs = require("fs"); const a = argv.slice(1).find((x) => ROOM_FILE.test(x) && fs.existsSync(x)); return a ? path.resolve(a) : null; };
let pending = DEV ? roomArg(process.argv) : null;
if (pending) opened.add(pending);
// one VYSE at a time: a room file opened while it runs goes to the window already open
if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", (_e, argv) => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
  const p = DEV ? roomArg(argv) : null;
  if (p) { opened.add(p); try { win.webContents.send("rooms:open", { path: p, text: require("fs").readFileSync(p, "utf8") }); } catch {} }
});
if (DEV) {
  const fs = require("fs");
  const roomsDir = () => path.join(app.getPath("documents"), "VYSE rooms");
  const inside = (p) => {
    const given = path.resolve(String(p));
    if (opened.has(given)) return given;
    const full = path.resolve(roomsDir(), path.basename(String(p)));
    return ROOM_FILE.test(full) ? full : null;
  };
  // the room file VYSE was launched with, once
  ipcMain.handle("rooms:opened", () => {
    const p = pending; pending = null;
    if (!p) return null;
    try { return { path: p, text: fs.readFileSync(p, "utf8") }; } catch { return null; }
  });
  ipcMain.handle("rooms:folder", () => roomsDir());
  ipcMain.handle("rooms:list", () => {
    try {
      return fs.readdirSync(roomsDir()).filter((n) => ROOM_FILE.test(n))
        .map((n) => ({ name: n, path: path.join(roomsDir(), n), modified: fs.statSync(path.join(roomsDir(), n)).mtimeMs }));
    } catch { return []; }
  });
  ipcMain.handle("rooms:read", (_e, p) => { const f = inside(p); if (!f) throw new Error("not a room file"); return fs.readFileSync(f, "utf8"); });
  // `name` is the file name wanted; unless `replace`, a free name is found by adding -2, -3 ... A room file Windows
  // opened is saved where it lies.
  ipcMain.handle("rooms:write", (_e, name, text, replace) => {
    const own = path.resolve(String(name));
    if (replace && opened.has(own)) { fs.writeFileSync(own, String(text), "utf8"); return own; }
    const stem = path.basename(String(name)).replace(ROOM_FILE, "").replace(/[^\w.-]+/g, "-").replace(/^[.-]+|[.-]+$/g, "").slice(0, 80) || "room";
    fs.mkdirSync(roomsDir(), { recursive: true });
    // saving again a file of the older name keeps that name
    const ext = /\.vyse\.json$/i.test(String(name)) ? ".vyse.json" : ".vyse";
    let file = path.join(roomsDir(), stem + ext);
    for (let n = 2; !replace && fs.existsSync(file); n++) file = path.join(roomsDir(), `${stem}-${n}${ext}`);
    fs.writeFileSync(file, String(text), "utf8");
    return file;
  });
  // Save as: Windows' own dialog, opening in the folder last saved to (remembered between runs). The file chosen joins
  // the opened set, so later Saves go back to it. Answers null when the dialog is cancelled.
  const lastDirFile = () => path.join(app.getPath("userData"), "rooms-save-dir.txt");
  const lastDir = () => { try { const d = fs.readFileSync(lastDirFile(), "utf8").trim(); if (d && fs.existsSync(d)) return d; } catch {} return roomsDir(); };
  // Open any room file, through Windows' own dialog; it joins the opened set, so Save can write it back where it lies
  ipcMain.handle("rooms:openAny", async () => {
    const r = await dialog.showOpenDialog(win, { title: "Open a room", defaultPath: lastDir(), filters: [{ name: "VYSE room", extensions: ["vyse", "json"] }], properties: ["openFile"] });
    const p = !r.canceled && r.filePaths[0];
    if (!p) return null;
    opened.add(path.resolve(p));
    return { path: path.resolve(p), text: fs.readFileSync(p, "utf8") };
  });
  ipcMain.handle("rooms:saveAs", async (_e, name, text) => {
    const stem = path.basename(String(name)).replace(ROOM_FILE, "").replace(/[<>:"/\\|?*\x00-\x1f]+/g, "-").trim().slice(0, 80) || "room";
    const dir = lastDir();
    fs.mkdirSync(dir, { recursive: true });
    const r = await dialog.showSaveDialog(win, {
      title: "Save the room as",
      defaultPath: path.join(dir, stem + ".vyse"),
      filters: [{ name: "VYSE room", extensions: ["vyse"] }],
      properties: ["showOverwriteConfirmation", "createDirectory"],
    });
    if (r.canceled || !r.filePath) return null;
    const file = ROOM_FILE.test(r.filePath) ? r.filePath : r.filePath + ".vyse";
    fs.writeFileSync(file, String(text), "utf8");
    opened.add(path.resolve(file));
    try { fs.writeFileSync(lastDirFile(), path.dirname(file), "utf8"); } catch {}
    return file;
  });
}
app.whenReady().then(create);
app.on("window-all-closed", () => app.quit());
