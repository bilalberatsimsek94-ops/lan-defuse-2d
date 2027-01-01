(function () {
  "use strict";

  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");
  var statusEl = document.getElementById("status");
  var nameInput = document.getElementById("nameInput");
  var chatInput = document.getElementById("chatInput");
  var chatLogEl = document.getElementById("chatLog");
  var killFeedEl = document.getElementById("killFeed");
  var buyPanel = document.getElementById("buyPanel");
  var buyPanelClosed = false;
  var lastBuyPanelRound = -1;
  var roundOverlay = document.getElementById("roundOverlay");
  var passwordPanel = document.getElementById("passwordPanel");
  var passwordInput = document.getElementById("passwordInput");
  var votePanel = document.getElementById("votePanel");
  var pingEl = document.getElementById("ping");
  var mobilePingEl = document.getElementById("mobilePing");

  var input = {
    up: false, down: false, left: false, right: false,
    walk: false, shoot: false, use: false, reload: false,
    grenade: false, grenadeType: "he",
    mx: 480, my: 320, moveMode: "modern"
  };

  var socket = null;
  var myId = null;
  var state = null;
  var prevState = null;
  var renderPlayers = [];
  var spectateIndex = 0;
  var shake = 0;
  var particles = [];
  var keysDown = {};
  var audioCtx = null;
  var needPassword = false;
  var maps = [];
  var lastPing = 0;
  var maxParticles = 40;
  var gameMode = "defuse";
  var showScoreboard = false;
  var damageIndicator = { amount: 0, time: 0 };
  var crosshairSize = 4;
  var crosshairGap = 4;
  var crosshairColor = "rgba(255,255,255,0.85)";
  var showMinimap = true;
  var minimapSize = 140;
  var mainMenuEl = null;
  var gamepadConnected = false;
  var gamepadIndex = -1;
  var _gpState = { walk: false, shoot: false, use: false, reload: false, up: false, down: false, left: false, right: false };
  var settingsOpen = false;
  var submenuOpen = false;
  var pauseMenuOpen = false;
  var roundSummary = null;
  var isHost = false;
  var isServerAdmin = false;
  var serverIps = [];
  var _isNativeDevice = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  var localServerMode = localStorage.getItem("ld2d_local_server") === "1";
  var customServerHost = _isNativeDevice && localServerMode ? "127.0.0.1:3000" : (localStorage.getItem("ld2d_server_host") || "");
  var serverPort = 3000;
  var publicIp = "";
  var hitMarker = { active: false, time: 0 };
  var damageNumbers = [];
  var freeCam = { active: false, x: 480, y: 320, speed: 200 };
  var SERVER_PASS_LOCAL = "";
  var serverId = "";
  var serverName = "LAN Defuse 2D";
  var inputInterval = null;
  var pingInterval = null;
  var roundOverlayShown = false;
  var voteStartTime = 0;
  var VISION_RANGE = 450;
  var VISION_CLOSE_RANGE = 100;
  var VISION_NUM_FOV_RAYS = 24;
  var VISION_NUM_SURROUND_RAYS = 36;
  var VISION_RAY_STEP = 10;
  var _visionCacheWalls = null;
  var _visionCacheKey = "";
  var _visionActive = false;
  var _drawVisionPolys = [];

  connect();
  initAudio();
  bindUI();
  applyLanguage();
  requestAnimationFrame(draw);

  function connect() {
    if (socket && socket.readyState < 2) socket.close();
    var protocol = location.protocol === "https:" ? "wss:" : "ws:";
    var host = customServerHost || location.host;
    socket = new WebSocket(protocol + "//" + host);
    socket.onopen = function () {
      statusEl.textContent = t("connected");
      var localBtn = document.getElementById("menuLocalServer");
      if (localBtn) { localBtn.textContent = "YEREL SUNUCU"; }
      if (SERVER_PASS_LOCAL) send({ type: "auth", password: SERVER_PASS_LOCAL });
      if (inputInterval) clearInterval(inputInterval);
      if (pingInterval) clearInterval(pingInterval);
      inputInterval = setInterval(function () {
        var merged = {};
        for (var k in input) merged[k] = input[k];
        for (var k in _gpState) if (k.charAt(0) !== "_" && _gpState[k]) merged[k] = true;
        send({ type: "input", input: merged });
      }, 1000 / 15);
      pingInterval = setInterval(sendPing, 2000);
    };
    socket.onerror = function () {
      var localBtn = document.getElementById("menuLocalServer");
      if (localBtn && customServerHost === "127.0.0.1:3000") {
        localBtn.textContent = "SUNUCU YOK / BASLATILAMADI";
      }
    };
    socket.onclose = function () {
      statusEl.textContent = t("disconnected");
      var localBtn = document.getElementById("menuLocalServer");
      if (localBtn && customServerHost === "127.0.0.1:3000") {
        localBtn.textContent = "YEREL SUNUCUYU YENIDEN DENE";
      }
      setTimeout(connect, 1500);
    };
    socket.onmessage = function (event) {
      var packet;
      try { packet = JSON.parse(event.data); } catch (e) { return; }
      if (packet.type === "hello") {
        myId = packet.id;
        needPassword = packet.needPassword;
        maps = packet.maps || [];
        if (maps.length) buildVoteGrid();
        isHost = myId === packet.hostId;
        isServerAdmin = !!packet.isServerAdmin;
        serverIps = packet.serverIps || [];
        serverPort = packet.port || 3000;
        publicIp = packet.publicIp || "";
        serverId = packet.serverId || "";
        if (packet.serverName) serverName = packet.serverName;
        if (packet.botCount != null) document.getElementById("botCount").value = String(packet.botCount);
        if (packet.botDifficulty != null) document.getElementById("botDiff").value = String(packet.botDifficulty);
        if (packet.gameMode) gameMode = packet.gameMode;
        if (packet.adminSettings) applyAdminSettingsUI(packet.adminSettings);
        if (needPassword) passwordPanel.classList.remove("hidden");
        showMainMenu();
        updateServerIpDisplay();
        updateServerIdDisplay();
      }
      if (packet.type === "authResult") {
        if (packet.ok) { passwordPanel.classList.add("hidden"); passwordInput.value = ""; }
        else { passwordInput.value = ""; passwordInput.placeholder = t("passwordWrong"); passwordInput.style.borderColor = "#ef4444"; }
      }
      if (packet.type === "pong") {
        lastPing = Math.round(Date.now() - packet.t);
        if (pingEl) pingEl.textContent = lastPing + " ms";
        if (mobilePingEl) mobilePingEl.textContent = lastPing + " ms";
      }
      if (packet.type === "state") {
        prevState = state;
        state = packet;
        gameMode = packet.gameMode || gameMode;
        isHost = myId === packet.hostId;
        syncRenderPlayers();
        detectEvents(packet);
        updateMenuState();
      }
      if (packet.type === "chat" && packet.entry) appendChat(packet.entry);
      if (packet.type === "modeChanged") {
        if (packet.mode) gameMode = packet.mode;
        document.getElementById("gameModeSelect").value = gameMode;
        showMainMenu();
      }
      if (packet.type === "roundSummary") {
        roundSummary = packet.summary;
        showRoundSummary();
      }
      if (packet.type === "settingsUpdated") {
        applyAdminSettingsUI(packet.settings);
      }
      if (packet.type === "serverNameChanged") {
        serverName = packet.name || serverName;
        updateServerIdDisplay();
      }
      if (packet.type === "hit") {
        hitMarker.active = true;
        hitMarker.time = Date.now() / 1000;
        damageNumbers.push({ x: (window._mouseCX || 0) + (Math.random() - 0.5) * 30, y: (window._mouseCY || 0) + (Math.random() - 0.5) * 30, damage: packet.damage, life: 1.2, time: Date.now() / 1000 });
        if (damageNumbers.length > 8) damageNumbers.shift();
      }
    };
  }

  function send(packet) {
    if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(packet));
  }

  function sendPing() {
    send({ type: "ping", t: Date.now() });
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function updateServerIpDisplay() {
    var el = document.getElementById("serverIpDisplay");
    if (!el) return;
    var connRow = document.getElementById("connectionInfoRow");
    var connUrl = document.getElementById("connectionUrl");
    var idRow = document.getElementById("serverIdRow");
    var idText = document.getElementById("serverIdText");
    if (isHost && serverIps.length) {
      var ipList = serverIps.map(function (ip) { return ip + ":" + serverPort; }).join(" / ");
      var text = t("serverIp") + " " + ipList;
      el.innerHTML = text;
      el.className = "menu-ip host";
      if (connRow && connUrl) {
        connUrl.textContent = serverIps[0] + ":" + serverPort;
        connRow.classList.remove("hidden");
      }
      if (idRow && idText && serverId) {
        idText.textContent = serverId;
        idRow.classList.remove("hidden");
      }
    } else {
      el.textContent = t("connected");
      el.className = "menu-ip";
      if (connRow) connRow.classList.add("hidden");
      if (idRow) idRow.classList.add("hidden");
    }
  }

  function updateServerIdDisplay() {
    var el = document.getElementById("serverIdDisplay");
    if (!el) return;
    if (serverId) {
      el.textContent = "Sunucu ID: " + serverId;
      el.classList.remove("hidden");
    } else {
      el.classList.add("hidden");
    }
    var nameEl = document.getElementById("serverNameDisplay");
    if (nameEl) {
      nameEl.textContent = serverName;
    }
  }

  function fetchServerList() {
    var content = document.getElementById("serverListContent");
    if (!content) return;
    content.innerHTML = '<div style="text-align:center;color:#64748b;padding:20px;">Yukleniyor...</div>';
    fetch("/api/servers")
      .then(function (res) { return res.json(); })
      .then(function (servers) {
        renderServerList(servers);
      })
      .catch(function () {
        content.innerHTML = '<div style="text-align:center;color:#ef4444;padding:20px;">Sunucu listesi alinamadi</div>';
      });
  }

  function renderServerList(servers) {
    var content = document.getElementById("serverListContent");
    if (!content) return;
    if (!servers || !servers.length) {
      content.innerHTML = '<div style="text-align:center;color:#64748b;padding:20px;">Herkese acik sunucu bulunamadi</div>';
      return;
    }
    var html = "";
    for (var i = 0; i < servers.length; i++) {
      var s = servers[i];
      var lockIcon = s.hasPassword ? '<i class="fa-solid fa-lock" style="color:#f59e0b;margin-left:4px;"></i>' : "";
      var color = s.hasPassword ? "#f59e0b" : "#34d399";
      html += '<div class="sl-row" data-host="' + (s.host || "") + '" style="display:flex;align-items:center;justify-content:space-between;background:#0f172a;border:1px solid #1e293b;border-radius:10px;padding:10px 14px;margin-bottom:6px;cursor:pointer;" onmouseover="this.style.borderColor=\'#f59e0b\'" onmouseout="this.style.borderColor=\'#1e293b\'">';
      html += '<div style="flex:1;"><div style="font-weight:700;color:white;font-size:13px;">' + escapeHtml(s.name || "Sunucu") + lockIcon + '</div>';
      html += '<div style="font-size:11px;color:#64748b;">' + escapeHtml(s.host || "Bilinmiyor") + ' &middot; ID: ' + escapeHtml(s.id || "") + '</div></div>';
      html += '<div style="text-align:right;"><span style="color:' + color + ';font-weight:700;font-size:14px;">' + s.playerCount + '/' + s.maxPlayers + '</span>';
      html += '<div style="font-size:10px;color:#64748b;">' + (s.hasPassword ? "Sifreli" : "Acik") + '</div></div></div>';
    }
    content.innerHTML = html;
    var rows = content.querySelectorAll(".sl-row");
    for (var j = 0; j < rows.length; j++) {
      rows[j].onclick = (function (row) {
        return function () {
          var host = row.getAttribute("data-host");
          if (host) window.location.href = "http://" + host;
        };
      })(rows[j]);
    }
  }

  function showMainMenu() {
    settingsOpen = false;
    submenuOpen = false;
    hideAllMenus();
    var mm = document.getElementById("mainMenu");
    if (mm) mm.classList.remove("hidden");
    var showMap = document.getElementById("mainMenuMapRow");
    if (showMap) {
      showMap.style.display = isHost ? "" : "none";
      var sel = document.getElementById("mainMenuMapSelect");
      if (sel && sel.options.length === 0 && maps.length) {
        for (var i = 0; i < maps.length; i++) {
          var opt = document.createElement("option");
          opt.value = i;
          opt.textContent = maps[i].name;
          sel.appendChild(opt);
        }
      }
    }
    applyLanguage();
  }

  function hideAllMenus() {
    var menus = ["mainMenu", "joinPanel", "controlsMenu", "lobbyPanel", "createServerPanel", "serverListPanel", "exitConfirmPanel"];
    if (!pauseMenuOpen) menus.push("ingamePauseOverlay");
    for (var i = 0; i < menus.length; i++) {
      var el = document.getElementById(menus[i]);
      if (el) el.classList.add("hidden");
    }
    if (!settingsOpen) {
      var sm = document.getElementById("settingsMenu");
      if (sm) sm.classList.add("hidden");
    }
  }

  function updateMenuState() {
    if (!state) return;
    if (settingsOpen || submenuOpen || pauseMenuOpen || uiEditorActive) return;
    var round = state.round;
    var phase = round.phase || "menu";
    if (phase === "menu") {
      showMainMenu();
      updateServerIpDisplay();
      return;
    }
    if (phase === "lobby" || phase === "vote") {
      hideAllMenus();
      var lobby = document.getElementById("lobbyPanel");
      if (lobby) lobby.classList.remove("hidden");
      updateLobbyUI();
      return;
    }
    hideAllMenus();
  }

  function updateLobbyUI() {
    if (!state) return;
    var info = document.getElementById("lobbyInfo");
    var list = document.getElementById("lobbyPlayers");
    if (info) {
      var infoText = state.round.phase === "vote" ? t("lobbyVoting") : t("lobbyWaiting");
      info.textContent = infoText;
    }
    var lobbyId = document.getElementById("lobbyServerId");
    if (lobbyId) {
      if (serverId) {
        lobbyId.textContent = "ID: " + serverId + " (kopyalamak icin tikla)";
        lobbyId.classList.remove("hidden");
        lobbyId.onclick = function () {
          if (navigator.clipboard) navigator.clipboard.writeText(serverId).catch(function(){});
          lobbyId.textContent = "ID kopyalandi!";
          setTimeout(function () { lobbyId.textContent = "ID: " + serverId + " (kopyalamak icin tikla)"; }, 1500);
        };
      } else {
        lobbyId.classList.add("hidden");
      }
    }
    if (list && state.players) {
      var html = "";
      for (var i = 0; i < state.players.length; i++) {
        var p = state.players[i];
        var icon = p.bot ? '<i class="fa-solid fa-robot" style="color:#f59e0b;"></i>' : '<i class="fa-solid fa-user" style="color:#94a3b8;"></i>';
        var teamName = p.team === "T" ? "T" : "CT";
        var hostTag = (p.id === state.hostId) ? ' <span style="color:#f59e0b;font-size:10px;">(HOST)</span>' : "";
        html += "<div class='lp-row'>" + icon + " <span class='lp-team-" + p.team.toLowerCase() + "'>[" + teamName + "]</span> " + escapeHtml(p.name) + hostTag + "</div>";
      }
      list.innerHTML = html;
    }
    var startBtn = document.getElementById("lobbyStartBtn");
    if (startBtn) startBtn.style.display = isHost ? "" : "none";
    var mapSelect = document.getElementById("mapSelect");
    if (mapSelect) {
      mapSelect.style.display = isHost ? "" : "none";
      if (mapSelect.options.length === 0 && maps.length) {
        for (var i = 0; i < maps.length; i++) {
          var opt = document.createElement("option");
          opt.value = i;
          opt.textContent = maps[i].name;
          mapSelect.appendChild(opt);
        }
      }
    }
    var balanceBtn = document.getElementById("lobbyBalanceBtn");
    if (balanceBtn) balanceBtn.style.display = isHost ? "" : "none";
  }

  function applyAdminSettingsUI(s) {
    if (!s) return;
    var el = document.getElementById("setRoundTime"); if (el) el.value = s.roundTime || 115;
    el = document.getElementById("setMaxMoney"); if (el) el.value = s.maxMoney || 16000;
    el = document.getElementById("setStartMoney"); if (el) el.value = s.startMoney || 800;
    el = document.getElementById("setMaxRounds"); if (el) el.value = s.maxRounds || 13;
    el = document.getElementById("setFriendlyFire"); if (el) el.checked = !!s.friendlyFire;
    el = document.getElementById("adminSettingsSection");
    if (el) el.style.display = isServerAdmin ? "" : "none";
  }

  function bindUI() {
    document.getElementById("menuCreateGame").onclick = function () {
      hideAllMenus();
      submenuOpen = true;
      var panel = document.getElementById("createServerPanel");
      if (panel) panel.classList.remove("hidden");
      var nameField = document.getElementById("createServerNameInput");
      if (nameField) nameField.value = "PATAES";
    };

    document.getElementById("menuJoinGame").onclick = function () {
      hideAllMenus();
      submenuOpen = true;
      var join = document.getElementById("joinPanel");
      if (join) join.classList.remove("hidden");
    };

    document.getElementById("menuSettings").onclick = function () {
      hideAllMenus();
      settingsOpen = true;
      var settings = document.getElementById("settingsMenu");
      if (settings) settings.classList.remove("hidden");
      applyCrosshairUI();
    };

    document.getElementById("menuControls").onclick = function () {
      hideAllMenus();
      submenuOpen = true;
      var controls = document.getElementById("controlsMenu");
      if (controls) controls.classList.remove("hidden");
    };

    document.getElementById("joinConnectBtn").onclick = function () {
      var ip = document.getElementById("joinIpInput").value.trim();
      var port = document.getElementById("joinPortInput").value.trim() || "3000";
      if (!ip) return;
      var isId = /^\d{10}$/.test(ip);
      if (isId) {
        var btn = document.getElementById("joinConnectBtn");
        btn.textContent = "Aranıyor...";
        btn.disabled = true;
        fetch("/api/servers")
          .then(function (res) { return res.json(); })
          .then(function (servers) {
            var found = null;
            for (var i = 0; i < servers.length; i++) {
              if (servers[i].id === ip) { found = servers[i]; break; }
            }
            if (found && found.host) {
              window.location.href = "http://" + found.host;
            } else {
              btn.textContent = t("btnConnect");
              btn.disabled = false;
              alert("Sunucu bulunamadı: " + ip);
            }
          })
          .catch(function () {
            btn.textContent = t("btnConnect");
            btn.disabled = false;
            alert("Sunucu listesi alınamadı");
          });
      } else {
        window.location.href = "http://" + ip + ":" + port;
      }
    };

    document.getElementById("joinBackBtn").onclick = showMainMenu;
    document.getElementById("settingsBackBtn").onclick = showMainMenu;
    document.getElementById("controlsBackBtn").onclick = showMainMenu;

    document.getElementById("menuExitGame").onclick = function () {
      hideAllMenus();
      var panel = document.getElementById("exitConfirmPanel");
      if (panel) panel.classList.remove("hidden");
    };
    document.getElementById("exitConfirmYesBtn").onclick = function () {
      if (socket) socket.close();
      window.close();
      document.body.innerHTML = '<div style="display:flex;justify-content:center;align-items:center;height:100vh;color:#fbbf24;font-size:24px;font-weight:700;">Oyun kapatildi</div>';
    };
    document.getElementById("exitConfirmNoBtn").onclick = function () {
      var panel = document.getElementById("exitConfirmPanel");
      if (panel) panel.classList.add("hidden");
      showMainMenu();
    };

    document.getElementById("createServerSubmitBtn").onclick = function () {
      var name = document.getElementById("createServerNameInput").value.trim() || "PATAES";
      var password = document.getElementById("createServerPasswordInput").value.trim();
      var isPublic = document.getElementById("createServerPublicCheck").checked;
      send({ type: "setName", name: name });
      send({ type: "setPublic", isPublic: isPublic });
      if (password) {
        SERVER_PASS_LOCAL = password;
      }
      send({ type: "enterLobby" });
      submenuOpen = false;
      hideAllMenus();
      var lobby = document.getElementById("lobbyPanel");
      if (lobby) lobby.classList.remove("hidden");
    };
    document.getElementById("createServerCancelBtn").onclick = function () {
      var panel = document.getElementById("createServerPanel");
      if (panel) panel.classList.add("hidden");
      showMainMenu();
    };

    document.getElementById("menuServerList").onclick = function () {
      hideAllMenus();
      submenuOpen = true;
      var panel = document.getElementById("serverListPanel");
      if (panel) panel.classList.remove("hidden");
      fetchServerList();
    };
    document.getElementById("serverListRefreshBtn").onclick = fetchServerList;
    document.getElementById("serverListBackBtn").onclick = function () {
      var panel = document.getElementById("serverListPanel");
      if (panel) panel.classList.add("hidden");
      showMainMenu();
    };

    document.getElementById("lobbyStartBtn").onclick = function () {
      submenuOpen = false;
      settingsOpen = false;
      var sel = document.getElementById("mapSelect");
      var mapIndex = sel ? Number(sel.value) : 0;
      send({ type: "startGame", mapIndex: mapIndex });
    };

    document.getElementById("lobbyBackBtn").onclick = function () {
      send({ type: "backToMenu" });
    };
    document.getElementById("lobbyBalanceBtn").onclick = function () {
      send({ type: "balance" });
    };

    document.getElementById("copyConnectBtn").onclick = function () {
      var text = serverId || "";
      if (!text) {
        var urlEl = document.getElementById("connectionUrl");
        if (urlEl) text = urlEl.textContent;
      }
      if (text) {
        if (navigator.clipboard) { navigator.clipboard.writeText(text).catch(function(){}); }
        else { var ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
      }
    };
    document.getElementById("copyIdBtn").onclick = function () {
      if (!serverId) return;
      if (navigator.clipboard) { navigator.clipboard.writeText(serverId).catch(function(){}); }
      else { var ta = document.createElement("textarea"); ta.value = serverId; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
      var el = document.getElementById("copyIdBtn");
      if (el) { el.textContent = "KOPYALANDI"; setTimeout(function () { el.textContent = "KOPYALA"; }, 1200); }
    };
    document.getElementById("applySettings").onclick = function () {
      send({
        type: "settings",
        roundTime: Number(document.getElementById("setRoundTime").value),
        maxMoney: Number(document.getElementById("setMaxMoney").value),
        startMoney: Number(document.getElementById("setStartMoney").value),
        maxRounds: Number(document.getElementById("setMaxRounds").value),
        friendlyFire: document.getElementById("setFriendlyFire").checked
      });
      showMainMenu();
    };

    var ingameExitBtn = document.getElementById("ingameExitBtn");
    if (ingameExitBtn) {
      ingameExitBtn.onclick = function () {
        var overlay = document.getElementById("ingamePauseOverlay");
        if (overlay) {
          overlay.classList.remove("hidden");
          pauseMenuOpen = true;
          input.shoot = false;
        }
      };
    }

    var pauseResumeBtn = document.getElementById("pauseResumeBtn");
    if (pauseResumeBtn) {
      pauseResumeBtn.onclick = function () {
        var overlay = document.getElementById("ingamePauseOverlay");
        if (overlay) overlay.classList.add("hidden");
        pauseMenuOpen = false;
      };
    }

    var pauseDisconnectBtn = document.getElementById("pauseDisconnectBtn");
    if (pauseDisconnectBtn) {
      pauseDisconnectBtn.onclick = function () {
        pauseMenuOpen = false;
        if (socket) socket.close();
        document.body.innerHTML = '<div style="display:flex;justify-content:center;align-items:center;height:100vh;color:#fbbf24;font-size:24px;font-weight:700;">Oyundan ayrildiniz</div>';
      };
    }

    function loadCrosshairSettings() {
      try {
        var saved = localStorage.getItem("ld2d_settings");
        if (saved) {
          var s = JSON.parse(saved);
          crosshairSize = s.chSize || 4;
          crosshairGap = s.chGap || 4;
          crosshairColor = s.chColor || "rgba(255,255,255,0.85)";
          showMinimap = s.minimap !== false;
          if (s.uiMode) {
            var sel = document.getElementById("uiMode");
            if (sel) sel.value = s.uiMode;
            setUiMode(s.uiMode);
          }
          if (s.moveMode) {
            var sel2 = document.getElementById("moveMode");
            if (sel2) { sel2.value = s.moveMode; input.moveMode = s.moveMode; }
          }
          applyCrosshairUI();
        }
      } catch (e) {}
    }

    function applyCrosshairUI() {
      var el = document.getElementById("chSize"); if (el) el.value = crosshairSize;
      el = document.getElementById("chGap"); if (el) el.value = crosshairGap;
      el = document.getElementById("toggleMinimap"); if (el) el.checked = showMinimap;
      el = document.getElementById("chColor");
      if (el) {
        var parts = crosshairColor.match(/\d+/g);
        if (parts) {
          var r = Number(parts[0]).toString(16).padStart(2,"0");
          var g = Number(parts[1]).toString(16).padStart(2,"0");
          var b = Number(parts[2]).toString(16).padStart(2,"0");
          el.value = "#" + r + g + b;
        }
      }
    }

    function saveCrosshairSettings() {
      try {
        var sel = document.getElementById("uiMode");
        var uiMode = sel ? sel.value : "pc";
        var sel2 = document.getElementById("moveMode");
        var moveMode = sel2 ? sel2.value : "modern";
        localStorage.setItem("ld2d_settings", JSON.stringify({
          chSize: crosshairSize, chGap: crosshairGap, chColor: crosshairColor, minimap: showMinimap, uiMode: uiMode, moveMode: moveMode
        }));
      } catch (e) {}
    }

    function setUiMode(mode) {
      var tc = document.getElementById("touchControls");
      var fs = document.getElementById("fullscreenBtn");
      if (mode === "mobile") {
        document.body.classList.add("mobile-mode");
        if (tc) tc.classList.add("active");
        if (fs) fs.classList.remove("hidden");
        setupTouchControls();
        // mobilde otomatik legacy hareket modu
        input.moveMode = "legacy";
        var mm = document.getElementById("moveMode");
        if (mm) mm.value = "legacy";
      } else {
        document.body.classList.remove("mobile-mode");
        if (tc) tc.classList.remove("active");
        if (fs) fs.classList.add("hidden");
        input.moveMode = "modern";
        var mm = document.getElementById("moveMode");
        if (mm) mm.value = "modern";
      }
    }

    var _touchSetup = false;
    function setupTouchControls() {
      if (_touchSetup) return;
      _touchSetup = true;
      var jArea = document.getElementById("touchJoystick");
      var jKnob = document.getElementById("touchJoystickKnob");
      var jTouchId = null, jCenterX = 0, jCenterY = 0, jMaxDist = 50;
      function jStart(t) { jTouchId = t.identifier; var r = jArea.getBoundingClientRect(); jCenterX = r.left + r.width/2; jCenterY = r.top + r.height/2; jMove(t); }
      function jMove(t) {
        if (t.identifier !== jTouchId) return;
        var dx = t.clientX - jCenterX, dy = t.clientY - jCenterY;
        var dist = Math.hypot(dx, dy);
        if (dist > jMaxDist) { dx = dx/dist*jMaxDist; dy = dy/dist*jMaxDist; }
        jKnob.style.transform = "translate("+dx+"px,"+dy+"px)";
        var nx = dx/jMaxDist, ny = dy/jMaxDist;
        input.left = nx < -0.2; input.right = nx > 0.2;
        input.up = ny < -0.2; input.down = ny > 0.2;
        // hafif itme = yurume modu
        input.walk = dist < jMaxDist * 0.4;
      }
      function jEnd(t) { if (t.identifier === jTouchId) { jTouchId = null; jKnob.style.transform = ""; input.up=input.down=input.left=input.right=false; input.walk=false; } }
      jArea.addEventListener("touchstart",function(e){e.preventDefault();jStart(e.changedTouches[0]);});
      jArea.addEventListener("touchmove",function(e){e.preventDefault();for(var i=0;i<e.changedTouches.length;i++)jMove(e.changedTouches[i]);});
      jArea.addEventListener("touchend",function(e){e.preventDefault();for(var i=0;i<e.changedTouches.length;i++)jEnd(e.changedTouches[i]);});
      jArea.addEventListener("touchcancel",function(e){e.preventDefault();jTouchId=null;jKnob.style.transform="";input.up=input.down=input.left=input.right=false;input.walk=false;});

      function tb(id,opts){
        var el=document.getElementById(id);if(!el)return;
        el.addEventListener("touchstart",function(e){e.preventDefault();if(opts.start)opts.start(el);el.classList.add("pressed");});
        el.addEventListener("touchend",function(e){e.preventDefault();if(opts.end)opts.end(el);el.classList.remove("pressed");});
        el.addEventListener("touchcancel",function(e){e.preventDefault();if(opts.cancel)opts.cancel(el);el.classList.remove("pressed");});
      }
      // ates
      tb("tbShoot",{start:function(){input.shoot=true;},end:function(){input.shoot=false;}});
      // sarjor
      tb("tbReload",{start:function(){input.reload=true;},end:function(){input.reload=false;}});
      // egil
      tb("tbCrouch",{start:function(){input.crouch=true;},end:function(){input.crouch=false;}});
      // kullan
      tb("tbUse",{start:function(){input.use=true;},end:function(){input.use=false;}});
      // bomba: her tikta siradaki bombaya gec
      var grenadeTypes = ["he","flash","smoke","molotov"];
      var grenadeIdx = 0;
      var grenadeLabels = {he:"HE",flash:"FL",smoke:"SM",molotov:"ML"};
      var gLabel = document.getElementById("tbGrenadeLabel");
      tb("tbGrenade",{
        start:function(){
          grenadeIdx = (grenadeIdx + 1) % grenadeTypes.length;
          var gType = grenadeTypes[grenadeIdx];
          input.grenadeType = gType;
          input.grenade = true;
          if (gLabel) { gLabel.textContent = t(gType); gLabel.classList.remove("hidden"); }
          var _idx = grenadeIdx;
          setTimeout(function(){ input.grenade = false; if (gLabel && grenadeIdx === _idx) { setTimeout(function(){ if (grenadeIdx === _idx) gLabel.classList.add("hidden"); }, 400); } }, 100);
        }
      });

      // nisan alma alani: surukle = nisan al, ATES ETMEZ
      var aimArea=document.getElementById("touchAimArea");
      var aimTouchId = null;
      if(aimArea){
        aimArea.addEventListener("touchstart",function(e){e.preventDefault();aimTouchId=e.changedTouches[0].identifier;updateTouchAim(e.changedTouches[0]);});
        aimArea.addEventListener("touchmove",function(e){e.preventDefault();for(var i=0;i<e.changedTouches.length;i++)updateTouchAim(e.changedTouches[i]);});
        aimArea.addEventListener("touchend",function(e){e.preventDefault();aimTouchId=null;});
        aimArea.addEventListener("touchcancel",function(e){e.preventDefault();aimTouchId=null;});
      }
      function updateTouchAim(t) {
        var r=canvas.getBoundingClientRect();
        var sx=canvas.width/r.width, sy=canvas.height/r.height;
        var cx=(t.clientX-r.left)*sx, cy=(t.clientY-r.top)*sy;
        window._mouseCX=cx; window._mouseCY=cy;
        input.mx=cx+(window._camX||0); input.my=cy+(window._camY||0);
      }
    }

    loadCrosshairSettings();

    // Mobil otomatik tespit (daha once kaydedilmis tercih yoksa)
    try {
      var savedStr = localStorage.getItem("ld2d_settings");
      if (!savedStr && ('ontouchstart' in window || navigator.maxTouchPoints > 0)) {
        var sel = document.getElementById("uiMode");
        if (sel) { sel.value = "mobile"; setUiMode("mobile"); }
      }
    } catch (e) {}

    document.getElementById("chSize").oninput = function () {
      crosshairSize = Number(this.value);
      saveCrosshairSettings();
    };
    document.getElementById("chGap").oninput = function () {
      crosshairGap = Number(this.value);
      saveCrosshairSettings();
    };
    document.getElementById("chColor").oninput = function () {
      var hex = this.value;
      var r = parseInt(hex.slice(1,3), 16);
      var g = parseInt(hex.slice(3,5), 16);
      var b = parseInt(hex.slice(5,7), 16);
      crosshairColor = "rgba(" + r + "," + g + "," + b + ",0.85)";
      saveCrosshairSettings();
    };
    document.getElementById("toggleMinimap").onchange = function () {
      showMinimap = this.checked;
      saveCrosshairSettings();
    };
    document.getElementById("uiMode").onchange = function () {
      setUiMode(this.value);
      saveCrosshairSettings();
    };
    document.getElementById("moveMode").onchange = function () {
      input.moveMode = this.value;
      saveCrosshairSettings();
    };    document.getElementById("fullscreenBtn").onclick = function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.body.requestFullscreen();
    };
    document.getElementById("inGameSettingsBtn").onclick = function () {
      if (settingsOpen) {
        settingsOpen = false;
        var sm = document.getElementById("settingsMenu");
        if (sm) sm.classList.add("hidden");
      } else {
        submenuOpen = false;
        hideAllMenus();
        settingsOpen = true;
        var sm = document.getElementById("settingsMenu");
        if (sm) sm.classList.remove("hidden");
        applyCrosshairUI();
      }
    };

    // ========= UI EDITOR =========
    var uiEditorActive = false;
    var uiLayout = {};
    var uiDragState = null;
    var uiWidgets = [];
    var _uiEditorBtn = document.getElementById("uiEditorOpenBtn");
    var _uiEditorOverlay = document.getElementById("uiEditorOverlay");

    function getUiLayout() {
      try { var s = localStorage.getItem("ld2d_ui_layout"); if (s) return JSON.parse(s); } catch(e) {}
      return {};
    }
    function saveUiLayout() {
      try { localStorage.setItem("ld2d_ui_layout", JSON.stringify(uiLayout)); } catch(e) {}
    }

    function applyUiLayout() {
      var layout = getUiLayout();
      uiLayout = layout;
      var widgets = document.querySelectorAll("[data-ui-widget]");
      for (var i = 0; i < widgets.length; i++) {
        var w = widgets[i];
        var id = w.getAttribute("data-ui-widget");
        if (!id) continue;
        var cfg = layout[id];
        if (!cfg) continue;
        if (cfg.dx != null || cfg.dy != null) {
          w._uiDragDx = cfg.dx || 0;
          w._uiDragDy = cfg.dy || 0;
          w.style.transform = "translate(" + (cfg.dx || 0) + "px," + (cfg.dy || 0) + "px)";
        }
        if (cfg.w != null) w.style.width = cfg.w + "px";
        if (cfg.h != null) w.style.height = cfg.h + "px";
      }
    }

    function enterUiEditor() {
      uiEditorActive = true;
      document.body.classList.add("ui-edit-mode");
      if (_uiEditorOverlay) { _uiEditorOverlay.classList.remove("hidden"); _uiEditorOverlay.classList.add("active"); }
      document.querySelectorAll("[data-ui-widget]").forEach(function(w) {
        if (w._uiDragBound) return;
        w._uiDragBound = true;
        w._uiDragDx = 0;
        w._uiDragDy = 0;
        if (!w.querySelector(".ui-drag-handle")) {
          var h = document.createElement("div");
          h.className = "ui-drag-handle";
          w.appendChild(h);
          h.addEventListener("mousedown", function(e) {
            e.stopPropagation();
            startUiResize(e, w);
          });
          h.addEventListener("touchstart", function(e) {
            e.stopPropagation();
            startUiResize(e.touches[0], w);
          }, {passive:false});
        }
        w.addEventListener("mousedown", function(e) {
          if (!uiEditorActive) return;
          if (e.target.classList.contains("ui-drag-handle")) return;
          startUiDrag(e, w);
        });
        w.addEventListener("touchstart", function(e) {
          if (!uiEditorActive) return;
          if (e.target.classList.contains("ui-drag-handle")) return;
          startUiDrag(e.touches[0], w);
        }, {passive:false});
      });
    }

    function exitUiEditor() {
      uiEditorActive = false;
      document.body.classList.remove("ui-edit-mode");
      if (_uiEditorOverlay) { _uiEditorOverlay.classList.add("hidden"); _uiEditorOverlay.classList.remove("active"); }
    }

    function startUiDrag(e, el) {
      if (!uiEditorActive) return;
      uiDragState = { el: el, type: "drag", startX: e.clientX, startY: e.clientY, origDx: el._uiDragDx || 0, origDy: el._uiDragDy || 0 };
    }

    function startUiResize(e, el) {
      if (!uiEditorActive) return;
      var rect = el.getBoundingClientRect();
      uiDragState = { el: el, type: "resize", startX: e.clientX, startY: e.clientY, origW: rect.width, origH: rect.height };
    }

    document.addEventListener("mousemove", function(e) { if (uiDragState) handleUiDrag(e); });
    document.addEventListener("touchmove", function(e) { if (uiDragState) handleUiDrag(e.touches[0]); }, {passive:false});
    document.addEventListener("mouseup", function() { endUiDrag(); });
    document.addEventListener("touchend", function() { endUiDrag(); });

    function handleUiDrag(e) {
      if (!uiDragState) return;
      e.preventDefault && e.preventDefault();
      var dx = e.clientX - uiDragState.startX;
      var dy = e.clientY - uiDragState.startY;
      var el = uiDragState.el;
      if (uiDragState.type === "drag") {
        var newDx = uiDragState.origDx + dx;
        var newDy = uiDragState.origDy + dy;
        el._uiDragDx = newDx;
        el._uiDragDy = newDy;
        el.style.transform = "translate(" + newDx + "px," + newDy + "px)";
      } else if (uiDragState.type === "resize") {
        el.style.width = Math.max(30, uiDragState.origW + dx) + "px";
        el.style.height = Math.max(30, uiDragState.origH + dy) + "px";
      }
    }

    function endUiDrag() {
      if (!uiDragState) return;
      var el = uiDragState.el;
      var id = el.getAttribute("data-ui-widget");
      if (id) {
        if (uiDragState.type === "drag") {
          uiLayout[id] = { dx: el._uiDragDx || 0, dy: el._uiDragDy || 0 };
        } else {
          uiLayout[id] = uiLayout[id] || {};
          uiLayout[id].w = parseInt(el.style.width) || null;
          uiLayout[id].h = parseInt(el.style.height) || null;
        }
      }
      uiDragState = null;
    }

    if (_uiEditorBtn) {
      _uiEditorBtn.onclick = function() {
        if (uiEditorActive) { exitUiEditor(); return; }
        settingsOpen = false;
        var sm = document.getElementById("settingsMenu");
        if (sm) sm.classList.add("hidden");
        enterUiEditor();
      };
    }
    var _uiSave = document.getElementById("uiEditorSaveBtn");
    if (_uiSave) _uiSave.onclick = function() { saveUiLayout(); exitUiEditor(); };
    var _uiReset = document.getElementById("uiEditorResetBtn");
    if (_uiReset) _uiReset.onclick = function() { uiLayout = {}; try{localStorage.removeItem("ld2d_ui_layout");}catch(e){} location.reload(); };
    var _uiClose = document.getElementById("uiEditorCloseBtn");
    if (_uiClose) _uiClose.onclick = function() { exitUiEditor(); };
    var _uiAdd = document.getElementById("uiEditorAddBtn");
    var _uiAddPanel = document.getElementById("uiEditorAddPanel");
    if (_uiAdd && _uiAddPanel) {
      _uiAdd.onclick = function() { _uiAddPanel.classList.toggle("hidden"); };
      var addItems = _uiAddPanel.querySelectorAll("[data-widget-type]");
      for (var ai = 0; ai < addItems.length; ai++) {
        addItems[ai].onclick = function() {
          var type = this.getAttribute("data-widget-type");
          addCustomWidget(type);
          _uiAddPanel.classList.add("hidden");
        };
      }
    }

    function addCustomWidget(type) {
      var wrap = document.querySelector(".game-wrap");
      if (!wrap) return;
      var el = document.createElement("div");
      el.setAttribute("data-ui-widget", type);
      el.className = "ui-custom-widget";
      el.style.cssText = "position:absolute;left:50%;top:50%;width:60px;height:60px;background:rgba(251,191,36,0.3);border:2px solid #f59e0b;border-radius:12px;display:flex;align-items:center;justify-content:center;color:#fbbf24;font-size:10px;font-weight:700;z-index:20;";
      var label = {shoot:"ATIŞ",crouch:"EĞİL",reload:"ŞARJ",use:"KULLAN",grenade:"BOMBA",joystick:"J-MOVE",aimJoystick:"J-AİM",health:"CAN",armor:"ZIRH",ammo:"MER",money:"$",weapon:"SİLAH"};
      el.textContent = label[type] || type;
      el.setAttribute("data-widget-action", type);
      wrap.appendChild(el);
      if (uiEditorActive) enterUiEditor();
    }

    // ========= AIM JOYSTICK =========
    var aimJoystickActive = false;
    var aimTouchId = null;
    function setupAimJoystick() {
      var area = document.getElementById("touchAimJoystick");
      var knob = document.getElementById("touchAimJoystickKnob");
      if (!area || !knob) return;
      var maxDist = 40;
      area.addEventListener("touchstart", function(e) {
        if (aimTouchId != null) return;
        var t = e.changedTouches[0];
        aimTouchId = t.identifier;
        aimJoystickActive = true;
      }, {passive:false});
      area.addEventListener("touchmove", function(e) {
        e.preventDefault();
        for (var i = 0; i < e.changedTouches.length; i++) {
          var t = e.changedTouches[i];
          if (t.identifier !== aimTouchId) continue;
          var rect = area.getBoundingClientRect();
          var cx = rect.left + rect.width/2;
          var cy = rect.top + rect.height/2;
          var dx = t.clientX - cx;
          var dy = t.clientY - cy;
          var dist = Math.hypot(dx, dy);
          if (dist > maxDist) { dx = dx/dist*maxDist; dy = dy/dist*maxDist; dist = maxDist; }
          knob.style.transform = "translate(" + dx + "px," + dy + "px)";
          if (dist > 8) {
            var sens = 3.5;
            window._mouseCX = (window._mouseCX || 0) + dx * sens;
            window._mouseCY = (window._mouseCY || 0) + dy * sens;
            input.mx = window._mouseCX + (window._camX || 0);
            input.my = window._mouseCY + (window._camY || 0);
          }
        }
      }, {passive:false});
      area.addEventListener("touchend", function(e) {
        for (var i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === aimTouchId) {
            aimTouchId = null;
            aimJoystickActive = false;
            knob.style.transform = "";
            break;
          }
        }
      });
      area.addEventListener("touchcancel", function() {
        aimTouchId = null;
        aimJoystickActive = false;
        knob.style.transform = "";
      });
    }

    setTimeout(function() { setupAimJoystick(); applyUiLayout(); }, 200);

    nameInput.onchange = function () { send({ type: "name", name: nameInput.value }); };

    var _csInput = document.getElementById("customServerInput");
    var _csApply = document.getElementById("customServerApply");
    if (_csInput && customServerHost) _csInput.value = customServerHost;
    function applyCustomServer() {
      var val = (_csInput ? _csInput.value : "").trim();
      customServerHost = val;
      try { localStorage.setItem("ld2d_server_host", val); } catch(e) {}
      connect();
    }
    if (_csApply) _csApply.onclick = applyCustomServer;
    if (_csInput) _csInput.onkeydown = function(e) { if (e.key === "Enter") applyCustomServer(); };

    // ========= LAN SERVER SCANNER =========
    var _scanBtn = document.getElementById("menuScanServers");
    var _scanPanel = document.getElementById("serverScannerPanel");
    var _scanList = document.getElementById("scannerList");
    var _scanStatus = document.getElementById("scannerStatus");
    var _scanRefresh = document.getElementById("scannerRefresh");
    var _scanBack = document.getElementById("scannerBack");
    var LanDiscovery = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LanDiscovery;
    var electronScan = window.electronScan;
    var _scanPollId = null;

    function isNativeApp() { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); }
    function isElectronApp() { return !!electronScan; }

    function renderScanResults(list) {
      if (!_scanList) return;
      _scanList.innerHTML = "";
      if (!list || !list.length) {
        _scanList.innerHTML = '<div class="scanner-empty">Sunucu bulunamadi.<br>Sunucunun agda aktif oldugundan emin olun.</div>';
        return;
      }
      for (var i = 0; i < list.length; i++) {
        var srv = list[i];
        var ip = srv.senderIp || srv.ip || "?";
        var port = srv.port || 3000;
        var name = srv.name || "LAN Sunucu";
        var players = srv.players || 0;
        var phase = srv.phase || "menu";
        var mapName = srv.map || "";
        var hasPass = srv.hasPassword;
        var div = document.createElement("div");
        div.className = "scanner-item";
        div.innerHTML = '<div class="scanner-item-left">' +
          '<div class="scanner-item-name">' + escapeHtml(name) + (hasPass ? ' <span class="scanner-item-lock"><i class="fa-solid fa-lock"></i></span>' : '') + '</div>' +
          '<div class="scanner-item-info">' + escapeHtml(ip) + ':' + port + (mapName ? ' · ' + escapeHtml(mapName) : '') + '</div>' +
          '<div class="scanner-item-phase">Durum: ' + escapeHtml(phase) + '</div>' +
          '</div>' +
          '<div class="scanner-item-players">' + players + ' kisi</div>';
        div.setAttribute("data-scan-ip", ip + ":" + port);
        div.onclick = (function(target) {
          return function() {
            customServerHost = target;
            try { localStorage.setItem("ld2d_server_host", target); } catch(e) {}
            if (_csInput) _csInput.value = target;
            connect();
            if (_scanPanel) _scanPanel.classList.add("hidden");
          };
        })(ip + ":" + port);
        _scanList.appendChild(div);
      }
    }

    function startScan() {
      if (!_scanPanel) return;
      _scanPanel.classList.remove("hidden");
      if (_scanStatus) _scanStatus.textContent = "Taranıyor...";
      _scanList.innerHTML = "";

      if (isNativeApp() && LanDiscovery) {
        LanDiscovery.startScan().then(function(result) {
          var servers = [];
          try { servers = JSON.parse(result.servers || "[]"); } catch(e) {}
          if (_scanStatus) _scanStatus.textContent = servers.length + " sunucu bulundu";
          renderScanResults(servers);
          if (_scanPollId) clearInterval(_scanPollId);
          _scanPollId = setInterval(function() {
            LanDiscovery.getResults().then(function(r2) {
              var s2 = [];
              try { s2 = JSON.parse(r2.servers || "[]"); } catch(e) {}
              renderScanResults(s2);
            });
          }, 2000);
        });
      } else if (isElectronApp()) {
        electronScan.startScan().then(function(servers) {
          if (_scanStatus) _scanStatus.textContent = servers.length + " sunucu bulundu";
          renderScanResults(servers);
          if (_scanPollId) clearInterval(_scanPollId);
          _scanPollId = setInterval(function() {
            electronScan.getResults().then(function(s2) {
              renderScanResults(s2);
            });
          }, 2000);
        });
      } else {
        if (_scanStatus) _scanStatus.textContent = "Taranıyor...";
        _scanList.innerHTML = '<div class="scanner-empty">Tarayici bu platformda calismiyor.</div>';
      }
    }

    if (_scanBtn) _scanBtn.onclick = startScan;
    if (_scanRefresh) _scanRefresh.onclick = function() {
      if (_scanPollId) clearInterval(_scanPollId);
      _scanPollId = null;
      startScan();
    };
    if (_scanBack) _scanBack.onclick = function() {
      if (_scanPollId) clearInterval(_scanPollId);
      _scanPollId = null;
      if (_scanPanel) _scanPanel.classList.add("hidden");
      if (isNativeApp() && LanDiscovery) {
        LanDiscovery.stopScan().catch(function(){});
      } else if (isElectronApp()) {
        electronScan.stopScan().catch(function(){});
      }
    };

    // ========= LOCAL SERVER (APK EMBEDDED) =========
    var _localBtn = document.getElementById("menuLocalServer");
    var _nodejsPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Nodejs;
    var _localServerConnected = false;

    function connectToLocalServer() {
      _localServerConnected = true;
      customServerHost = "127.0.0.1:3000";
      try { localStorage.setItem("ld2d_local_server", "1"); } catch(e) {}
      try { localStorage.setItem("ld2d_server_host", "127.0.0.1:3000"); } catch(e) {}
      if (_csInput) _csInput.value = "127.0.0.1:3000";
      if (_localBtn) _localBtn.textContent = "BAGLANIYOR...";
      connect();
    }

    if (_localBtn) {
      if (_isNativeDevice) {
        _localBtn.classList.remove("hidden");

        if (_nodejsPlugin) {
          _nodejsPlugin.addListener("ready", function() {
            if (_localBtn) _localBtn.textContent = "YEREL SUNUCU (HAZIR)";
            if (!_localServerConnected) connectToLocalServer();
          });
          _nodejsPlugin.isReady().then(function(r) {
            if (r && r.ready) {
              if (_localBtn) _localBtn.textContent = "YEREL SUNUCU (HAZIR)";
              if (!_localServerConnected) connectToLocalServer();
            }
          }).catch(function(){});
        }

        _localBtn.onclick = function() {
          if (_nodejsPlugin) {
            _nodejsPlugin.isReady().then(function(r) {
              if (r && r.ready) {
                connectToLocalServer();
              } else {
                _localBtn.textContent = "SUNUCU HAZIRLANIYOR...";
                var _retryCount = 0;
                var _retryInterval = setInterval(function() {
                  _nodejsPlugin.isReady().then(function(r2) {
                    if (r2 && r2.ready) {
                      clearInterval(_retryInterval);
                      connectToLocalServer();
                    } else if (++_retryCount > 30) {
                      clearInterval(_retryInterval);
                      _localBtn.textContent = "SUNUCU BASLATILAMADI!";
                    }
                  }).catch(function() {
                    if (++_retryCount > 30) {
                      clearInterval(_retryInterval);
                      _localBtn.textContent = "SUNUCU BASLATILAMADI!";
                    }
                  });
                }, 1000);
              }
            }).catch(function() {
              connectToLocalServer();
            });
          } else {
            connectToLocalServer();
          }
        };
      } else {
        _localBtn.classList.add("hidden");
      }
    }

    passwordInput.oninput = function () { this.style.borderColor = ""; };
    document.getElementById("authBtn").onclick = function () {
      send({ type: "auth", password: passwordInput.value });
    };

    var buyButtons = buyPanel.querySelectorAll("[data-buy]");
    for (var i = 0; i < buyButtons.length; i++) {
      buyButtons[i].onclick = (function (btn) {
        return function () {
          send({ type: "buy", item: btn.getAttribute("data-buy") });
          playSound("buy");
        };
      })(buyButtons[i]);
    }
    var buyCloseBtn = buyPanel.querySelector(".buy-close-btn");
    if (buyCloseBtn) {
      buyCloseBtn.onclick = function () {
        buyPanelClosed = true;
        buyPanel.classList.add("hidden");
      };
    }

    buildVoteGrid();

    document.getElementById("botCount").onchange = function () {
      send({ type: "bots", count: Number(this.value), difficulty: Number(document.getElementById("botDiff").value) });
    };
    document.getElementById("botDiff").onchange = function () {
      send({ type: "bots", count: Number(document.getElementById("botCount").value), difficulty: Number(this.value) });
    };

    document.getElementById("gameModeSelect").onchange = function () {
      send({ type: "gameMode", mode: this.value });
    };

    chatInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        if (!chatInput.value.trim()) { chatInput.value = ""; return; }
        var teamOnly = e.shiftKey;
        send({ type: "chat", text: chatInput.value, teamOnly: teamOnly });
        chatInput.value = "";
        e.preventDefault();
      }
    });

    window.addEventListener("keydown", function (e) {
      if (document.activeElement === chatInput || document.activeElement === nameInput || document.activeElement === passwordInput) return;
      var key = e.key.toLowerCase();
      setKey(key, true);
      if (key === "r") { if (getMe() && !getMe().alive) { send({ type: "roundRestart" }); } else { input.reload = true; playSound("reload"); } }
      if (key === "g") { input.grenade = true; input.grenadeType = "he"; }
      if (key === "f") { input.grenade = true; input.grenadeType = "flash"; }
      if (key === "v") { input.grenade = true; input.grenadeType = "smoke"; }
      if (key === "b") { input.grenade = true; input.grenadeType = "molotov"; }
      if (key === "q") send({ type: "drop" });
      if (key === "c") { input.crouch = true; }
      if (key === "tab") { showScoreboard = true; e.preventDefault(); }
      if (key === "f6") {
        if (settingsOpen) {
          settingsOpen = false;
          document.getElementById("settingsMenu").classList.add("hidden");
        } else {
          submenuOpen = false;
          hideAllMenus();
          settingsOpen = true;
          document.getElementById("settingsMenu").classList.remove("hidden");
        }
        e.preventDefault();
      }
      if (key === " " && getMe() && !getMe().alive) {
        freeCam.active = false;
        cycleSpectate(1);
        e.preventDefault();
      }
      if (key === "arrowup") { if (getMe() && !getMe().alive) { if (!freeCam.active) { freeCam.active = true; freeCam.x = getMe().x; freeCam.y = getMe().y; } e.preventDefault(); } }
      if (key === "arrowdown") { if (getMe() && !getMe().alive) { if (!freeCam.active) { freeCam.active = true; freeCam.x = getMe().x; freeCam.y = getMe().y; } e.preventDefault(); } }
      if (key === "escape") {
        if (submenuOpen || settingsOpen) {
          hideAllMenus();
          submenuOpen = false;
          settingsOpen = false;
        } else if (state && state.round && (state.round.phase === "live" || state.round.phase === "lobby" || state.round.phase === "vote")) {
          var overlay = document.getElementById("ingamePauseOverlay");
          if (overlay) {
            var isHidden = overlay.classList.contains("hidden");
            overlay.classList.toggle("hidden");
            pauseMenuOpen = isHidden;
            if (isHidden) input.shoot = false;
          }
        }
      }
    });
    window.addEventListener("keyup", function (e) {
      var key = e.key.toLowerCase();
      setKey(key, false);
      if (key === "r") input.reload = false;
      if (key === "c") input.crouch = false;
      if (key === "g" || key === "f" || key === "v" || key === "b") input.grenade = false;
      if (key === "tab") { showScoreboard = false; e.preventDefault(); }
    });
    canvas.addEventListener("mousedown", function () { if (!uiEditorActive) input.shoot = true; });
    window.addEventListener("mouseup", function () { input.shoot = false; });
    canvas.addEventListener("mousemove", function (e) {
      if (uiEditorActive) return;
      var p = pointerToCanvas(e);
      window._mouseCX = p.x;
      window._mouseCY = p.y;
      input.mx = p.x + (window._camX || 0);
      input.my = p.y + (window._camY || 0);
    });

    window.addEventListener("gamepadconnected", function (e) {
      gamepadConnected = true;
      gamepadIndex = e.gamepad.index;
    });
    window.addEventListener("gamepaddisconnected", function () {
      gamepadConnected = false;
      gamepadIndex = -1;
      for (var k in _gpState) _gpState[k] = false;
    });

    var langToggleEl = document.getElementById("langToggle");
    if (langToggleEl) {
      langToggleEl.onclick = function () {
        LANG = LANG === "tr" ? "en" : "tr";
        applyLanguage();
      };
    }
  }

  function pollGamepad() {
    if (!gamepadConnected || gamepadIndex < 0) return;
    try {
      var gp = navigator.getGamepads && navigator.getGamepads()[gamepadIndex];
      if (!gp) return;
      var DEADZONE = 0.25;
      var lx = Math.abs(gp.axes[0]) > DEADZONE ? gp.axes[0] : 0;
      var ly = Math.abs(gp.axes[1]) > DEADZONE ? gp.axes[1] : 0;
      _gpState.up = (lx || ly) && ly < -0.25;
      _gpState.down = (lx || ly) && ly > 0.25;
      _gpState.left = (lx || ly) && lx < -0.25;
      _gpState.right = (lx || ly) && lx > 0.25;
      _gpState.walk = !!(gp.buttons[6] && gp.buttons[6].pressed) || !!(gp.buttons[9] && gp.buttons[9].pressed);
      _gpState.shoot = !!(gp.buttons[7] && gp.buttons[7].pressed);
      _gpState.use = !!(gp.buttons[0] && gp.buttons[0].pressed);
      _gpState.reload = !!(gp.buttons[3] && gp.buttons[3].pressed);
      if (gp.buttons[2] && gp.buttons[2].pressed && !_gpState._lastGrenadeBtn) { input.grenade = true; input.grenadeType = "he"; _gpState._lastGrenadeBtn = 2; }
      if (gp.buttons[1] && gp.buttons[1].pressed && !_gpState._lastGrenadeBtn) { input.grenade = true; input.grenadeType = "flash"; _gpState._lastGrenadeBtn = 1; }
      if (gp.buttons[4] && gp.buttons[4].pressed && !_gpState._lastGrenadeBtn) { input.grenade = true; input.grenadeType = "smoke"; _gpState._lastGrenadeBtn = 4; }
      if (gp.buttons[5] && gp.buttons[5].pressed && !_gpState._lastGrenadeBtn) { input.grenade = true; input.grenadeType = "molotov"; _gpState._lastGrenadeBtn = 5; }
      if (!gp.buttons[2] && !gp.buttons[1] && !gp.buttons[4] && !gp.buttons[5]) { _gpState._lastGrenadeBtn = null; input.grenade = false; }
      var rx = Math.abs(gp.axes[2]) > DEADZONE ? gp.axes[2] : 0;
      var ry = Math.abs(gp.axes[3]) > DEADZONE ? gp.axes[3] : 0;
      if (rx || ry) {
        var me = getViewPlayer();
        if (me) {
          input.mx = me.x + rx * 300;
          input.my = me.y + ry * 300;
        }
      }
    } catch (e) {}
  }

  function setKey(key, down) {
    keysDown[key] = down;
    input.up = !!(keysDown["w"] || keysDown["arrowup"]);
    input.down = !!(keysDown["s"] || keysDown["arrowdown"]);
    input.left = !!(keysDown["a"] || keysDown["arrowleft"]);
    input.right = !!(keysDown["d"] || keysDown["arrowright"]);
    input.walk = !!keysDown["shift"];
    input.use = !!keysDown["e"];
  }

  function getMe() {
    if (!state || !myId) return null;
    for (var i = 0; i < state.players.length; i++) if (state.players[i].id === myId) return state.players[i];
    return null;
  }

  function getViewPlayer() {
    var me = getMe();
    if (!me) return null;
    if (me.alive) return me;
    var alive = state.players.filter(function (p) { return p.alive; });
    if (!alive.length) return me;
    spectateIndex = spectateIndex % alive.length;
    return alive[spectateIndex];
  }

  function cycleSpectate(dir) {
    var alive = state.players.filter(function (p) { return p.alive; });
    if (!alive.length) return;
    spectateIndex = (spectateIndex + dir + alive.length) % alive.length;
  }

  function syncRenderPlayers() {
    if (!state) return;
    renderPlayers = renderPlayers.filter(function (rp) {
      return state.players.some(function (p) { return p.id === rp.id; });
    });
    for (var i = 0; i < state.players.length; i++) {
      var p = state.players[i];
      var rp = null;
      for (var j = 0; j < renderPlayers.length; j++) {
        if (renderPlayers[j].id === p.id) { rp = renderPlayers[j]; break; }
      }
      if (!rp) {
        renderPlayers.push({ id: p.id, x: p.x, y: p.y, angle: p.angle });
      } else {
        rp.x += (p.x - rp.x) * 0.35;
        rp.y += (p.y - rp.y) * 0.35;
        var da = p.angle - rp.angle;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        rp.angle += da * 0.35;
      }
    }
  }

  function getRenderPlayerForPlayer(p) {
    if (!p) return null;
    for (var j = 0; j < renderPlayers.length; j++) {
      if (renderPlayers[j].id === p.id) return renderPlayers[j];
    }
    return null;
  }

  function detectEvents(packet) {
    if (!prevState) return;
    var me = getMe();
    if (packet.killFeed && packet.killFeed.length &&
        (!prevState.killFeed || !prevState.killFeed.length ||
         packet.killFeed[0].time !== prevState.killFeed[0].time)) {
      updateKillFeedUI(packet.killFeed);
      var latest = packet.killFeed[0];
      if (latest.reason && latest.reason.indexOf("Kafa") >= 0) playSound("headshot");
      else playSound("kill");
    }
    if (packet.round.state === "ended" && prevState.round.state !== "ended" && !roundOverlayShown) {
      showRoundOverlay(packet.round.winner, packet.round.message);
      playSound(packet.round.winner === (me && me.team) ? "win" : "lose");
      shake = 8;
    }
    if (packet.bomb.planted && !(prevState.bomb && prevState.bomb.planted)) {
      playSound("plant");
      addParticles(packet.bomb.x, packet.bomb.y, "#facc15", 6);
    }
    if (me && prevState && prevState.players) {
      var prevMe = null;
      for (var pi = 0; pi < prevState.players.length; pi++) {
        if (prevState.players[pi].id === myId) { prevMe = prevState.players[pi]; break; }
      }
      if (prevMe && me.health < prevMe.health) {
        damageIndicator.amount = Math.min(1, damageIndicator.amount + 0.4);
        damageIndicator.time = Date.now() / 1000;
      }
    }
  }

  function draw() {
    requestAnimationFrame(draw);
    var now = Date.now() / 1000;
    var dt = Math.min(0.05, now - (window._lastDrawTime || now));
    window._lastDrawTime = now;
    if (shake > 0) { shake *= 0.85; if (shake < 0.1) shake = 0; }
    pollGamepad();
    updateFreeCam(dt);

    if (!state) {
      drawBackground();
      drawCentered(t("loading"));
      return;
    }

    var viewer = getViewPlayer();
    var viewX = freeCam.active ? freeCam.x : (viewer ? viewer.x : 480);
    var viewY = freeCam.active ? freeCam.y : (viewer ? viewer.y : 320);
    var viewAngle = viewer ? viewer.angle : 0;
    var viewObj = freeCam.active ? { x: viewX, y: viewY, angle: viewAngle, id: viewer ? viewer.id : -1, alive: false } : viewer;
    var camX = viewObj.x - canvas.width / 2;
    var camY = viewObj.y - canvas.height / 2;
    if (state.map) {
      camX = Math.max(0, Math.min(camX, state.map.width - canvas.width));
      camY = Math.max(0, Math.min(camY, state.map.height - canvas.height));
    }

    ctx.save();
    ctx.translate(Math.round(-camX + (Math.random() - 0.5) * shake), Math.round(-camY + (Math.random() - 0.5) * shake));
    ctx.clearRect(camX, camY, canvas.width, canvas.height);
    window._camX = camX;
    window._camY = camY;

    var _me = getMe();
    var _isAlive = _me && _me.alive;
    var _myTeam = _me ? _me.team : null;
    var visionPolys = [];
    var visionCenters = [];
    var visibleEnemies = {};
    _visionActive = _isAlive && gameMode !== "deathmatch";
    _drawVisionPolys = visionPolys;
    if (_visionActive && state && state.players) {
      var _solid = getVisionWalls();
      var _smokes = state.smokes || [];
      for (var vi = 0; vi < state.players.length; vi++) {
        var vp = state.players[vi];
        if (vp.team === _myTeam && vp.alive) {
          visionPolys.push(buildVisionPolygon(vp.x, vp.y, vp.angle, _solid, _smokes));
          visionCenters.push({ x: vp.x, y: vp.y });
        }
      }
      _drawVisionPolys = visionPolys;
      for (var vi = 0; vi < state.players.length; vi++) {
        var vp = state.players[vi];
        if (vp.team !== _myTeam && !visibleEnemies[vp.id] && isPointInVision(vp.x, vp.y)) visibleEnemies[vp.id] = true;
      }
    }

    // mobil: soft aim (yavas hedef takibi)
    if (document.body.classList.contains("mobile-mode") && state.players) {
      var bestDist = 80;
      var bestTarget = null;
      for (var si = 0; si < state.players.length; si++) {
        var sp = state.players[si];
        if (sp.id === viewObj.id || !sp.alive || (viewer && sp.team === viewer.team)) continue;
        var sx = sp.x - camX, sy = sp.y - camY;
        var cx = window._mouseCX != null ? window._mouseCX : canvas.width/2;
        var cy = window._mouseCY != null ? window._mouseCY : canvas.height/2;
        var d = Math.hypot(sx - cx, sy - cy);
        if (d < bestDist) { bestDist = d; bestTarget = {x: sx, y: sy}; }
      }
      if (bestTarget) {
        var cxx = window._mouseCX, cyy = window._mouseCY;
        var tdx = bestTarget.x - cxx, tdy = bestTarget.y - cyy;
        var td = Math.hypot(tdx, tdy);
        if (td > 3) {
          var trackSpeed = 160;
          var step = Math.min(trackSpeed * dt, td);
          window._mouseCX += (tdx/td) * step;
          window._mouseCY += (tdy/td) * step;
        }
      }
    }

    if (window._mouseCX != null) {
      input.mx = window._mouseCX + camX;
      input.my = window._mouseCY + camY;
    }

    drawBackground();
    drawMap(viewObj);
    drawEffects(viewObj);
    drawGroundWeapons(viewObj);
    drawBomb(viewObj);
    drawShots(viewObj);
    drawPlayers(viewObj, _myTeam, visibleEnemies, _visionActive);
    ctx.restore();

    if (_visionActive && visionPolys.length > 0) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.beginPath();
      ctx.rect(0, 0, canvas.width, canvas.height);
      for (var pi = 0; pi < visionPolys.length; pi++) {
        var poly = visionPolys[pi];
        if (poly.length < 3) continue;
        ctx.moveTo(poly[0].x - camX, poly[0].y - camY);
        for (var vj = 1; vj < poly.length; vj++) {
          ctx.lineTo(poly[vj].x - camX, poly[vj].y - camY);
        }
        ctx.closePath();
      }
      ctx.clip("evenodd");
      ctx.fillStyle = "rgba(22, 27, 35, 0.68)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if ("filter" in ctx) ctx.filter = "blur(10px)";
      ctx.strokeStyle = "rgba(22, 27, 35, 0.35)";
      ctx.lineWidth = 18;
      ctx.lineJoin = "round";
      for (var pi = 0; pi < visionPolys.length; pi++) {
        var poly = visionPolys[pi];
        if (poly.length < 3) continue;
        ctx.beginPath();
        ctx.moveTo(poly[0].x - camX, poly[0].y - camY);
        for (var vj = 1; vj < poly.length; vj++) {
          ctx.lineTo(poly[vj].x - camX, poly[vj].y - camY);
        }
        ctx.closePath();
        ctx.stroke();
      }
      if ("filter" in ctx) ctx.filter = "none";
      ctx.restore();

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-atop";
      for (var ci = 0; ci < visionCenters.length; ci++) {
        var vc = visionCenters[ci];
        var sx = vc.x - camX, sy = vc.y - camY;
        var grad = ctx.createRadialGradient(sx, sy, VISION_RANGE * 0.5, sx, sy, VISION_RANGE);
        grad.addColorStop(0, "rgba(0,0,0,0)");
        grad.addColorStop(0.85, "rgba(0,0,0,0.10)");
        grad.addColorStop(1, "rgba(0,0,0,0.30)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx, sy, VISION_RANGE, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.save();
    drawFlashOverlay(viewer);
    drawDamageIndicator();
    drawHitMarker();
    drawDamageNumbers();
    if (!mainMenuEl) mainMenuEl = document.getElementById("mainMenu");
    if (showMinimap && mainMenuEl && mainMenuEl.classList.contains("hidden")) drawMinimap(viewObj, visibleEnemies, _myTeam);
    if (showScoreboard) drawScoreboardFull();
    drawCrosshair(viewer);
    drawHud(viewer);
    ctx.restore();
    updateParticles(dt);
    updatePanels(viewer);
  }

  function updateFreeCam(dt) {
    if (!freeCam.active) return;
    var me = getMe();
    if (!me || me.alive) { freeCam.active = false; return; }
    if (input.up) freeCam.y -= freeCam.speed * dt;
    if (input.down) freeCam.y += freeCam.speed * dt;
    if (input.left) freeCam.x -= freeCam.speed * dt;
    if (input.right) freeCam.x += freeCam.speed * dt;
  }

  function canSee(viewer, x, y) {
    if (!viewer) return true;
    return hasLineOfSight(viewer.x, viewer.y, x, y);
  }

  function hasLineOfSight(x1, y1, x2, y2) {
    if (!state) return true;
    var steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 14);
    var walls = (state.walls || []).slice();
    var doors = state.doors || [];
    for (var d = 0; d < doors.length; d++) if (!doors[d].open) walls.push(doors[d]);
    for (var i = 1; i < steps; i++) {
      var t = i / steps;
      var x = x1 + (x2 - x1) * t;
      var y = y1 + (y2 - y1) * t;
      for (var w = 0; w < walls.length; w++) {
        var wall = walls[w];
        if (x >= wall.x && x <= wall.x + wall.w && y >= wall.y && y <= wall.y + wall.h) return false;
      }
      for (var s = 0; s < (state.smokes || []).length; s++) {
        var sm = state.smokes[s];
        if (Math.hypot(x - sm.x, y - sm.y) < sm.r * 0.85) return false;
      }
    }
    return true;
  }

  function getVisionWalls() {
    if (!state) return [];
    var key = (state.walls || []).length + "|" + (state.doors || []).map(function (d) { return d.open ? "1" : "0"; }).join("");
    if (_visionCacheKey !== key) {
      _visionCacheKey = key;
      var arr = (state.walls || []).slice();
      var doors = state.doors || [];
      for (var d = 0; d < doors.length; d++) if (!doors[d].open) arr.push(doors[d]);
      _visionCacheWalls = arr;
    }
    return _visionCacheWalls;
  }

  function raycast(ox, oy, dx, dy, maxDist, solidWalls, smokes) {
    var step = VISION_RAY_STEP, dist = 0, px = ox, py = oy;
    while (dist < maxDist) {
      dist += step; if (dist > maxDist) dist = maxDist;
      var nx = ox + dx * dist, ny = oy + dy * dist;
      var blocked = false;
      for (var i = 0; i < solidWalls.length; i++) {
        var w = solidWalls[i];
        if (nx >= w.x && nx <= w.x + w.w && ny >= w.y && ny <= w.y + w.h) { blocked = true; break; }
      }
      if (!blocked && smokes) {
        for (var j = 0; j < smokes.length; j++) {
          var s = smokes[j];
          if (Math.hypot(nx - s.x, ny - s.y) < s.r * 0.85) { blocked = true; break; }
        }
      }
      if (blocked) return { x: px, y: py };
      px = nx; py = ny;
    }
    return { x: px, y: py };
  }

  function buildVisionPolygon(x, y, angle, solidWalls, smokes) {
    var verts = [];
    var half = Math.PI / 8, far = VISION_RANGE, close = VISION_CLOSE_RANGE;
    var nFar = VISION_NUM_FOV_RAYS, nClose = VISION_NUM_SURROUND_RAYS;
    var st = angle - half, fw = half * 2;
    for (var i = 0; i < nFar; i++) {
      var a = st + fw * (i / (nFar - 1));
      var h = raycast(x, y, Math.cos(a), Math.sin(a), far, solidWalls, smokes);
      verts.push(h);
    }
    var ws = angle + half, we = angle - half + Math.PI * 2;
    for (var i = 0; i < nClose; i++) {
      var a = ws + (we - ws) * (i / (nClose - 1));
      var h = raycast(x, y, Math.cos(a), Math.sin(a), close, solidWalls, smokes);
      verts.push(h);
    }
    return verts;
  }

  function pointInPolygon(px, py, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i].x, yi = poly[i].y;
      var xj = poly[j].x, yj = poly[j].y;
      if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  function isPointInVision(x, y) {
    if (!_visionActive) return true;
    for (var pi = 0; pi < _drawVisionPolys.length; pi++) {
      if (pointInPolygon(x, y, _drawVisionPolys[pi])) return true;
    }
    return false;
  }

  function pointerToCanvas(event) {
    var rect = canvas.getBoundingClientRect();
    var canvasRatio = canvas.width / canvas.height;
    var elementRatio = rect.width / rect.height;
    var drawWidth = rect.width;
    var drawHeight = rect.height;
    var offsetX = 0;
    var offsetY = 0;
    if (elementRatio > canvasRatio) {
      drawWidth = rect.height * canvasRatio;
      offsetX = (rect.width - drawWidth) / 2;
    } else if (elementRatio < canvasRatio) {
      drawHeight = rect.width / canvasRatio;
      offsetY = (rect.height - drawHeight) / 2;
    }
    return {
      x: Math.max(0, Math.min(canvas.width, ((event.clientX - rect.left - offsetX) / drawWidth) * canvas.width)),
      y: Math.max(0, Math.min(canvas.height, ((event.clientY - rect.top - offsetY) / drawHeight) * canvas.height))
    };
  }

  function drawBackground() {
    var cX = window._camX || 0;
    var cY = window._camY || 0;
    ctx.fillStyle = "#1a1f28";
    ctx.fillRect(cX, cY, canvas.width, canvas.height);
    ctx.strokeStyle = "#252b36";
    ctx.lineWidth = 1;
    var startGX = Math.floor(cX / 32) * 32;
    var startGY = Math.floor(cY / 32) * 32;
    var endGX = cX + canvas.width;
    var endGY = cY + canvas.height;
    for (var x = startGX; x < endGX; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, startGY); ctx.lineTo(x, endGY); ctx.stroke();
    }
    for (var y = startGY; y < endGY; y += 32) {
      ctx.beginPath(); ctx.moveTo(startGX, y); ctx.lineTo(endGX, y); ctx.stroke();
    }
  }

  function drawMap(viewer) {
    var sites = state.sites || {};
    for (var key in sites) {
      if (!sites.hasOwnProperty(key)) continue;
      var site = sites[key];
      var active = state.round.targetSite === key;
      ctx.fillStyle = active ? "rgba(226, 185, 59, 0.28)" : "rgba(226, 185, 59, 0.12)";
      ctx.fillRect(site.x, site.y, site.w, site.h);
      ctx.strokeStyle = active ? "#e2b93b" : "#8a7340";
      ctx.strokeRect(site.x, site.y, site.w, site.h);
      ctx.fillStyle = "#e2b93b";
      ctx.font = "bold 16px Arial";
      ctx.textAlign = "center";
      ctx.fillText(key, site.x + site.w / 2, site.y + site.h / 2 + 6);
    }
    ctx.fillStyle = "#343c4a";
    for (var i = 0; i < (state.walls || []).length; i++) {
      var wall = state.walls[i];
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.strokeStyle = "#151922";
      ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
    }
    var doors = state.doors || [];
    for (var d = 0; d < doors.length; d++) {
      var door = doors[d];
      ctx.fillStyle = door.open ? "rgba(80,200,120,0.3)" : "#4a5568";
      ctx.fillRect(door.x, door.y, door.w, door.h);
    }
  }

  function drawEffects(viewer) {
    for (var i = 0; i < (state.fires || []).length; i++) {
      var f = state.fires[i];
      ctx.fillStyle = "rgba(255,100,40,0.35)";
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (var s = 0; s < (state.smokes || []).length; s++) {
      var sm = state.smokes[s];
      var grad = ctx.createRadialGradient(sm.x, sm.y, 10, sm.x, sm.y, sm.r);
      grad.addColorStop(0, "rgba(180,180,180,0.55)");
      grad.addColorStop(1, "rgba(120,120,120,0.05)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (var p = 0; p < (state.projectiles || []).length; p++) {
      var g = state.projectiles[p];
      ctx.fillStyle = "#ccc";
      ctx.beginPath();
      ctx.arc(g.x, g.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (var pt = 0; pt < particles.length; pt++) drawParticle(particles[pt]);
  }

  function drawGroundWeapons(viewer) {
    for (var i = 0; i < (state.groundWeapons || []).length; i++) {
      var gw = state.groundWeapons[i];
      if (!isPointInVision(gw.x, gw.y)) continue;
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(gw.x - 10, gw.y - 4, 20, 8);
    }
  }

  function drawBomb(viewer) {
    var bomb = state.bomb;
    if (!bomb || bomb.carrierId) return;
    if (!bomb.planted && !isPointInVision(bomb.x, bomb.y)) return;
    ctx.save();
    ctx.translate(bomb.x, bomb.y);
    ctx.fillStyle = bomb.planted ? "#ff4d4d" : "#facc15";
    ctx.fillRect(-8, -7, 16, 14);
    ctx.fillStyle = "#111319";
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
  }

  function drawShots(viewer) {
    var now = Date.now() / 1000;
    for (var i = 0; i < (state.shots || []).length; i++) {
      var shot = state.shots[i];
      var age = Math.max(0, now - shot.time);
      ctx.globalAlpha = Math.max(0, 1 - age / 0.16);
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(shot.x1, shot.y1);
      ctx.lineTo(shot.x2, shot.y2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function drawPlayers(viewer, myTeam, visibleEnemies, visionActive) {
    for (var i = 0; i < state.players.length; i++) {
      var p = state.players[i];
      var rp = null;
      for (var j = 0; j < renderPlayers.length; j++) {
        if (renderPlayers[j].id === p.id) { rp = renderPlayers[j]; break; }
      }
      var px = rp ? rp.x : p.x;
      var py = rp ? rp.y : p.y;
      var pa = rp ? rp.angle : p.angle;
      if (viewer && p.id !== viewer.id && visionActive && p.team !== myTeam && !visibleEnemies[p.id]) continue;
      ctx.save();
      ctx.globalAlpha = p.alive ? 1 : 0.25;
      ctx.translate(px, py);
      ctx.rotate(pa);
      var scale = p.crouching ? 0.6 : 1;
      ctx.scale(1, scale);
      ctx.fillStyle = p.team === "T" ? "#e45a4f" : "#4f9ee4";
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-10, 10);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-10, -10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.weapon === "awp" ? "#facc15" : p.weapon === "smg" ? "#60a5fa" : p.weapon === "deagle" ? "#fbbf24" : p.weapon === "shotgun" ? "#e45a4f" : p.weapon === "rifle" ? "#4f9ee4" : "#94a3b8";
      ctx.fillRect(4, -3, 18, 6);
      if (p.hasBomb) {
        ctx.fillStyle = "#facc15";
        ctx.fillRect(-6, -22, 12, 8);
      }
      if (p.armor > 0) {
        ctx.strokeStyle = "#60a5fa";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      drawName(p, px, py);
    }
  }

  function drawName(p, x, y) {
    ctx.font = "12px Arial";
    ctx.textAlign = "center";
    ctx.fillStyle = p.id === myId ? "#ffffff" : "#cbd5df";
    ctx.fillText(p.name, x, y - 23);
    ctx.fillStyle = "#111319";
    ctx.fillRect(x - 18, y + 20, 36, 5);
    ctx.fillStyle = p.health > 35 ? "#22c55e" : "#ef4444";
    ctx.fillRect(x - 18, y + 20, 36 * (p.health / 100), 5);
  }

  function drawCrosshair(viewer) {
    if (!viewer || !viewer.alive) return;
    var cx = window._mouseCX != null ? window._mouseCX : canvas.width / 2;
    var cy = window._mouseCY != null ? window._mouseCY : canvas.height / 2;
    var size = crosshairSize;
    var gap = crosshairGap;
    ctx.strokeStyle = crosshairColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - gap - size, cy); ctx.lineTo(cx - gap, cy);
    ctx.moveTo(cx + gap, cy); ctx.lineTo(cx + gap + size, cy);
    ctx.moveTo(cx, cy - gap - size); ctx.lineTo(cx, cy - gap);
    ctx.moveTo(cx, cy + gap); ctx.lineTo(cx, cy + gap + size);
    ctx.stroke();
  }

  function drawFlashOverlay(viewer) {
    if (viewer && viewer.flashed) {
      ctx.fillStyle = "rgba(255,255,255,0.82)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  function drawDamageIndicator() {
    if (damageIndicator.amount <= 0) return;
    var elapsed = Date.now() / 1000 - damageIndicator.time;
    if (elapsed > 0.8) { damageIndicator.amount = 0; return; }
    var alpha = damageIndicator.amount * (1 - elapsed / 0.8);
    ctx.fillStyle = "rgba(255, 0, 0, " + (alpha * 0.3) + ")";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    var sideAlpha = alpha * 0.5;
    ctx.fillStyle = "rgba(255, 50, 50, " + sideAlpha + ")";
    ctx.fillRect(0, 0, 20, canvas.height);
    ctx.fillRect(canvas.width - 20, 0, 20, canvas.height);
    ctx.fillRect(0, 0, canvas.width, 20);
    ctx.fillRect(0, canvas.height - 20, canvas.width, 20);
  }

  function drawHitMarker() {
    if (!hitMarker.active) return;
    var elapsed = Date.now() / 1000 - hitMarker.time;
    if (elapsed > 0.2) { hitMarker.active = false; return; }
    var cx = window._mouseCX != null ? window._mouseCX : canvas.width / 2;
    var cy = window._mouseCY != null ? window._mouseCY : canvas.height / 2;
    var s = 10 + elapsed * 20;
    var alpha = 1 - elapsed / 0.2;
    ctx.strokeStyle = "rgba(255,255,255," + alpha + ")";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - s, cy - s); ctx.lineTo(cx - s - 6, cy - s - 6);
    ctx.moveTo(cx + s, cy - s); ctx.lineTo(cx + s + 6, cy - s - 6);
    ctx.moveTo(cx - s, cy + s); ctx.lineTo(cx - s - 6, cy + s + 6);
    ctx.moveTo(cx + s, cy + s); ctx.lineTo(cx + s + 6, cy + s + 6);
    ctx.stroke();
  }

  function drawDamageNumbers() {
    var now = Date.now() / 1000;
    for (var i = damageNumbers.length - 1; i >= 0; i--) {
      var dn = damageNumbers[i];
      var age = now - dn.time;
      if (age > dn.life) { damageNumbers.splice(i, 1); continue; }
      var alpha = 1 - age / dn.life;
      ctx.fillStyle = "rgba(255, 200, 50, " + alpha + ")";
      ctx.font = "bold 16px Arial";
      ctx.textAlign = "center";
      ctx.fillText("-" + dn.damage, dn.x, dn.y - age * 40);
    }
  }

  function drawMinimap(viewer, visibleEnemies, myTeam) {
    if (!state || !state.map) return;
    var mw = state.map.width;
    var mh = state.map.height;
    var ms = minimapSize;
    var scale = ms / Math.max(mw, mh);
    var ox = canvas.width - ms - 12;
    var oy = canvas.height - ms - 12;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = "#111319";
    ctx.fillRect(ox, oy, ms, ms);
    ctx.strokeStyle = "#3a4150";
    ctx.lineWidth = 1;
    ctx.strokeRect(ox, oy, ms, ms);
    for (var wi = 0; wi < (state.walls || []).length; wi++) {
      var w = state.walls[wi];
      ctx.fillStyle = "#343c4a";
      ctx.fillRect(ox + w.x * scale, oy + w.y * scale, Math.max(2, w.w * scale), Math.max(2, w.h * scale));
    }
    for (var si in (state.sites || {})) {
      if (!state.sites.hasOwnProperty(si)) continue;
      var st = state.sites[si];
      ctx.strokeStyle = "#e2b93b";
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + st.x * scale, oy + st.y * scale, st.w * scale, st.h * scale);
    }
    for (var pi = 0; pi < state.players.length; pi++) {
      var pp = state.players[pi];
      if (!pp.alive) continue;
      if (pp.team !== myTeam && _visionActive && !visibleEnemies[pp.id]) continue;
      var vx = ox + pp.x * scale;
      var vy = oy + pp.y * scale;
      ctx.fillStyle = pp.team === "T" ? "#e45a4f" : "#4f9ee4";
      if (pp.id === (viewer && viewer.id)) {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(vx, vy, 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(vx - 1.5, vy - 1.5, 3, 3);
      }
    }
    if (state.bomb && state.bomb.planted) {
      ctx.fillStyle = "#ff4d4d";
      ctx.beginPath();
      ctx.arc(ox + state.bomb.x * scale, oy + state.bomb.y * scale, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.bomb && !state.bomb.carrierId && isPointInVision(state.bomb.x, state.bomb.y)) {
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.arc(ox + state.bomb.x * scale, oy + state.bomb.y * scale, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawScoreboardFull() {
    if (!state || !state.players) return;
    var rows = state.players.slice().sort(function (a, b) {
      return a.team.localeCompare(b.team) || b.kills - a.kills;
    });
    var bw = 320;
    var bh = 40 + rows.length * 20;
    var bx = (canvas.width - bw) / 2;
    var by = (canvas.height - bh) / 2;
    ctx.fillStyle = "rgba(13, 17, 24, 0.92)";
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = "#3a4150";
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px Arial";
    ctx.textAlign = "center";
    var title = (state.round.scores ? "T " + state.round.scores.T + " : " + state.round.scores.CT + " CT" : "") + "  " + t("round") + " " + state.round.roundNumber;
    ctx.fillText(title, canvas.width / 2, by + 24);
    ctx.font = "13px Arial";
    for (var i = 0; i < rows.length; i++) {
      var p = rows[i];
      ctx.fillStyle = p.team === "T" ? "#ffaaa4" : "#a8d3ff";
      ctx.textAlign = "left";
      ctx.fillText(p.name, bx + 12, by + 50 + i * 20);
      ctx.fillStyle = "#cbd5df";
      ctx.textAlign = "right";
      ctx.fillText(t("scoreKills") + ":" + p.kills + " " + t("scoreDeaths") + ":" + p.deaths, bx + bw - 12, by + 50 + i * 20);
    }
  }

  function drawHud(viewer) {
    var me = getMe();
    var round = state.round;

    // Cizim sirasinda HTML HUD'u guncelle
    updateGeminiHud(me, round);

    drawScoreboard();
    if (me) drawGrenadeHud(me);
  }

  function updateGeminiHud(me, round) {
    if (!round || !round.scores) return;
    // skor
    var tEl = document.getElementById("tScore");
    var ctEl = document.getElementById("ctScore");
    if (tEl) tEl.textContent = String(round.scores.T);
    if (ctEl) ctEl.textContent = String(round.scores.CT);

    // mobil skor/sure
    var stScores = document.querySelectorAll(".ts-score, .ts-score-ct");
    var scoresArr = [round.scores.T, round.scores.CT];
    for (var si = 0; si < stScores.length && si < scoresArr.length; si++) {
      stScores[si].textContent = String(scoresArr[si]);
    }
    // sure
    var timerEl = document.getElementById("timer");
    var mobileTimerEl = document.getElementById("mobileTimer");
    if (timerEl || mobileTimerEl) {
      var timerVal = round.freezeLeft > 0 ? round.freezeLeft : (round.timeLeft || 0);
      var m = Math.floor(timerVal / 60), s = timerVal % 60;
      var ts = (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
      if (timerEl) timerEl.textContent = ts;
      if (mobileTimerEl) mobileTimerEl.textContent = ts;
    }

    // raunt
    var rl = document.getElementById("roundLabel");
    var maxR = (state.adminSettings && state.adminSettings.maxRounds) || 13;
    if (rl) rl.textContent = t("roundLabel") + " " + round.roundNumber + "/" + maxR + " | " + (state.gameMode || "defuse").toUpperCase();

    if (me) {
      var hEl = document.getElementById("hudHealth");
      if (hEl) hEl.textContent = Math.round(me.health);
      var aEl = document.getElementById("hudArmor");
      if (aEl) aEl.textContent = Math.round(me.armor);
      var mEl = document.getElementById("hudMoney");
      if (mEl) mEl.textContent = "$" + me.money;
      var bmEl = document.getElementById("buyMenuMoney");
      if (bmEl) bmEl.textContent = "$" + me.money;
      var magEl = document.getElementById("hudMag");
      if (magEl) magEl.textContent = me.mag || 0;
      var resEl = document.getElementById("hudReserve");
      if (resEl) resEl.textContent = me.reserve || 0;
      var wnEl = document.getElementById("hudWeaponName");
      if (wnEl) wnEl.textContent = me.weapon || t("pistolName");

      var icEl = document.getElementById("weaponIcon");
      if (icEl) {
        var icons = { deagle:"fa-gun", smg:"fa-gun", shotgun:"fa-gun", rifle:"fa-gun", awp:"fa-crosshairs", pistol:"fa-gun" };
        icEl.className = "fa-solid " + (icons[me.weapon] || "fa-gun");
      }

      var kitEl = document.getElementById("hudKitIcon");
      if (kitEl) kitEl.classList.toggle("hidden", !me.hasDefuseKit);
      var bombEl = document.getElementById("hudBombIcon");
      if (bombEl) bombEl.classList.toggle("hidden", !me.hasBomb);

      var g = me.grenades || {};
      var gIds = ["grenade-smoke","grenade-flash","grenade-he","grenade-molotov"];
      var gKeys = ["smoke","flash","he","molotov"];
      for (var gi = 0; gi < gIds.length; gi++) {
        var gel = document.getElementById(gIds[gi]);
        if (gel) gel.textContent = t(gKeys[gi]) + ": " + (g[gKeys[gi]] || 0);
      }
    }

    // bomba progress
    var pc = document.getElementById("progressContainer");
    if (pc) {
      var bomb = state.bomb;
      if (bomb && (bomb.plantProgress > 0 || bomb.defuseProgress > 0)) {
        pc.classList.remove("hidden");
        var pb = document.getElementById("progressBar");
        var pl = document.getElementById("progressLabel");
        if (bomb.defuseProgress > 0) {
          if (pl) pl.textContent = t("bombDefusing");
          if (pb) pb.style.width = (bomb.defuseProgress * 100) + "%";
        } else {
          if (pl) pl.textContent = t("bombPlanted");
          if (pb) pb.style.width = (bomb.plantProgress * 100) + "%";
        }
      } else {
        pc.classList.add("hidden");
      }
    }

    // damage overlay
    var damageEl = document.getElementById("damageOverlay");
    if (damageEl && me) {
      if (damageIndicator && damageIndicator.amount > 0) {
        damageEl.style.opacity = String(damageIndicator.amount);
      } else {
        damageEl.style.opacity = "0";
      }
    }

    // flash overlay
    var flashEl = document.getElementById("flashOverlay");
    if (flashEl) {
      var cur = parseFloat(flashEl.style.opacity) || 0;
      if (me && me.flashed) {
        flashEl.style.opacity = "0.95";
      } else if (cur > 0) {
        flashEl.style.opacity = Math.max(0, cur - 0.05).toFixed(2);
      }
    }
  }

  function drawGrenadeHud(me) {
    if (!me) return;
    var g = me.grenades || {};
    ctx.fillStyle = "rgba(13,17,24,0.75)";
    ctx.fillRect(12, 560, 280, 22);
    ctx.font = "12px Arial";
    ctx.fillStyle = "#cbd5df";
    ctx.fillText(t("grenadeHint"), 18, 575);
    ctx.fillText(t("smoke") + ":" + (g.smoke || 0) + " " + t("flash") + ":" + (g.flash || 0) + " " + t("he") + ":" + (g.he || 0) + " " + t("molotov") + ":" + (g.molotov || 0), 420, 575);
  }

  function drawProgress(label, progress, color) {
    ctx.fillStyle = "rgba(13, 17, 24, 0.82)";
    ctx.fillRect(372, 16, 216, 54);
    ctx.fillStyle = "#ffffff";
    ctx.font = "15px Arial";
    ctx.textAlign = "center";
    ctx.fillText(label, 480, 38);
    ctx.fillStyle = "#343c4a";
    ctx.fillRect(390, 48, 180, 8);
    ctx.fillStyle = color;
    ctx.fillRect(390, 48, 180 * progress, 8);
  }

  function drawScoreboard() {
    var rows = state.players.slice().sort(function (a, b) {
      return a.team.localeCompare(b.team) || b.kills - a.kills;
    });
    ctx.fillStyle = "rgba(13, 17, 24, 0.72)";
    ctx.fillRect(760, 12, 188, 24 + rows.length * 18);
    ctx.font = "12px Arial";
    ctx.textAlign = "left";
    for (var i = 0; i < rows.length; i++) {
      var p = rows[i];
      ctx.fillStyle = p.team === "T" ? "#ffaaa4" : "#a8d3ff";
      ctx.fillText(p.team + " " + p.name + " " + p.kills + "/" + p.deaths, 772, 34 + i * 18);
    }
  }

  function drawCentered(text) {
    ctx.fillStyle = "#e8edf2";
    ctx.font = "22px Arial";
    ctx.textAlign = "center";
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  }

  function updatePanels(viewer) {
    if (!state) return;
    var round = state.round;
    if (round.roundNumber !== lastBuyPanelRound) {
      lastBuyPanelRound = round.roundNumber;
      buyPanelClosed = false;
    }
    var showBuy = (round.freezeLeft > 0 && round.state === "live" && getMe() && getMe().alive) ||
                  (gameMode === "practice" && getMe() && getMe().alive);
    if (!buyPanelClosed) buyPanel.classList.toggle("hidden", !showBuy);
    if (round.phase === "vote") {
      if (voteStartTime === 0) voteStartTime = Date.now() / 1000;
      var vtEl = document.getElementById("voteTimer");
      if (vtEl) {
        var remain = Math.max(0, 12 - Math.round(Date.now() / 1000 - voteStartTime));
        vtEl.textContent = String(remain);
      }
      if (maps.length) {
        var labels = votePanel.querySelectorAll(".vote-label");
        for (var i = 0; i < labels.length && i < maps.length; i++) {
          labels[i].textContent = maps[i].name;
        }
      }
    } else {
      voteStartTime = 0;
    }
    votePanel.classList.toggle("hidden", round.phase !== "vote");
    if (round.state === "ended" && !roundOverlayShown) {
      showRoundOverlay(round.winner, round.message);
      roundOverlayShown = true;
    }
    if (round.state === "live") { roundOverlay.classList.add("hidden"); roundOverlayShown = false; }
    if (round.matchWinner) {
      roundOverlay.classList.remove("hidden");
      roundOverlay.textContent = t("matchOver") + " " + round.matchWinner;
    }
  }

  function showRoundOverlay(winner, message) {
    roundOverlay.classList.remove("hidden");
    roundOverlay.textContent = (winner === "T" ? t("roundWinT") : t("roundWinCT")) + " - " + message;
    setTimeout(function () { roundOverlay.classList.add("hidden"); }, 4200);
  }

  function showRoundSummary() {
    if (!roundSummary || !roundSummary.players) return;
    var panel = document.getElementById("roundSummaryPanel");
    if (!panel) return;
    panel.classList.remove("hidden");
    var html = "<strong>" + t("roundSummary") + "</strong><div class='rs-list'>";
    roundSummary.players.sort(function (a, b) { return b.kills - a.kills; });
    for (var i = 0; i < roundSummary.players.length; i++) {
      var ps = roundSummary.players[i];
      html += "<div><span class='rs-ts'>" + escapeHtml(ps.team || "?") + "</span> " + escapeHtml(ps.name) + " - " + t("scoreKills") + ":" + ps.kills + " " + t("scoreDeaths") + ":" + ps.deaths + " " + t("damage") + ":" + ps.damage + "</div>";
    }
    html += "</div>";
    if (roundSummary.mvps && roundSummary.mvps.length) {
      html += "<div class='rs-mvps'>";
      for (var m = 0; m < roundSummary.mvps.length; m++) html += "<div>" + escapeHtml(roundSummary.mvps[m]) + "</div>";
      html += "</div>";
    }
    panel.innerHTML = html;
    setTimeout(function () { panel.classList.add("hidden"); }, 5000);
  }

  function updateKillFeedUI(feed) {
    if (!killFeedEl) return;
    killFeedEl.innerHTML = "";
    for (var i = 0; i < Math.min(5, feed.length); i++) {
      var k = feed[i];
      var div = document.createElement("div");
      div.textContent = k.killer + " -> " + k.victim + (k.reason ? " (" + k.reason + ")" : "");
      killFeedEl.appendChild(div);
    }
  }

  function appendChat(entry) {
    if (!chatLogEl) return;
    var div = document.createElement("div");
    div.textContent = (entry.teamOnly ? "[T] " : "") + entry.from + ": " + entry.text;
    chatLogEl.appendChild(div);
    chatLogEl.scrollTop = chatLogEl.scrollHeight;
    while (chatLogEl.children.length > 30) chatLogEl.removeChild(chatLogEl.firstChild);
  }

  function addParticles(x, y, color, count) {
    for (var i = 0; i < count && particles.length < maxParticles; i++) {
      particles.push({
        x: x, y: y,
        vx: (Math.random() - 0.5) * 80,
        vy: (Math.random() - 0.5) * 80,
        life: 0.4 + Math.random() * 0.3,
        color: color
      });
    }
  }

  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function drawParticle(p) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 3, 3);
    ctx.globalAlpha = 1;
  }

  function applyLanguage() {
    document.querySelectorAll("[data-tr]").forEach(function(el) {
      el.textContent = t(el.getAttribute("data-tr"));
    });
    document.querySelectorAll("[data-tr-placeholder]").forEach(function(el) {
      el.placeholder = t(el.getAttribute("data-tr-placeholder"));
    });
    var langBtn = document.getElementById("langToggle");
    if (langBtn) langBtn.textContent = LANG === "tr" ? "EN" : "TR";
    updateServerIpDisplay();
    if (state) updateLobbyUI();
    var me = getMe();
    if (me) {
      var g = me.grenades || {};
      var gIds = ["grenade-smoke","grenade-flash","grenade-he","grenade-molotov"];
      var gKeys = ["smoke","flash","he","molotov"];
      for (var gi = 0; gi < gIds.length; gi++) {
        var gel = document.getElementById(gIds[gi]);
        if (gel) gel.textContent = t(gKeys[gi]) + ": " + (g[gKeys[gi]] || 0);
      }
    }
    try { localStorage.setItem("lang", LANG); } catch(e) {}
  }

  function initAudio() {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {}
  }

  var WEAPON_SOUNDS = {
    pistol: 180, deagle: 220, smg: 320, shotgun: 100, rifle: 280, awp: 400
  };

  function playSound(type) {
    if (!audioCtx) return;
    var now = audioCtx.currentTime;
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    var freq = 440;
    var dur = 0.12;
    var vol = 0.04;
    if (WEAPON_SOUNDS[type]) { freq = WEAPON_SOUNDS[type]; dur = 0.1; }
    else if (type === "kill") { freq = 520; dur = 0.2; }
    else if (type === "win") { freq = 660; dur = 0.3; vol = 0.06; }
    else if (type === "lose") { freq = 220; dur = 0.25; }
    else if (type === "plant") { freq = 300; dur = 0.3; }
    else if (type === "buy") { freq = 800; dur = 0.08; vol = 0.03; }
    else if (type === "headshot") { freq = 900; dur = 0.15; }
    else if (type === "reload") { freq = 500; dur = 0.05; vol = 0.02; }
    osc.frequency.value = freq;
    osc.type = "square";
    gain.gain.value = vol;
    osc.start(now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.stop(now + dur);
  }

  canvas.addEventListener("mousedown", function () {
    var me = getMe();
    var weaponName = (me && me.weapon) || "pistol";
    playSound(WEAPON_SOUNDS[weaponName] ? weaponName : "pistol");
  });

  function buildVoteGrid() {
    var grid = document.getElementById("voteGrid");
    if (!grid || !maps.length) return;
    grid.innerHTML = "";
    for (var i = 0; i < maps.length; i++) {
      var btn = document.createElement("button");
      btn.setAttribute("data-vote", i);
      btn.innerHTML = '<span class="vote-label">' + maps[i].name + '</span>';
      btn.onclick = (function (idx) {
        return function () { send({ type: "vote", mapIndex: idx }); };
      })(i);
      grid.appendChild(btn);
    }
  }

})();