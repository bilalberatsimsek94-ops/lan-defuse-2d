var bridge = null;
try {
  bridge = require("bridge");
} catch(e) {
  console.log("bridge module not available in this environment");
}

function notify(obj) {
  try {
    if (bridge && bridge.channel && bridge.channel.send) {
      bridge.channel.send(JSON.stringify(obj));
    }
  } catch(e) {
    console.log("bridge send failed:", e);
  }
}

process.env.PORT = process.env.PORT || "3000";
process.env.SERVER_NAME = "LAN Defuse 2D";
process.env.SERVER_PUBLIC = "false";

notify({ type: "server-status", status: "starting" });

var serverModule;
try {
  serverModule = require("./server.js");
} catch(e) {
  console.log("ERROR loading server.js:", e && e.message ? e.stack || e.message : e);
  notify({ type: "server-status", status: "error", error: String(e && e.message || e) });
  setTimeout(function(){ process.exit(1); }, 1000);
}

if (serverModule) {
  notify({ type: "server-status", status: "ready", port: 3000 });
}
