const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("penumra", {
  toggleFullscreen: () => ipcRenderer.send("fullscreen"),
  quit: () => ipcRenderer.send("quit"),
});
