const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("vyse", {
  toggleFullscreen: () => ipcRenderer.send("fullscreen"),
  quit: () => ipcRenderer.send("quit"),
  // the puzzle designer's folder of room files (Documents/VYSE rooms); answered only by dev copies of the app
  rooms: {
    folder: () => ipcRenderer.invoke("rooms:folder"),
    list: () => ipcRenderer.invoke("rooms:list"),
    read: (file) => ipcRenderer.invoke("rooms:read", file),
    write: (name, text, replace) => ipcRenderer.invoke("rooms:write", name, text, replace),
    // Save as, through Windows' own dialog: answers the path written, or null if cancelled
    saveAs: (name, text) => ipcRenderer.invoke("rooms:saveAs", name, text),
    // open any room file through Windows' own dialog: answers { path, text }, or null if cancelled
    openAny: () => ipcRenderer.invoke("rooms:openAny"),
    // a room file Windows opened VYSE with, and those it hands over while VYSE runs
    opened: () => ipcRenderer.invoke("rooms:opened"),
    onOpen: (fn) => ipcRenderer.on("rooms:open", (_e, f) => fn(f)),
  },
});
