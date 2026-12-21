const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("vyse", {
  toggleFullscreen: () => ipcRenderer.send("fullscreen"),
  quit: () => ipcRenderer.send("quit"),
});
