const { app, BrowserWindow, screen, ipcMain } = require("electron");
const path = require("path");
const { fork } = require("child_process");
const dgram = require("dgram");

let mainWindow;
let serverProcess;
let isQuitting = false;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
} else {

app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

let scanSocket = null;
let scanResults = [];

function startUdpScan() {
  scanResults = [];
  try {
    if (scanSocket) { try { scanSocket.close(); } catch(e) {} }
    scanSocket = dgram.createSocket({ type: "udp4", reuseAddr: true });
    scanSocket.bind(41234, () => {
      scanSocket.setBroadcast(true);
      scanSocket.on("message", (msg, rinfo) => {
        try {
          const data = JSON.parse(msg.toString());
          const key = (data.ip || "") + ":" + (data.port || 0);
          data.senderIp = rinfo.address;
          const exists = scanResults.find(s => ((s.ip || "") + ":" + (s.port || 0)) === key);
          if (!exists) scanResults.push(data);
        } catch(e) {}
      });
    });
  } catch(e) { console.log("UDP scan error: " + e.message); }
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(JSON.parse(JSON.stringify(scanResults)));
    }, 3000);
  });
}

ipcMain.handle("scan-start", () => startUdpScan());
ipcMain.handle("scan-results", () => Promise.resolve(JSON.parse(JSON.stringify(scanResults))));
ipcMain.handle("scan-stop", () => {
  if (scanSocket) { try { scanSocket.close(); } catch(e) {} scanSocket = null; }
  scanResults = [];
  return Promise.resolve();
});

function cleanup() {
  if (isQuitting) return;
  isQuitting = true;
  if (scanSocket) { try { scanSocket.close(); } catch(e) {} scanSocket = null; }
  if (serverProcess) {
    try { serverProcess.kill("SIGTERM"); } catch(e) {}
    serverProcess = null;
  }
}

app.on("ready", () => {
  mainWindow = new BrowserWindow({
    width: Math.round(1280),
    height: Math.round(720),
    minWidth: 800,
    minHeight: 600,
    resizable: true,
    fullscreenable: true,
    autoHideMenuBar: true,
    title: "LAN Defuse 2D",
    backgroundColor: "#020617",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js")
    }
  });

  mainWindow.setMenu(null);

  const serverPath = path.join(__dirname, "..", "server.js");
  serverProcess = fork(serverPath, [], { stdio: "pipe", silent: true });

  serverProcess.stdout.on("data", (d) => {
    const msg = d.toString().trim();
    if (msg) console.log("[SERVER] " + msg);
    if (msg.startsWith("LAN IP:") && mainWindow && !mainWindow.isDestroyed()) {
      const ip = msg.replace("LAN IP: http://", "");
      if (ip) mainWindow.setTitle("LAN Defuse 2D - " + ip.replace(":" + (process.env.PORT || 3000), ""));
    }
  });
  serverProcess.stderr.on("data", (d) => {
    const msg = d.toString().trim();
    if (msg) console.log("[SERVER] " + msg);
  });

  setTimeout(() => {
    const port = process.env.PORT || 3000;
    mainWindow.loadURL("http://127.0.0.1:" + port);
  }, 600);

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
});

app.on("window-all-closed", () => {
  cleanup();
  app.quit();
});

app.on("before-quit", () => {
  cleanup();
});

} // end gotLock
