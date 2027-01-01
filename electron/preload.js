const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronScan", {
  startScan: function() { return ipcRenderer.invoke("scan-start"); },
  getResults: function() { return ipcRenderer.invoke("scan-results"); },
  stopScan: function() { return ipcRenderer.invoke("scan-stop"); }
});
