const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const os = require("os");

let PORT = process.env.PORT || 3000;
const PUBLIC_HOST = process.env.PUBLIC_HOST || "";  // manuel public IP/domain
const SERVER_PASS = process.env.SERVER_PASS || process.env.GAME_PASSWORD || "";
const PUBLIC_DIR = path.join(__dirname, "public");
let SERVER_NAME = process.env.SERVER_NAME || "LAN Defuse 2D";
let SERVER_PUBLIC = true;

// 10-digit numeric unique server ID
const SERVER_ID = String(Math.floor(1000000000 + Math.random() * 9000000000));

// Store servers for public listing
const publicServerList = [];
const TICK_RATE = 30;
const PLAYER_SPEED = 175;
const WALK_SPEED = 95;
const CROUCH_SPEED = 50;
const RADIUS_STAND = 13;
const RADIUS_CROUCH = 9;
const MAX_HEALTH = 100;
const MAX_ARMOR = 100;
const ROUND_TIME = 115;
const BUY_FREEZE = 12;
const PLANT_TIME = 3.5;
const DEFUSE_TIME = 5;
const DEFUSE_KIT_TIME = 2.5;
const BOMB_TIME = 40;
const MAX_ROUNDS = 13;
const OT_ROUNDS = 6;
const START_MONEY = 800;
const FOV_HALF = Math.PI / 8;
const VISION_RANGE = 450;
const VISION_CLOSE_RANGE = 100;
const SHARED_VISION_RANGE = 550;

const WEAPONS = {
  pistol: { id: "pistol", name: "Tabanca", price: 0, damage: 26, headMult: 2.2, reload: 1.4, fireRate: 0.28, mag: 12, reserve: 48, range: 360, spread: 0.05, pellets: 1, skinColor: "#94a3b8" },
  rifle: { id: "rifle", name: "Tufek", price: 2700, damage: 30, headMult: 2, reload: 2.3, fireRate: 0.095, mag: 30, reserve: 90, range: 470, spread: 0.07, pellets: 1, skinColor: "#4f9ee4" },
  shotgun: { id: "shotgun", name: "Pompali", price: 1800, damage: 14, headMult: 1.4, reload: 2.6, fireRate: 0.85, mag: 7, reserve: 28, range: 210, spread: 0.28, pellets: 6, skinColor: "#e45a4f" },
  awp: { id: "awp", name: "Keskin", price: 4750, damage: 95, headMult: 2.5, reload: 3.4, fireRate: 1.15, mag: 5, reserve: 15, range: 580, spread: 0.012, pellets: 1, skinColor: "#facc15" },
  smg: { id: "smg", name: "Makine", price: 1400, damage: 20, headMult: 1.8, reload: 1.8, fireRate: 0.07, mag: 35, reserve: 105, range: 320, spread: 0.12, pellets: 1, skinColor: "#60a5fa" },
  deagle: { id: "deagle", name: "Kobra", price: 800, damage: 45, headMult: 2.8, reload: 1.8, fireRate: 0.5, mag: 7, reserve: 21, range: 400, spread: 0.03, pellets: 1, skinColor: "#fbbf24" }
};

const SHOP = {
  armor: { price: 650, armor: 100 },
  kit: { price: 400 },
  smoke: { price: 300, type: "smoke" },
  flash: { price: 200, type: "flash" },
  he: { price: 300, type: "he" },
  molotov: { price: 400, type: "molotov" }
};

const MAPS = [
  {
    id: "fabrika",
    name: "Fabrika",
    width: 960,
    height: 640,
    walls: [
      { x: 220, y: 90, w: 80, h: 220 },
      { x: 410, y: 0, w: 70, h: 170 },
      { x: 410, y: 470, w: 70, h: 170 },
      { x: 650, y: 330, w: 90, h: 220 },
      { x: 760, y: 80, w: 70, h: 190 },
      { x: 120, y: 430, w: 190, h: 65 },
      { x: 535, y: 250, w: 125, h: 65 }
    ],
    doors: [{ x: 480, y: 250, w: 12, h: 65, open: false }],
    sites: {
      A: { x: 120, y: 80, w: 110, h: 110 },
      B: { x: 770, y: 420, w: 125, h: 125 }
    },
    spawns: {
      T: [{ x: 90, y: 520 }, { x: 150, y: 560 }, { x: 210, y: 520 }, { x: 90, y: 580 }, { x: 170, y: 590 }],
      CT: [{ x: 855, y: 70 }, { x: 795, y: 70 }, { x: 855, y: 150 }, { x: 890, y: 70 }, { x: 890, y: 200 }]
    }
  },
  {
    id: "ofis",
    name: "Ofis",
    width: 960,
    height: 640,
    walls: [
      { x: 0, y: 280, w: 320, h: 50 },
      { x: 640, y: 280, w: 320, h: 50 },
      { x: 300, y: 0, w: 50, h: 200 },
      { x: 610, y: 440, w: 50, h: 200 },
      { x: 430, y: 120, w: 100, h: 50 },
      { x: 430, y: 470, w: 100, h: 50 },
      { x: 180, y: 380, w: 80, h: 140 },
      { x: 700, y: 120, w: 80, h: 140 }
    ],
    doors: [{ x: 455, y: 280, w: 50, h: 12, open: false }],
    sites: {
      A: { x: 720, y: 40, w: 120, h: 100 },
      B: { x: 80, y: 480, w: 120, h: 110 }
    },
    spawns: {
      T: [{ x: 40, y: 40 }, { x: 100, y: 40 }, { x: 160, y: 40 }, { x: 60, y: 100 }, { x: 120, y: 100 }],
      CT: [{ x: 880, y: 500 }, { x: 820, y: 500 }, { x: 760, y: 500 }, { x: 880, y: 560 }, { x: 820, y: 560 }]
    }
  },
  {
    id: "avlu",
    name: "Avlu",
    width: 960,
    height: 640,
    walls: [
      { x: 140, y: 140, w: 680, h: 40 },
      { x: 140, y: 460, w: 680, h: 40 },
      { x: 140, y: 180, w: 40, h: 280 },
      { x: 780, y: 180, w: 40, h: 280 },
      { x: 350, y: 250, w: 260, h: 40 },
      { x: 350, y: 350, w: 260, h: 40 }
    ],
    doors: [{ x: 460, y: 290, w: 40, h: 70, open: false }],
    sites: {
      A: { x: 200, y: 220, w: 100, h: 100 },
      B: { x: 660, y: 220, w: 100, h: 100 }
    },
    spawns: {
      T: [{ x: 60, y: 300 }, { x: 60, y: 360 }, { x: 60, y: 420 }, { x: 100, y: 330 }, { x: 100, y: 390 }],
      CT: [{ x: 900, y: 300 }, { x: 900, y: 360 }, { x: 900, y: 420 }, { x: 860, y: 330 }, { x: 860, y: 390 }]
    }
  },
  {
    id: "depo",
    name: "Depo",
    width: 960,
    height: 640,
    walls: [
      { x: 100, y: 100, w: 760, h: 30 },
      { x: 100, y: 510, w: 760, h: 30 },
      { x: 100, y: 130, w: 30, h: 380 },
      { x: 830, y: 130, w: 30, h: 380 },
      { x: 230, y: 220, w: 100, h: 30 },
      { x: 630, y: 220, w: 100, h: 30 },
      { x: 230, y: 390, w: 100, h: 30 },
      { x: 630, y: 390, w: 100, h: 30 },
      { x: 460, y: 130, w: 40, h: 120 },
      { x: 460, y: 390, w: 40, h: 120 }
    ],
    doors: [
      { x: 460, y: 280, w: 40, h: 80, open: false }
    ],
    sites: {
      A: { x: 130, y: 160, w: 110, h: 110 },
      B: { x: 720, y: 370, w: 110, h: 110 }
    },
    spawns: {
      T: [{ x: 160, y: 170 }, { x: 240, y: 170 }, { x: 160, y: 300 }, { x: 240, y: 300 }, { x: 320, y: 170 }],
      CT: [{ x: 680, y: 170 }, { x: 760, y: 170 }, { x: 680, y: 300 }, { x: 760, y: 300 }, { x: 680, y: 460 }]
    }
  },
  {
    id: "kampus",
    name: "Kampus",
    width: 1600,
    height: 1200,
    walls: [
      // Outer walls (thick)
      { x: 0, y: 0, w: 1600, h: 30 },
      { x: 0, y: 0, w: 30, h: 1200 },
      { x: 0, y: 1170, w: 1600, h: 30 },
      { x: 1570, y: 0, w: 30, h: 1200 },
      // Main building (left side)
      { x: 120, y: 120, w: 500, h: 30 },
      { x: 120, y: 120, w: 30, h: 300 },
      { x: 590, y: 120, w: 30, h: 300 },
      { x: 120, y: 390, w: 500, h: 30 },
      // Main building internal walls
      { x: 250, y: 200, w: 30, h: 150 },
      { x: 420, y: 150, w: 30, h: 100 },
      { x: 350, y: 290, w: 100, h: 30 },
      // Right building
      { x: 1000, y: 120, w: 480, h: 30 },
      { x: 1000, y: 120, w: 30, h: 350 },
      { x: 1450, y: 120, w: 30, h: 350 },
      { x: 1000, y: 440, w: 480, h: 30 },
      // Right building internal
      { x: 1120, y: 200, w: 30, h: 150 },
      { x: 1300, y: 200, w: 30, h: 150 },
      { x: 1150, y: 330, w: 120, h: 30 },
      // Bottom-left complex
      { x: 120, y: 750, w: 400, h: 30 },
      { x: 120, y: 750, w: 30, h: 300 },
      { x: 490, y: 750, w: 30, h: 300 },
      { x: 120, y: 1020, w: 400, h: 30 },
      // Bottom-left internal
      { x: 250, y: 830, w: 30, h: 120 },
      { x: 320, y: 900, w: 100, h: 30 },
      // Bottom-right
      { x: 1000, y: 800, w: 480, h: 30 },
      { x: 1000, y: 800, w: 30, h: 280 },
      { x: 1450, y: 800, w: 30, h: 280 },
      { x: 1000, y: 1050, w: 480, h: 30 },
      // Center walls
      { x: 650, y: 500, w: 300, h: 30 },
      { x: 650, y: 670, w: 300, h: 30 },
      { x: 780, y: 530, w: 30, h: 140 },
      // Center obstacles
      { x: 700, y: 580, w: 60, h: 60 },
      // Pathways / cover
      { x: 680, y: 350, w: 30, h: 100 },
      { x: 890, y: 650, w: 30, h: 100 },
      // Extra cover points
      { x: 350, y: 550, w: 80, h: 30 },
      { x: 1100, y: 560, w: 80, h: 30 }
    ],
    doors: [
      { x: 290, y: 390, w: 80, h: 12, open: false },
      { x: 1180, y: 440, w: 80, h: 12, open: false },
      { x: 720, y: 500, w: 80, h: 12, open: false }
    ],
    sites: {
      A: { x: 200, y: 170, w: 130, h: 120 },
      B: { x: 1200, y: 830, w: 130, h: 120 }
    },
    spawns: {
      T: [{ x: 730, y: 1100 }, { x: 800, y: 1100 }, { x: 870, y: 1100 }, { x: 730, y: 1130 }, { x: 800, y: 1130 }],
      CT: [{ x: 730, y: 50 }, { x: 800, y: 50 }, { x: 870, y: 50 }, { x: 730, y: 80 }, { x: 800, y: 80 }]
    }
  },
  {
    id: "terminal",
    name: "Terminal",
    width: 1600,
    height: 1200,
    walls: [
      { x: 0, y: 0, w: 1600, h: 20 }, { x: 0, y: 0, w: 20, h: 1200 }, { x: 0, y: 1180, w: 1600, h: 20 }, { x: 1580, y: 0, w: 20, h: 1200 },
      { x: 200, y: 100, w: 1200, h: 20 }, { x: 200, y: 1080, w: 1200, h: 20 },
      { x: 200, y: 120, w: 20, h: 960 }, { x: 1380, y: 120, w: 20, h: 960 },
      { x: 400, y: 300, w: 800, h: 20 }, { x: 400, y: 880, w: 800, h: 20 },
      { x: 400, y: 320, w: 20, h: 560 }, { x: 1180, y: 320, w: 20, h: 560 },
      { x: 600, y: 450, w: 400, h: 20 }, { x: 600, y: 730, w: 400, h: 20 },
      { x: 600, y: 470, w: 20, h: 260 }, { x: 980, y: 470, w: 20, h: 260 },
      { x: 700, y: 560, w: 200, h: 20 }, { x: 700, y: 620, w: 200, h: 20 },
      { x: 60, y: 500, w: 100, h: 200 }, { x: 1440, y: 500, w: 100, h: 200 }
    ],
    doors: [{ x: 790, y: 560, w: 20, h: 60, open: false }],
    sites: { A: { x: 250, y: 180, w: 120, h: 100 }, B: { x: 1230, y: 920, w: 120, h: 100 } },
    spawns: { T: [{ x: 80, y: 80 }, { x: 150, y: 80 }, { x: 80, y: 150 }, { x: 150, y: 150 }, { x: 100, y: 1120 }], CT: [{ x: 1520, y: 80 }, { x: 1450, y: 80 }, { x: 1520, y: 150 }, { x: 1450, y: 150 }, { x: 1500, y: 1120 }] }
  },
  {
    id: "insaat",
    name: "Insaat",
    width: 1600,
    height: 1200,
    walls: [
      { x: 0, y: 0, w: 1600, h: 20 }, { x: 0, y: 0, w: 20, h: 1200 }, { x: 0, y: 1180, w: 1600, h: 20 }, { x: 1580, y: 0, w: 20, h: 1200 },
      { x: 100, y: 200, w: 400, h: 30 }, { x: 100, y: 200, w: 30, h: 400 },
      { x: 470, y: 200, w: 30, h: 400 }, { x: 100, y: 570, w: 400, h: 30 },
      { x: 1100, y: 200, w: 400, h: 30 }, { x: 1100, y: 200, w: 30, h: 400 },
      { x: 1470, y: 200, w: 30, h: 400 }, { x: 1100, y: 570, w: 400, h: 30 },
      { x: 600, y: 100, w: 30, h: 1000 }, { x: 970, y: 100, w: 30, h: 1000 },
      { x: 300, y: 700, w: 300, h: 30 }, { x: 1000, y: 700, w: 300, h: 30 },
      { x: 700, y: 400, w: 200, h: 30 }, { x: 700, y: 770, w: 200, h: 30 },
      { x: 200, y: 950, w: 1200, h: 30 }
    ],
    doors: [{ x: 750, y: 400, w: 30, h: 80, open: false }, { x: 750, y: 770, w: 30, h: 80, open: false }],
    sites: { A: { x: 150, y: 260, w: 100, h: 100 }, B: { x: 1350, y: 840, w: 100, h: 100 } },
    spawns: { T: [{ x: 1600 / 2, y: 80 }, { x: 1600 / 2 - 60, y: 80 }, { x: 1600 / 2 + 60, y: 80 }, { x: 1600 / 2, y: 130 }, { x: 1600 / 2 - 60, y: 130 }], CT: [{ x: 1600 / 2, y: 1120 }, { x: 1600 / 2 - 60, y: 1120 }, { x: 1600 / 2 + 60, y: 1120 }, { x: 1600 / 2, y: 1070 }, { x: 1600 / 2 - 60, y: 1070 }] }
  },
  {
    id: "labirent",
    name: "Labirent",
    width: 1400,
    height: 1000,
    walls: [
      { x: 0, y: 0, w: 1400, h: 20 }, { x: 0, y: 0, w: 20, h: 1000 }, { x: 0, y: 980, w: 1400, h: 20 }, { x: 1380, y: 0, w: 20, h: 1000 },
      { x: 200, y: 100, w: 20, h: 300 }, { x: 200, y: 600, w: 20, h: 300 },
      { x: 400, y: 300, w: 20, h: 400 }, { x: 600, y: 100, w: 20, h: 300 },
      { x: 600, y: 600, w: 20, h: 300 }, { x: 800, y: 300, w: 20, h: 400 },
      { x: 1000, y: 100, w: 20, h: 300 }, { x: 1000, y: 600, w: 20, h: 300 },
      { x: 1200, y: 300, w: 20, h: 400 },
      { x: 300, y: 200, w: 200, h: 20 }, { x: 500, y: 500, w: 200, h: 20 },
      { x: 700, y: 200, w: 200, h: 20 }, { x: 900, y: 500, w: 200, h: 20 },
      { x: 1100, y: 200, w: 200, h: 20 },
      { x: 300, y: 700, w: 200, h: 20 }, { x: 500, y: 400, w: 200, h: 20 },
      { x: 700, y: 700, w: 200, h: 20 }, { x: 900, y: 400, w: 200, h: 20 },
      { x: 100, y: 450, w: 60, h: 100 }, { x: 1240, y: 450, w: 60, h: 100 }
    ],
    doors: [],
    sites: { A: { x: 120, y: 120, w: 100, h: 100 }, B: { x: 1180, y: 780, w: 100, h: 100 } },
    spawns: { T: [{ x: 100, y: 900 }, { x: 160, y: 900 }, { x: 100, y: 940 }, { x: 160, y: 940 }, { x: 220, y: 900 }], CT: [{ x: 1300, y: 80 }, { x: 1240, y: 80 }, { x: 1300, y: 120 }, { x: 1240, y: 120 }, { x: 1180, y: 80 }] }
  },
  {
    id: "arena",
    name: "Arena",
    width: 1200,
    height: 900,
    walls: [
      { x: 0, y: 0, w: 1200, h: 20 }, { x: 0, y: 0, w: 20, h: 900 }, { x: 0, y: 880, w: 1200, h: 20 }, { x: 1180, y: 0, w: 20, h: 900 },
      { x: 200, y: 150, w: 40, h: 40 }, { x: 400, y: 100, w: 40, h: 40 },
      { x: 600, y: 150, w: 40, h: 40 }, { x: 800, y: 100, w: 40, h: 40 },
      { x: 1000, y: 150, w: 40, h: 40 },
      { x: 100, y: 350, w: 40, h: 40 }, { x: 300, y: 400, w: 40, h: 40 },
      { x: 500, y: 350, w: 40, h: 40 }, { x: 700, y: 400, w: 40, h: 40 },
      { x: 900, y: 350, w: 40, h: 40 }, { x: 1060, y: 400, w: 40, h: 40 },
      { x: 200, y: 600, w: 40, h: 40 }, { x: 400, y: 650, w: 40, h: 40 },
      { x: 600, y: 600, w: 40, h: 40 }, { x: 800, y: 650, w: 40, h: 40 },
      { x: 1000, y: 600, w: 40, h: 40 },
      { x: 100, y: 800, w: 100, h: 20 }, { x: 1000, y: 800, w: 100, h: 20 },
      { x: 540, y: 400, w: 120, h: 20 }, { x: 540, y: 480, w: 120, h: 20 },
      { x: 580, y: 420, w: 40, h: 60 }
    ],
    doors: [],
    sites: { A: { x: 80, y: 80, w: 100, h: 100 }, B: { x: 1020, y: 720, w: 100, h: 100 } },
    spawns: { T: [{ x: 100, y: 820 }, { x: 160, y: 820 }, { x: 100, y: 850 }, { x: 160, y: 850 }, { x: 220, y: 820 }], CT: [{ x: 1100, y: 80 }, { x: 1040, y: 80 }, { x: 1100, y: 110 }, { x: 1040, y: 110 }, { x: 980, y: 80 }] }
  },
  {
    id: "ulusal",
    name: "Ulusal",
    width: 2000,
    height: 1500,
    walls: [
      { x: 0, y: 0, w: 2000, h: 20 }, { x: 0, y: 0, w: 20, h: 1500 }, { x: 0, y: 1480, w: 2000, h: 20 }, { x: 1980, y: 0, w: 20, h: 1500 },
      // Downtown block
      { x: 300, y: 150, w: 600, h: 25 }, { x: 300, y: 150, w: 25, h: 400 },
      { x: 875, y: 150, w: 25, h: 400 }, { x: 300, y: 525, w: 460, h: 25 }, { x: 820, y: 525, w: 80, h: 25 },
      { x: 450, y: 250, w: 25, h: 200 }, { x: 650, y: 250, w: 25, h: 200 },
      // Shopping center
      { x: 1100, y: 150, w: 500, h: 25 }, { x: 1100, y: 150, w: 25, h: 350 },
      { x: 1575, y: 150, w: 25, h: 350 }, { x: 1100, y: 475, w: 120, h: 25 }, { x: 1280, y: 475, w: 320, h: 25 },
      { x: 1250, y: 250, w: 25, h: 150 }, { x: 1400, y: 250, w: 25, h: 150 },
      // Industrial zone
      { x: 200, y: 750, w: 260, h: 25 }, { x: 520, y: 750, w: 80, h: 25 }, { x: 200, y: 750, w: 25, h: 400 },
      { x: 575, y: 750, w: 25, h: 400 }, { x: 200, y: 1125, w: 400, h: 25 },
      { x: 350, y: 850, w: 25, h: 200 }, { x: 450, y: 950, w: 80, h: 25 },
      // Residential
      { x: 1000, y: 750, w: 480, h: 25 }, { x: 1540, y: 750, w: 60, h: 25 }, { x: 1000, y: 750, w: 25, h: 400 },
      { x: 1575, y: 750, w: 25, h: 400 }, { x: 1000, y: 1125, w: 600, h: 25 },
      { x: 1150, y: 850, w: 25, h: 200 }, { x: 1400, y: 850, w: 25, h: 200 },
      // Park
      { x: 700, y: 600, w: 60, h: 25 }, { x: 820, y: 600, w: 280, h: 25 }, { x: 700, y: 875, w: 400, h: 25 },
      { x: 700, y: 625, w: 25, h: 250 }, { x: 1075, y: 625, w: 25, h: 250 },
      // Center square
      { x: 880, y: 620, w: 40, h: 40 }, { x: 1080, y: 620, w: 40, h: 40 },
      { x: 880, y: 840, w: 40, h: 40 }, { x: 1080, y: 840, w: 40, h: 40 },
      // Extra cover
      { x: 600, y: 350, w: 80, h: 25 }, { x: 1300, y: 350, w: 80, h: 25 },
      { x: 500, y: 1200, w: 80, h: 25 }, { x: 1400, y: 1200, w: 80, h: 25 }
    ],
    doors: [
      { x: 760, y: 525, w: 60, h: 25, open: false },
      { x: 1220, y: 475, w: 60, h: 25, open: false },
      { x: 460, y: 750, w: 60, h: 25, open: false },
      { x: 1480, y: 750, w: 60, h: 25, open: false }
    ],
    sites: { A: { x: 350, y: 200, w: 140, h: 120 }, B: { x: 1250, y: 950, w: 140, h: 120 } },
    spawns: {
      T: [{ x: 150, y: 80 }, { x: 250, y: 80 }, { x: 150, y: 130 }, { x: 250, y: 130 }, { x: 80, y: 250 }],
      CT: [{ x: 1850, y: 1420 }, { x: 1750, y: 1420 }, { x: 1850, y: 1370 }, { x: 1750, y: 1370 }, { x: 1920, y: 1300 }]
    }
  }
];

const GAME_MODES = ["defuse", "deathmatch", "practice"];
let gameMode = "defuse";

const ADMIN_SETTINGS = {
  roundTime: ROUND_TIME,
  maxMoney: 16000,
  startMoney: START_MONEY,
  maxRounds: MAX_ROUNDS,
  botCount: 1,
  botDifficulty: 1,
  friendlyFire: false
};

let roundSummary = { damage: {}, mvps: [] };

const clients = new Map();
const bots = new Map();
let nextId = 1;
let nextBotId = -1;
let round = null;
let match = null;
let _roundTimer = null;
function clearRoundTimer() { if (_roundTimer) { clearTimeout(_roundTimer); _roundTimer = null; } }
let currentMap = null;
let mapIndex = 0;
let hostId = null;
let publicIp = "";
let killFeed = [];
let chatLog = [];
let groundWeapons = [];
let projectiles = [];
let smokes = [];
let fires = [];
let botCount = 1;
let botDifficulty = 1;

function getMap() {
  return MAPS[mapIndex] || MAPS[0];
}

function loadMap(index) {
  mapIndex = ((index % MAPS.length) + MAPS.length) % MAPS.length;
  currentMap = JSON.parse(JSON.stringify(getMap()));
  for (const door of currentMap.doors) door.open = false;
}

loadMap(0);

function serveStatic(req, res) {
  const requestPath = req.url === "/" ? "/index.html" : decodeURIComponent(req.url.split("?")[0]);
  const filePath = path.normalize(path.join(PUBLIC_DIR, requestPath));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  // Public server list endpoint
    if (requestPath === "/api/servers") {
    var list = publicServerList;
    if (SERVER_PUBLIC) {
      list = list.concat([{
        id: SERVER_ID,
        name: SERVER_NAME,
        hasPassword: !!SERVER_PASS,
        playerCount: clients.size,
        maxPlayers: 10,
        host: req.headers.host || "localhost:" + PORT,
        isPublic: true
      }]);
    }
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(list));
    return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const types = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8" };
    res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream" });
    res.end(data);
  });
}

const server = http.createServer(serveStatic);

server.on("upgrade", (req, socket) => {
  if (req.headers.upgrade !== "websocket") {
    socket.destroy();
    return;
  }
  const accept = crypto.createHash("sha1").update(req.headers["sec-websocket-key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
  socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n");
  addClient(socket);
});

function addClient(socket) {
  const id = nextId++;
  if (!hostId) hostId = id;
  const team = chooseTeam();
  const isLocalhost = socket.remoteAddress === "127.0.0.1" || socket.remoteAddress === "::1" || socket.remoteAddress === "::ffff:127.0.0.1";
  const client = {
    id,
    socket,
    name: "Oyuncu" + id,
    team,
    input: {},
    connected: true,
    authenticated: !SERVER_PASS,
    ready: false,
    pingSent: 0,
    ping: 0,
    player: createPlayer(id, team, teamCount(team)),
    isHost: id === hostId,
    isServerAdmin: isLocalhost
  };
  clients.set(id, client);
  socket.on("data", data => handleSocketData(client, data));
  socket.on("close", () => {
    clients.delete(id);
    if (hostId === id) hostId = clients.size ? Math.min(...clients.keys()) : null;
    for (const c of clients.values()) c.isHost = c.id === hostId;
    syncBots();
  });
  socket.on("error", () => {
    clients.delete(id);
    syncBots();
  });
  const lanIps = getLanIps();
  send(client, { type: "hello", id, team, needPassword: !!SERVER_PASS, passwordOptional: !SERVER_PASS, serverName: SERVER_NAME, serverId: SERVER_ID, maps: MAPS.map(m => ({ id: m.id, name: m.name })), botCount: botCount, botDifficulty: botDifficulty, gameMode: gameMode, adminSettings: ADMIN_SETTINGS, serverIps: lanIps, publicIp: publicIp, port: PORT, isServerAdmin: isLocalhost, hostId: hostId });
  initMatch();
  syncBots();
}

function initMatch() {
  if (match && match.phase !== "ended") return;
  match = {
    phase: "menu",
    roundNumber: 0,
    scores: { T: 0, CT: 0 },
    half: 1,
    overtime: false,
    sidesSwapped: false,
    vote: {},
    winner: "",
    deathmatchKills: {},
    startTime: Date.now() / 1000,
    duration: 300,
    hostReady: false
  };
  roundSummary = { damage: {}, mvps: [] };
}

function hostStartGame(skipVote) {
  if (!match || match.phase !== "menu") return;
  match.phase = gameMode === "practice" ? "live" : (skipVote ? "live" : "lobby");
  if (gameMode === "practice") {
    startRound("Antrenman basladi");
  } else if (skipVote) {
    startRound("Mac basladi");
  } else {
    broadcast({ type: "state", ...buildLobbyStateData() });
    beginMapVote();
  }
}

function chooseTeam() {
  return humanTeamCount("T") <= humanTeamCount("CT") ? "T" : "CT";
}

function teamCount(team) {
  let count = 0;
  for (const a of allActors()) if (a.team === team) count++;
  return count;
}

function humanTeamCount(team) {
  let count = 0;
  for (const c of clients.values()) if (c.team === team) count++;
  return count;
}

function allActors() {
  return [...clients.values(), ...bots.values()];
}

function weaponState(id) {
  const w = WEAPONS[id];
  return { id: w.id, mag: w.mag, reserve: w.reserve };
}

function createPlayer(id, team, index) {
  const spawnList = currentMap.spawns[team];
  const spawn = spawnList[index % spawnList.length];
  return {
    id,
    team,
    x: spawn.x,
    y: spawn.y,
    angle: 0,
    health: MAX_HEALTH,
    armor: 0,
    alive: true,
    radius: 13,
    crouching: false,
    reload: 0,
    kills: 0,
    deaths: 0,
    hasBomb: false,
    hasDefuseKit: false,
    money: START_MONEY,
    weapon: weaponState("pistol"),
    primary: null,
    grenades: { smoke: 0, flash: 0, he: 0, molotov: 0 },
    flashedUntil: 0,
    walk: false
  };
}

function handleSocketData(client, data) {
  client._packetCount = (client._packetCount || 0) + data.length;
  if (client._packetCount > 65536) { client._frameBuffer = Buffer.from(data); return; }
  client._frameBuffer = client._frameBuffer ? Buffer.concat([client._frameBuffer, data]) : data;
  const result = decodeFrames(client._frameBuffer);
  client._frameBuffer = result.remainder;
  for (const message of result.messages) {
    try {
      const packet = JSON.parse(message);
      if (packet.type === "auth") {
        client.authenticated = !SERVER_PASS || packet.password === SERVER_PASS;
        send(client, { type: "authResult", ok: client.authenticated });
        continue;
      }
      if (!client.authenticated && SERVER_PASS) continue;
      if (packet.type === "ping") {
        send(client, { type: "pong", t: packet.t });
        continue;
      }
      if (packet.type === "input") client.input = packet.input || {};
      if (packet.type === "name") client.name = String(packet.name || "").slice(0, 14) || client.name;
      if (packet.type === "team" && (packet.team === "T" || packet.team === "CT")) switchTeam(client, packet.team);
      if (packet.type === "ready") {
        client.ready = !!packet.ready;
        checkLobbyStart();
      }
      if (packet.type === "buy") handleBuy(client, packet);
      if (packet.type === "drop") dropWeapon(client);
      if (packet.type === "restart" && client.isServerAdmin) forceStartRound("Host restart");
      if (packet.type === "backToMenu" && (client.isServerAdmin || client.isHost)) {
        clearRoundTimer(); match = null;
        round = null;
        killFeed = [];
        chatLog = [];
        groundWeapons = [];
        projectiles = [];
        smokes = [];
        fires = [];
        initMatch();
      }
      if (packet.type === "balance" && (client.isHost || client.isServerAdmin)) autoBalanceTeams();
      if (packet.type === "bots" && (client.isServerAdmin || client.isHost)) {
        botCount = clamp(Number(packet.count) || 0, 0, 8);
        botDifficulty = clamp(Number(packet.difficulty) || 1, 1, 3);
        ADMIN_SETTINGS.botCount = botCount;
        ADMIN_SETTINGS.botDifficulty = botDifficulty;
        syncBots();
      }
      if (packet.type === "settings" && client.isServerAdmin) {
        if (packet.roundTime != null) ADMIN_SETTINGS.roundTime = clamp(packet.roundTime, 30, 600);
        if (packet.maxMoney != null) ADMIN_SETTINGS.maxMoney = clamp(packet.maxMoney, 1000, 999999);
        if (packet.startMoney != null) ADMIN_SETTINGS.startMoney = clamp(packet.startMoney, 0, ADMIN_SETTINGS.maxMoney);
        if (packet.maxRounds != null) ADMIN_SETTINGS.maxRounds = clamp(packet.maxRounds, 1, 30);
        if (packet.friendlyFire != null) ADMIN_SETTINGS.friendlyFire = !!packet.friendlyFire;
        clearRoundTimer(); match = null;
        round = null;
        killFeed = [];
        chatLog = [];
        groundWeapons = [];
        projectiles = [];
        smokes = [];
        fires = [];
        initMatch();
        broadcast({ type: "settingsUpdated", settings: ADMIN_SETTINGS });
      }
      if (packet.type === "gameMode" && (client.isServerAdmin || client.isHost)) {
        const mode = packet.mode;
        if (GAME_MODES.includes(mode)) {
          gameMode = mode;
          clearRoundTimer(); match = null;
          round = null;
          killFeed = [];
          chatLog = [];
          groundWeapons = [];
          projectiles = [];
          smokes = [];
          fires = [];
          initMatch();
          broadcast({ type: "modeChanged", mode: gameMode, phase: "menu" });
        }
      }
      if (packet.type === "setName" && (client.isServerAdmin || client.isHost)) {
        SERVER_NAME = String(packet.name || "").slice(0, 30) || "LAN Defuse 2D";
        broadcast({ type: "serverNameChanged", name: SERVER_NAME });
      }
      if (packet.type === "setPublic" && client.isServerAdmin) {
        SERVER_PUBLIC = !!packet.isPublic;
      }
      if (packet.type === "enterLobby" && client.isHost) {
        if (match && match.phase === "menu") {
          match.phase = "lobby";
          broadcast({ type: "state", ...buildLobbyStateData() });
        }
      }
      if (packet.type === "startGame" && client.isHost) {
        var mapIdx = packet.mapIndex;
        if (mapIdx != null && mapIdx >= 0 && mapIdx < MAPS.length) { loadMap(mapIdx); }
        if (match && (match.phase === "lobby" || match.phase === "vote")) {
          match.phase = "live";
          startRound("Mac basladi");
        } else {
          hostStartGame(mapIdx != null && mapIdx >= 0 && mapIdx < MAPS.length);
        }
      }
      if (packet.type === "vote") {
        if (match.phase === "vote" && packet.mapIndex >= 0 && packet.mapIndex < MAPS.length) {
          match.vote[client.id] = packet.mapIndex;
          checkMapVote();
        }
      }
      if (packet.type === "chat") handleChat(client, packet);
      if (packet.type === "kick" && (client.isHost || client.isServerAdmin) && packet.targetId) kickPlayer(packet.targetId);
      if (packet.type === "roundRestart") {
        if (client.isServerAdmin) { forceStartRound("Round yeniden baslatildi"); }
        else if (round && match && match.phase === "live") {
          const allActorsList = [...allActors()];
          const deadCount = allActorsList.filter(a => !a.player.alive).length;
          if (deadCount >= allActorsList.length / 2) forceStartRound("Round yeniden baslatildi");
        }
      }
    } catch (err) { console.error("Packet error:", err.message); }
  }
}

function handleChat(client, packet) {
  const text = String(packet.text || "").slice(0, 120).trim();
  if (!text) return;
  if (text.startsWith("/") && client.isServerAdmin) {
    if (text.startsWith("/kick ")) {
      const targetId = Number(text.split(" ")[1]);
      if (targetId) kickPlayer(targetId);
    } else if (text === "/start") { hostStartGame(true); }
    else if (text === "/restart") { clearRoundTimer(); match = null; round = null; killFeed = []; chatLog = []; groundWeapons = []; projectiles = []; smokes = []; fires = []; initMatch(); }
    else if (text === "/balance") { autoBalanceTeams(); }
    else if (text === "/round restart" && round && match && match.phase === "live") {
      forceStartRound("Round yeniden baslatildi");
    }
    else if (text === "/noclip") { client._noclip = !client._noclip; chatMsg("SYSTEM", "Noclip: " + (client._noclip ? "ACIK" : "KAPALI")); }
    else if (text === "/heal" && client.player) { client.player.health = 100; chatMsg("SYSTEM", "Can yenilendi"); }
    else if (text === "/god") { client._god = !client._god; chatMsg("SYSTEM", "Tanri modu: " + (client._god ? "ACIK" : "KAPALI")); }
    else if (text.startsWith("/give ") && client.player) {
      const wpn = text.split(" ")[1].toLowerCase();
      if (wpn === "money") {
        const amountStr = text.split(" ")[2];
        const amount = amountStr != null ? parseInt(amountStr) : 16000;
        client.player.money = Math.min(isNaN(amount) ? 16000 : amount, 999999);
        chatMsg("SYSTEM", amount + " para verildi");
      } else if (WEAPONS[wpn]) {
        client.player.primary = weaponState(wpn);
        chatMsg("SYSTEM", wpn + " verildi");
      } else { chatMsg("SYSTEM", "Bilinmeyen silah: " + wpn); }
    }
    else if (text.startsWith("/map ")) {
      const parts = text.split(" ");
      if (parts[1]) {
        const targetMapIdx = MAPS.findIndex(m => m.id.toLowerCase() === parts[1].toLowerCase() || m.name.toLowerCase() === parts[1].toLowerCase());
        if (targetMapIdx >= 0) { loadMap(targetMapIdx); broadcast({ type: "mapSet", name: currentMap.name }); clearRoundTimer(); match = null; round = null; killFeed = []; chatLog = []; groundWeapons = []; projectiles = []; smokes = []; fires = []; initMatch(); }
      }
    }
    return;
  }
  // Non-host commands
  if (text === "/round restart" && round && match && match.phase === "live") {
    const deadClients = [...allActors()].filter(a => !a.player.alive);
    if (deadClients.length >= allActors().length / 2) {
      forceStartRound("Round yeniden baslatildi");
    }
    return;
  }
  const entry = { from: client.name, team: client.team, text, teamOnly: !!packet.teamOnly, time: Date.now() / 1000 };
  chatLog.push(entry);
  if (chatLog.length > 40) chatLog.shift();
  broadcast({ type: "chat", entry });
}

function chatMsg(from, text) {
  const entry = { from, team: "CT", text, teamOnly: false, time: Date.now() / 1000 };
  chatLog.push(entry);
  if (chatLog.length > 40) chatLog.shift();
  broadcast({ type: "chat", entry });
}

function kickPlayer(targetId) {
  const target = clients.get(targetId);
  if (target && target.socket) target.socket.destroy();
}

function handleBuy(client, packet) {
  if (!round || round.state !== "live") return;
  const now = Date.now() / 1000;
  const p = client.player;
  if (!p.alive) return;
  if (gameMode === "defuse" && now >= round.startedAt) return;
  const item = packet.item;
  const free = gameMode === "practice";
  if (WEAPONS[item]) {
    const w = WEAPONS[item];
    if (!free && p.money < w.price) return;
    if (!free) p.money -= w.price;
    p.primary = weaponState(item);
    return;
  }
  if (item === "armor") {
    if (!free && p.money < SHOP.armor.price) return;
    if (!free) p.money -= SHOP.armor.price;
    p.armor = MAX_ARMOR;
    return;
  }
  if (item === "kit" && p.team === "CT") {
    if (!free && p.money < SHOP.kit.price) return;
    if (!free) p.money -= SHOP.kit.price;
    p.hasDefuseKit = true;
    return;
  }
  if (SHOP[item] && SHOP[item].type) {
    const g = SHOP[item];
    const type = g.type;
    if ((free || p.money >= g.price) && p.grenades[type] < 2) {
      if (!free) p.money -= g.price;
      p.grenades[type]++;
    }
  }
}

function dropWeapon(client) {
  const p = client.player;
  if (!p.alive || !p.primary) return;
  groundWeapons.push({ x: p.x + 20, y: p.y, weapon: p.primary });
  p.primary = null;
}

function switchTeam(client, team) {
  client.team = team;
  client.player = createPlayer(client.id, team, teamCount(team));
  client.ready = false;
  syncBots();
  if (match && match.phase === "live") startRound("Takim degisti");
}

function autoBalanceTeams() {
  const humans = [...clients.values()];
  const tPlayers = humans.filter(c => c.team === "T");
  const ctPlayers = humans.filter(c => c.team === "CT");
  const diff = tPlayers.length - ctPlayers.length;
  if (Math.abs(diff) <= 1) return;
  const fromTeam = diff > 0 ? "T" : "CT";
  const toTeam = diff > 0 ? "CT" : "T";
  const moveCount = Math.abs(Math.floor(diff / 2));
  let moved = 0;
  if (fromTeam === "T") {
    tPlayers.sort((a, b) => b.player.kills - a.player.kills);
    for (let i = 0; i < tPlayers.length && moved < moveCount; i++) {
      if (tPlayers[i].isServerAdmin) continue;
      switchTeam(tPlayers[i], toTeam);
      moved++;
    }
  } else {
    ctPlayers.sort((a, b) => b.player.kills - a.player.kills);
    for (let i = 0; i < ctPlayers.length && moved < moveCount; i++) {
      if (ctPlayers[i].isServerAdmin) continue;
      switchTeam(ctPlayers[i], toTeam);
      moved++;
    }
  }
  if (moved) broadcast({ type: "chat", entry: { from: "SYSTEM", team: "CT", text: "Takimlar dengelendi", time: Date.now() / 1000 } });
}

function decodeFrames(buffer) {
  const messages = [];
  let offset = 0;
  while (offset + 2 <= buffer.length) {
    const first = buffer[offset++];
    const second = buffer[offset++];
    const opcode = first & 0x0f;
    let length = second & 0x7f;
    if (length === 126) {
      if (offset + 2 > buffer.length) break;
      length = buffer.readUInt16BE(offset);
      offset += 2;
    } else if (length === 127) {
      if (offset + 8 > buffer.length) break;
      length = Number(buffer.readBigUInt64BE(offset));
      offset += 8;
    }
    const masked = (second & 0x80) !== 0;
    if (masked && offset + 4 > buffer.length) break;
    const mask = masked ? buffer.slice(offset, offset + 4) : null;
    if (masked) offset += 4;
    if (offset + length > buffer.length) break;
    const payload = buffer.slice(offset, offset + length);
    offset += length;
    if (opcode === 8) return { messages, remainder: null };
    if (opcode !== 1) continue;
    if (masked) for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
    messages.push(payload.toString("utf8"));
  }
  return { messages, remainder: offset < buffer.length ? buffer.slice(offset) : null };
}

function send(client, payload) {
  if (!client.socket || !client.socket.writable) return;
  const data = Buffer.from(JSON.stringify(payload));
  let header;
  if (data.length < 126) {
    header = Buffer.from([0x81, data.length]);
  } else if (data.length < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(data.length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(data.length), 2);
  }
  client.socket.write(Buffer.concat([header, data]));
}

function broadcast(payload) {
  for (const c of clients.values()) if (c.authenticated || !SERVER_PASS) send(c, payload);
}

function syncBots() {
  const humans = clients.size;
  if (humans === 0) {
    bots.clear();
    return;
  }
  const total = humans + botCount;
  const tTarget = Math.ceil(total / 2);
  const ctTarget = total - tTarget;

  while (teamCount("T") < tTarget) addBot("T");
  while (teamCount("CT") < ctTarget) addBot("CT");

  while (teamCount("T") > tTarget) {
    const victim = [...bots.values()].find(b => b.team === "T");
    if (!victim) break;
    bots.delete(victim.id);
    if (round && round.bomb.carrierId === victim.id) {
      dropBomb(victim.player.x, victim.player.y);
    }
  }
  while (teamCount("CT") > ctTarget) {
    const victim = [...bots.values()].find(b => b.team === "CT");
    if (!victim) break;
    bots.delete(victim.id);
  }
}

function addBot(team) {
  const id = nextBotId--;
  bots.set(id, {
    id,
    socket: null,
    name: "BOT" + Math.abs(id),
    team,
    input: {},
    bot: true,
    player: createPlayer(id, team, teamCount(team))
  });
}

function checkLobbyStart() {
  if (!match || match.phase !== "lobby") return;
  const humans = [...clients.values()].filter(c => c.authenticated || !SERVER_PASS);
  if (humans.length === 0) return;
  const allReady = humans.every(c => c.ready);
  const hostForce = humans.some(c => c.isHost && c.ready) && humans.length === 1;
  if (allReady || hostForce) beginMapVote();
}

function beginMapVote() {
  match.phase = "vote";
  match.vote = {};
  match.voteEnds = Date.now() / 1000 + 12;
  setTimeout(checkMapVote, 12500);
}

function checkMapVote() {
  if (match.phase !== "vote") return;
  const counts = {};
  for (const idx of Object.values(match.vote)) counts[idx] = (counts[idx] || 0) + 1;
  let best = mapIndex;
  let bestCount = -1;
  for (const key of Object.keys(counts)) {
    if (counts[key] > bestCount) {
      bestCount = counts[key];
      best = Number(key);
    }
  }
  loadMap(best);
  match.phase = "live";
  startRound("Mac basladi");
}

let lastForceStart = 0;

function forceStartRound(reason) {
  const now = Date.now();
  if (now - lastForceStart < 1500) return;
  lastForceStart = now;
  match.phase = "live";
  startRound(reason);
}

function startRound(reason) {
  const now = Date.now() / 1000;
  const useFreeze = gameMode === "defuse" ? BUY_FREEZE : 0;
  const rTime = gameMode === "practice" ? 9999 : ADMIN_SETTINGS.roundTime;
  if (match.phase === "live") match.roundNumber++;
  killFeed = [];
  groundWeapons = [];
  projectiles = [];
  smokes = [];
  fires = [];
  round = {
    state: "live",
    startedAt: now + useFreeze,
    endsAt: now + useFreeze + rTime,
    message: reason,
    winner: "",
    targetSite: pickTargetSite(),
    bomb: { carrierId: null, planted: false, site: "", x: 0, y: 0, plantedAt: 0, explodeAt: 0, plantProgress: 0, defuseProgress: 0 },
    shots: [],
    scores: match.scores,
    damageDealt: {}
  };

  const teamIndexes = { T: 0, CT: 0 };
  let bombGiven = false;
  for (const client of allActors()) {
    client.input = {};
    client._prevUse = false;
    const prev = client.player;
    const money = prev ? prev.money : ADMIN_SETTINGS.startMoney;
    // Save weapons from previous round (defuse mode only)
    const savedPrimary = prev && gameMode === "defuse" ? prev.primary : null;
    const savedWeapon = prev && gameMode === "defuse" ? prev.weapon : null;
    const savedArmor = prev && gameMode === "defuse" ? prev.armor : 0;
    const savedKit = prev && gameMode === "defuse" ? prev.hasDefuseKit : false;
    const savedGrenades = prev && gameMode === "defuse" ? { ...prev.grenades } : null;
    client.player = createPlayer(client.id, client.team, teamIndexes[client.team]++);
    client.player.money = gameMode === "defuse" ? money : ADMIN_SETTINGS.startMoney;
    client.player.kills = prev ? prev.kills : 0;
    client.player.deaths = prev ? prev.deaths : 0;
    if (client.player.money > ADMIN_SETTINGS.maxMoney) client.player.money = ADMIN_SETTINGS.maxMoney;
    // Restore saved weapons
    if (savedPrimary) client.player.primary = savedPrimary;
    if (savedWeapon) client.player.weapon = savedWeapon;
    client.player.armor = savedArmor;
    client.player.hasDefuseKit = savedKit;
    if (savedGrenades) client.player.grenades = { ...savedGrenades };
    if (client.bot) botBuy(client);
    if (gameMode === "defuse" && client.team === "T" && !bombGiven) {
      client.player.hasBomb = true;
      round.bomb.carrierId = client.id;
      bombGiven = true;
    }
  }
  for (const c of clients.values()) c.ready = false;
}

function pickTargetSite() {
  return Math.random() < 0.5 ? "A" : "B";
}

function botBuy(client) {
  const p = client.player;
  const diff = botDifficulty;
  if (p.team === "T") {
    if (p.money >= 2700 && diff >= 2) p.primary = weaponState("rifle");
    else if (p.money >= 1800) p.primary = weaponState("shotgun");
    p.money = Math.max(0, p.money - (p.primary ? WEAPONS[p.primary.id].price : 0));
    if (p.money >= 650) { p.armor = MAX_ARMOR; p.money -= 650; }
    if (p.money >= 300 && diff >= 2) { p.grenades.smoke = 1; p.money -= 300; }
  } else {
    if (p.money >= 2700 && diff >= 2) p.primary = weaponState("rifle");
    if (p.money >= 650) { p.armor = MAX_ARMOR; p.money -= 650; }
    if (p.money >= 400 && diff >= 1) { p.hasDefuseKit = true; p.money -= 400; }
    if (p.money >= 300) { p.grenades.he = 1; p.money -= 300; }
  }
}

function endRound(winner, message) {
  if (!round || round.state === "ended") return;
  round.state = "ended";
  round.winner = winner;
  round.message = message;

  roundSummary = buildRoundSummary();

  if (gameMode === "defuse") {
    match.scores[winner]++;
    awardMoney(winner);
  }

  broadcast({ type: "roundSummary", summary: roundSummary });

  if (gameMode === "deathmatch") {
    if (match.roundNumber >= 1) {
      match.winner = findDeathmatchWinner();
      round.winner = match.winner;
      match.phase = "ended";
      broadcast({ type: "state", ...buildLobbyStateData() });
      _roundTimer = setTimeout(() => {
        if (!match || match.phase !== "ended") return;
        match = null;
        initMatch();
      }, 6000);
      return;
    }
    _roundTimer = setTimeout(() => startRound("Deathmatch devam"), 3000);
    return;
  }

  if (gameMode === "practice") {
    _roundTimer = setTimeout(() => startRound("Antrenman"), 2000);
    return;
  }

  const limit = match.overtime ? ADMIN_SETTINGS.maxRounds + OT_ROUNDS : ADMIN_SETTINGS.maxRounds;
  if (match.scores.T >= limit || match.scores.CT >= limit) {
    match.winner = match.scores.T > match.scores.CT ? "T" : "CT";
    match.phase = "ended";
    _roundTimer = setTimeout(() => {
      if (!match || match.phase !== "ended") return;
      match = null;
      initMatch();
      beginMapVote();
    }, 8000);
    return;
  }
  if (!match.overtime && match.roundNumber >= ADMIN_SETTINGS.maxRounds && match.half === 1) {
    swapSides();
    match.half = 2;
  }
  if (!match.overtime && match.roundNumber >= ADMIN_SETTINGS.maxRounds * 2 && match.scores.T === match.scores.CT) {
    match.overtime = true;
  }
  _roundTimer = setTimeout(() => startRound(message), 5000);
}

function buildRoundSummary() {
  const summary = { damage: {}, mvps: [], topDamage: 0, topKills: 0, topDamagePlayer: "", topKillsPlayer: "", players: [] };
  const playerStats = {};
  for (const a of allActors()) {
    const p = a.player;
    const idStr = String(a.id);
    playerStats[idStr] = { name: a.name, kills: p.kills, deaths: p.deaths, team: p.team, id: a.id, damage: 0 };
  }
  if (round && round.damageDealt) {
    for (const [attId, targets] of Object.entries(round.damageDealt)) {
      let total = 0;
      for (const dmg of Object.values(targets)) total += dmg;
      if (playerStats[attId]) playerStats[attId].damage = total;
    }
  }
  for (const ps of Object.values(playerStats)) {
    summary.players.push(ps);
    if (ps.damage > summary.topDamage) { summary.topDamage = ps.damage; summary.topDamagePlayer = ps.name; }
    if (ps.kills > summary.topKills) { summary.topKills = ps.kills; summary.topKillsPlayer = ps.name; }
  }
  if (summary.topKillsPlayer) summary.mvps.push(summary.topKillsPlayer + " (En cok kill: " + summary.topKills + ")");
  if (summary.topDamagePlayer) summary.mvps.push(summary.topDamagePlayer + " (En cok hasar: " + summary.topDamage + ")");
  return summary;
}

function findDeathmatchWinner() {
  let bestId = null;
  let bestKills = -1;
  for (const [idStr, kills] of Object.entries(match.deathmatchKills || {})) {
    if (kills > bestKills) { bestKills = kills; bestId = idStr; }
  }
  if (bestId && bestKills > 0) {
    const winner = allActors().find(a => String(a.id) === bestId);
    if (winner) return winner.team;
  }
  return match.scores.T >= match.scores.CT ? "T" : "CT";
}

function swapSides() {
  for (const a of allActors()) {
    a.team = a.team === "T" ? "CT" : "T";
    if (a.player) a.player.team = a.team;
  }
  match.sidesSwapped = true;
}

function awardMoney(winner) {
  for (const a of allActors()) {
    const p = a.player;
    if (p.team === winner) p.money += 3250;
    else p.money += 1400 + Math.min(3400, (p.deaths || 0) * 500);
    p.money = Math.min(ADMIN_SETTINGS.maxMoney, p.money);
  }
}

function tick() {
  const dt = 1 / TICK_RATE;
  syncBots();
  for (const c of clients.values()) c._packetCount = 0;
  const now = Date.now() / 1000;
  if (!round) {
    if (match && match.phase === "live") startRound("Bekleniyor");
    else {
      broadcastLobby(now);
      return;
    }
  }
  if (round && round.state === "ended") {
    broadcastState(now);
    return;
  }
  updateBots(now);
  updatePlayers(dt, now);
  updateProjectiles(dt, now);
  updateEffects(dt, now);
  updateBomb(dt, now);
  checkRoundEnd(now);
  broadcastState(now);
}

function buildLobbyStateData() {
  const m = match || { phase: "menu", scores: { T: 0, CT: 0 }, roundNumber: 0, winner: "", overtime: false };
  return {
    type: "state",
    map: { width: currentMap.width, height: currentMap.height, name: currentMap.name },
    walls: currentMap.walls,
    doors: currentMap.doors,
    sites: currentMap.sites,
    round: {
      state: m.phase === "menu" ? "menu" : "lobby",
      message: m.phase === "vote" ? "Harita oylamasi" : m.phase === "menu" ? "Ana menu" : "Lobide bekleniyor",
      winner: "",
      scores: m.scores,
      roundNumber: m.roundNumber,
      timeLeft: 0,
      freezeLeft: 0,
      targetSite: "A",
      phase: m.phase,
      matchWinner: m.winner,
      overtime: m.overtime
    },
    bomb: { planted: false, plantProgress: 0, defuseProgress: 0, carrierId: null },
    shots: [],
    players: allActors().map(c => ({
      id: c.id,
      name: c.name,
      team: c.team,
      x: c.player ? c.player.x : 0,
      y: c.player ? c.player.y : 0,
      angle: 0,
      health: 100,
      armor: 0,
      alive: true,
      hasBomb: false,
      kills: c.player ? c.player.kills : 0,
      deaths: c.player ? c.player.deaths : 0,
      money: c.player ? c.player.money : START_MONEY,
      weapon: "pistol",
      mag: 12,
      reserve: 48,
      grenades: { smoke: 0, flash: 0, he: 0, molotov: 0 },
      flashed: false,
      bot: !!c.bot,
      crouching: false
    })),
    smokes: [],
    fires: [],
    groundWeapons: [],
    projectiles: [],
    killFeed: [],
    hostId,
    botCount,
    botDifficulty,
    fovHalf: FOV_HALF,
    gameMode: gameMode,
    adminSettings: ADMIN_SETTINGS,
    roundSummary: roundSummary
  };
}

function broadcastLobby(now) {
  const data = buildLobbyStateData();
  for (const c of clients.values()) {
    if (SERVER_PASS && !c.authenticated) continue;
    send(c, data);
  }
}

function activeWeapon(p) {
  return p.primary || p.weapon;
}

function updatePlayers(dt, now) {
  for (const client of allActors()) {
    const p = client.player;
    if (!p.alive) continue;
    if (p.reload > 0) p.reload -= dt;
    if (client._inFire) {
      const attacker = [...allActors()].find(a => a.id === client._fireThrowerId);
      applyDamage(client, 18 * dt, attacker || null, false);
      if (p.health <= 0) {
        killPlayer(client, attacker || null, "Molotofla yandi");
      }
      client._inFire = false;
      client._fireThrowerId = null;
    }
    const input = client.input || {};
    let lr = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let fb = (input.up ? 1 : 0) - (input.down ? 1 : 0);
    let dx, dy;
    if (input.moveMode === "legacy") {
      dx = lr; dy = -fb;
    } else {
      const ca = Math.cos(p.angle), sa = Math.sin(p.angle);
      dx = lr * (-sa) + fb * ca;
      dy = lr * ca + fb * sa;
    }
    const len = Math.hypot(dx, dy) || 1;
    p.walk = !!input.walk;
    p.crouching = !!input.crouch;
    p.radius = p.crouching ? RADIUS_CROUCH : RADIUS_STAND;
    let speed = p.crouching ? CROUCH_SPEED : p.walk ? WALK_SPEED : PLAYER_SPEED;
    if (now >= round.startedAt) movePlayer(p, (dx / len) * speed * dt, (dy / len) * speed * dt, client._noclip);
    if (typeof input.mx === "number" && typeof input.my === "number") p.angle = Math.atan2(input.my - p.y, input.mx - p.x);
    if (input.reload && p.reload <= 0) reloadWeapon(p);
    if (input.shoot && p.reload <= 0 && now >= round.startedAt && now >= p.flashedUntil) shoot(client);
    if (input.use && now >= round.startedAt) tryUse(client, now);
    if (input.grenade && now >= round.startedAt && now >= p.flashedUntil) throwGrenade(client);
    tryPickup(client);
    tryDoor(client);
  }
}

function reloadWeapon(p) {
  const w = WEAPONS[activeWeapon(p).id];
  const gun = activeWeapon(p);
  if (gun.mag >= w.mag || gun.reserve <= 0) return;
  p.reload = w.reload;
  const need = w.mag - gun.mag;
  const load = Math.min(need, gun.reserve);
  gun.mag += load;
  gun.reserve -= load;
}

function tryUse(client, now) {
  const p = client.player;
  if (p.team === "T" && p.hasBomb) return;
  for (let i = groundWeapons.length - 1; i >= 0; i--) {
    const gw = groundWeapons[i];
    if (Math.hypot(p.x - gw.x, p.y - gw.y) < 30) {
      if (p.primary) groundWeapons.push({ x: p.x, y: p.y, weapon: p.primary });
      p.primary = gw.weapon;
      groundWeapons.splice(i, 1);
      return;
    }
  }
}

function tryPickup(client) {
  // handled in tryUse with E
}

function tryDoor(client) {
  const input = client.input || {};
  const p = client.player;
  const useNow = !!input.use;
  const wasUsing = !!client._prevUse;
  client._prevUse = useNow;
  if (!useNow || wasUsing) return;
  if (p.team === "T" && p.hasBomb) return;
  for (const door of currentMap.doors) {
    if (Math.hypot(p.x - (door.x + door.w / 2), p.y - (door.y + door.h / 2)) < 45) door.open = !door.open;
  }
}

function throwGrenade(client) {
  const p = client.player;
  const type = client.input.grenadeType || "he";
  if (!p.grenades[type] || client._grenadeCd > Date.now() / 1000) return;
  client._grenadeCd = Date.now() / 1000 + 0.8;
  p.grenades[type]--;
  const speed = 320;
  projectiles.push({
    x: p.x,
    y: p.y,
    vx: Math.cos(p.angle) * speed,
    vy: Math.sin(p.angle) * speed,
    type,
    team: p.team,
    throwerId: p.id,
    life: 1.2
  });
}

function updateProjectiles(dt, now) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const g = projectiles[i];
    g.life -= dt;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    if (g.life <= 0 || g.x < 0 || g.y < 0 || g.x > currentMap.width || g.y > currentMap.height || touchesWall(g.x, g.y, 4)) {
      detonateGrenade(g, now);
      projectiles.splice(i, 1);
    }
  }
}

function detonateGrenade(g, now) {
  if (g.type === "smoke") {
    if (smokes.length < 8) smokes.push({ x: g.x, y: g.y, r: 85, expiresAt: now + 18 });
  } else if (g.type === "flash") {
    for (const a of allActors()) {
      const p = a.player;
      if (!p.alive) continue;
      const dist = Math.hypot(p.x - g.x, p.y - g.y);
      if (dist < 160 && hasLineOfSight(g.x, g.y, p.x, p.y, a.id)) {
        const power = 1 - dist / 160;
        p.flashedUntil = Math.max(p.flashedUntil, now + 2.5 * power);
      }
    }
  } else if (g.type === "he") {
    for (const a of allActors()) {
      const p = a.player;
      if (!p.alive || (p.team === g.team && a.id !== g.throwerId)) continue;
      const dist = Math.hypot(p.x - g.x, p.y - g.y);
      if (dist < 130) {
        const thrower = allActors().find(a => a.id === g.throwerId);
        applyDamage(a, Math.round(90 * (1 - dist / 130)), thrower || null, false);
      }
    }
  } else if (g.type === "molotov") {
    if (fires.length < 6) fires.push({ x: g.x, y: g.y, r: 75, expiresAt: now + 7, dps: 18, team: g.team, throwerId: g.throwerId });
  }
}

function updateEffects(dt, now) {
  smokes = smokes.filter(s => s.expiresAt > now);
  fires = fires.filter(f => f.expiresAt > now);
  for (const a of allActors()) { a._inFire = false; a._fireThrowerId = null; }
  for (const fire of fires) {
    for (const a of allActors()) {
      const p = a.player;
      if (!p.alive || (p.team === fire.team && a.id !== fire.throwerId)) continue;
      if (Math.hypot(p.x - fire.x, p.y - fire.y) < fire.r) {
        a._inFire = true;
        a._fireThrowerId = fire.throwerId;
      }
    }
  }
}

function updateBots(now) {
  if (!round) return;
  const sharedVisionByTeam = {};
  for (const bot of bots.values()) {
    const t = bot.player.team;
    if (!sharedVisionByTeam[t]) sharedVisionByTeam[t] = getTeamSharedVision(t);
  }
  for (const bot of bots.values()) {
    const p = bot.player;
    if (!p.alive || now < round.startedAt) {
      bot.input = {};
      continue;
    }
    if (p.flashedUntil > now) {
      bot.input = { moveMode: "legacy", mx: p.x, my: p.y };
      continue;
    }
    const bomb = round.bomb;
    let tx = p.x;
    let ty = p.y;
    let shoot = false;
    let use = false;
    let grenade = false;

    const enemy = findVisibleEnemy(bot);
    const canSeeEnemy = !!enemy;
    let targetEnemy = enemy;
    if (!targetEnemy) {
      const sharedSet = sharedVisionByTeam[p.team];
      if (sharedSet && sharedSet.size > 0) {
        let bestD = Infinity;
        for (const other of allActors()) {
          if (sharedSet.has(other.id)) {
            const d = Math.hypot(other.player.x - p.x, other.player.y - p.y);
            if (d < bestD && d <= SHARED_VISION_RANGE) { bestD = d; targetEnemy = other; }
          }
        }
      }
    }
    if (targetEnemy) {
      tx = targetEnemy.player.x;
      ty = targetEnemy.player.y;
      shoot = canSeeEnemy && Math.hypot(tx - p.x, ty - p.y) < 400 && botDifficulty >= 1;
    } else if (p.team === "T" && p.hasBomb) {
      const site = currentMap.sites[round.targetSite];
      if (site) {
        const siteCX = site.x + site.w / 2;
        const siteCY = site.y + site.h / 2;
        if (Math.hypot(p.x - siteCX, p.y - siteCY) < 40) {
          use = true;
        } else {
          tx = siteCX; ty = siteCY;
        }
      } else {
        use = true;
      }
    } else if (p.team === "T" && bomb.carrierId) {
      const carrier = allActors().find(a => a.id === bomb.carrierId);
      if (carrier) { tx = carrier.player.x; ty = carrier.player.y; }
    } else if (p.team === "CT" && bomb.planted) {
      tx = bomb.x;
      ty = bomb.y;
      if (Math.hypot(p.x - bomb.x, p.y - bomb.y) < 55) use = true;
    } else if (!targetEnemy) {
      var mc = { x: currentMap.width / 2, y: currentMap.height / 2 };
      tx = mc.x; ty = mc.y;
    }

    let grenadeType = "he";
    if (!canSeeEnemy && p.grenades.smoke > 0 && botDifficulty >= 2 && !bot._nextSmoke) bot._nextSmoke = now + 4 + Math.random() * 6;
    if (bot._nextSmoke && now >= bot._nextSmoke && p.grenades.smoke > 0) {
      grenade = true;
      grenadeType = "smoke";
      bot._nextSmoke = now + 14;
    }

    // Reset path when target changes significantly (only if moved > 30px)
    if (!bot._path || Math.hypot(bot._pathTargetX - tx, bot._pathTargetY - ty) > 64) {
      bot._path = null;
      bot._pathIndex = 0;
    }
    bot._pathTargetX = tx;
    bot._pathTargetY = ty;

    const dist = Math.hypot(tx - p.x, ty - p.y);
    let moveTargetX = tx;
    let moveTargetY = ty;

    // Stuck detection: if bot hasn't moved much in 1.5s, force path recalc
    if (!bot._lastPos) bot._lastPos = { x: p.x, y: p.y, time: now };
    if (now - bot._lastPos.time > 1.5) {
      if (Math.hypot(p.x - bot._lastPos.x, p.y - bot._lastPos.y) < 10) {
        bot._path = null;
        bot._pathIndex = 0;
      }
      bot._lastPos.x = p.x; bot._lastPos.y = p.y; bot._lastPos.time = now;
    }

    // If no line of sight to target and not seeing an enemy directly, use pathfinding
    if (!canSeeEnemy && dist > 60 && !hasLineOfSight(p.x, p.y, tx, ty, bot.id)) {
      if (!bot._path || bot._pathIndex >= bot._path.length) {
        bot._failTimer = (bot._failTimer || 0) - 0.016;
        if (bot._path === null && bot._failTimer > 0) {
          // wait before retrying failed path
        } else {
          bot._path = aStarPath(p.x, p.y, tx, ty);
          bot._pathIndex = 0;
          bot._failTimer = bot._path ? 0 : 2;
        }
      }
      if (bot._path && bot._pathIndex < bot._path.length) {
        const wp = bot._path[bot._pathIndex];
        const wpDist = Math.hypot(wp.x - p.x, wp.y - p.y);
        if (wpDist < 24) bot._pathIndex++;
        if (bot._pathIndex < bot._path.length) {
          moveTargetX = bot._path[bot._pathIndex].x;
          moveTargetY = bot._path[bot._pathIndex].y;
        }
      }
    }

    bot.input = {
      up: dist > 20 && moveTargetY < p.y - 10,
      down: dist > 20 && moveTargetY > p.y + 10,
      left: dist > 20 && moveTargetX < p.x - 10,
      right: dist > 20 && moveTargetX > p.x + 10,
      shoot,
      use,
      grenade,
      grenadeType: grenadeType,
      mx: tx,
      my: ty,
      walk: dist < 80 && botDifficulty >= 3,
      moveMode: "legacy"
    };
  }
}

function findVisibleEnemy(bot) {
  let best = null;
  let bestDist = Infinity;
  const bx = bot.player.x, by = bot.player.y, bAngle = bot.player.angle;
  for (const other of allActors()) {
    const p = other.player;
    if (!p.alive || p.team === bot.team) continue;
    const dx = p.x - bx, dy = p.y - by;
    const d = Math.hypot(dx, dy);
    if (d >= bestDist || d > VISION_RANGE) continue;
    if (d > VISION_CLOSE_RANGE) {
      const a2t = Math.atan2(dy, dx);
      let diff = a2t - bAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > FOV_HALF) continue;
    }
    if (!hasLineOfSight(bx, by, p.x, p.y, bot.id)) continue;
    best = other;
    bestDist = d;
  }
  return best;
}

function getTeamSharedVision(teamId) {
  const actors = allActors();
  const seen = new Set();
  for (const viewer of actors) {
    const vp = viewer.player;
    if (!vp.alive || vp.team !== teamId) continue;
    for (const target of actors) {
      const tp = target.player;
      if (!tp.alive || tp.team === teamId) continue;
      const dx = tp.x - vp.x, dy = tp.y - vp.y;
      const d = Math.hypot(dx, dy);
      if (d > VISION_RANGE) continue;
      if (d > VISION_CLOSE_RANGE) {
        const a2t = Math.atan2(dy, dx);
        let diff = a2t - vp.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > FOV_HALF) continue;
      }
      if (!hasLineOfSight(vp.x, vp.y, tp.x, tp.y, vp.id)) continue;
      seen.add(tp.id);
    }
  }
  return seen;
}

function movePlayer(player, dx, dy, noClip) {
  const nextX = clamp(player.x + dx, player.radius, currentMap.width - player.radius);
  if (noClip || !touchesWall(nextX, player.y, player.radius)) player.x = nextX;
  const nextY = clamp(player.y + dy, player.radius, currentMap.height - player.radius);
  if (noClip || !touchesWall(player.x, nextY, player.radius)) player.y = nextY;
}

let _solidWallsCache = null;
let _solidWallsKey = "";
function getSolidWalls() {
  const key = currentMap.name + "|" + currentMap.walls.length + "|" + currentMap.doors.map(d => d.open ? "1" : "0").join("");
  if (_solidWallsCache && _solidWallsKey === key) return _solidWallsCache;
  _solidWallsKey = key;
  _solidWallsCache = currentMap.walls.concat(currentMap.doors.filter(d => !d.open));
  return _solidWallsCache;
}

function touchesWall(x, y, radius) {
  return getSolidWalls().some(w => circleRect(x, y, radius, w));
}

function aStarPath(startX, startY, endX, endY) {
  const cellSize = 48;
  const cols = Math.ceil(currentMap.width / cellSize);
  const rows = Math.ceil(currentMap.height / cellSize);
  const solidWalls = getSolidWalls();
  const playerR = 13;
  const grid = [];
  for (let y = 0; y < rows; y++) {
    grid[y] = [];
    for (let x = 0; x < cols; x++) {
      const cx = x * cellSize + cellSize / 2;
      const cy = y * cellSize + cellSize / 2;
      grid[y][x] = { walkable: !solidWalls.some(w => circleRect(cx, cy, playerR + 2, w)), x, y, f: 0, g: 0, h: 0, parent: null };
    }
  }
  const startCol = clamp(Math.floor(startX / cellSize), 0, cols - 1);
  const startRow = clamp(Math.floor(startY / cellSize), 0, rows - 1);
  const endCol = clamp(Math.floor(endX / cellSize), 0, cols - 1);
  const endRow = clamp(Math.floor(endY / cellSize), 0, rows - 1);
  if (!grid[startRow][startCol].walkable || !grid[endRow][endCol].walkable) return null;
  if (startCol === endCol && startRow === endRow) return [{ x: endX, y: endY }];
  const openSet = [grid[startRow][startCol]];
  const closedKey = (x, y) => x + "," + y;
  const closedSet = new Set();
  let iter = 0;
  while (openSet.length > 0 && iter < 500) {
    iter++;
    let lowest = 0;
    for (let i = 1; i < openSet.length; i++) if (openSet[i].f < openSet[lowest].f) lowest = i;
    const current = openSet[lowest];
    if (current.x === endCol && current.y === endRow) {
      const path = [];
      let node = current;
      while (node) { path.push({ x: node.x * cellSize + cellSize / 2, y: node.y * cellSize + cellSize / 2 }); node = node.parent; }
      return path.reverse();
    }
    openSet.splice(lowest, 1);
    closedSet.add(closedKey(current.x, current.y));
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows || closedSet.has(closedKey(nx, ny))) continue;
      const neighbor = grid[ny][nx];
      if (!neighbor.walkable) continue;
      const g = current.g + 1;
      if (!openSet.includes(neighbor) || g < neighbor.g) {
        neighbor.g = g; neighbor.h = Math.abs(nx - endCol) + Math.abs(ny - endRow);
        neighbor.f = neighbor.g + neighbor.h; neighbor.parent = current;
        if (!openSet.includes(neighbor)) openSet.push(neighbor);
      }
    }
  }
  return null;
}

function shoot(client) {
  const shooter = client.player;
  const gun = activeWeapon(shooter);
  const w = WEAPONS[gun.id];
  if (gun.mag <= 0) {
    reloadWeapon(shooter);
    return;
  }
  gun.mag--;
  shooter.reload = w.fireRate;
  const maxDistance = w.range;
  for (let pellet = 0; pellet < w.pellets; pellet++) {
    const spread = (Math.random() - 0.5) * w.spread * 2;
    const angle = shooter.angle + spread;
    let hit = null;
    let hitDistance = maxDistance;
    for (const targetClient of allActors()) {
      const target = targetClient.player;
      if (!target.alive || target.team === shooter.team || target.id === shooter.id) continue;
      const distance = rayCircleDistance(shooter, angle, target);
      if (distance !== null && distance < hitDistance && hasLineOfSight(shooter.x, shooter.y, shooter.x + Math.cos(angle) * distance, shooter.y + Math.sin(angle) * distance, shooter.id)) {
        hit = targetClient;
        hitDistance = distance;
      }
    }
    addShot(shooter, angle, hitDistance);
    if (!hit) continue;
    const headshot = isHeadshot(shooter, angle, hit.player);
    const dmg = Math.round(w.damage * (headshot ? w.headMult : 1));
    applyDamage(hit, dmg, client, headshot);
  }
}

function isHeadshot(shooter, angle, target) {
  const tx = target.x + Math.cos(target.angle) * 8;
  const ty = target.y + Math.sin(target.angle) * 8 - 6;
  const dist = rayCircleDistance(shooter, angle, { x: tx, y: ty, radius: 6 });
  return dist !== null;
}

function applyDamage(targetClient, damage, attackerClient, headshot) {
  const target = targetClient.player;
  if (targetClient._god) return;
  let dmg = damage;
  if (gameMode !== "practice" && gameMode !== "deathmatch" && attackerClient && target.team === attackerClient.player.team && !ADMIN_SETTINGS.friendlyFire) return;
  if (target.armor > 0) {
    const absorbed = Math.min(target.armor, dmg * 0.6);
    target.armor -= absorbed;
    dmg -= absorbed * 0.5;
  }
  target.health -= dmg;
  if (gameMode !== "practice" && attackerClient && attackerClient.id !== targetClient.id) {
    const attId = String(attackerClient.id);
    if (!round.damageDealt[attId]) round.damageDealt[attId] = {};
    round.damageDealt[attId][String(targetClient.id)] = (round.damageDealt[attId][String(targetClient.id)] || 0) + Math.round(dmg);
    if (attackerClient.socket) {
      send(attackerClient, { type: "hit", damage: Math.round(dmg), headshot: !!headshot, targetId: targetClient.id });
    }
  }
  if (target.health <= 0) {
    killPlayer(targetClient, attackerClient, headshot ? "Kafa vurusu" : "");
    return;
  }
}

function killPlayer(targetClient, attackerClient, reason) {
  const target = targetClient.player;
  target.health = 0;
  target.alive = false;
  target.deaths++;
  if (attackerClient) {
    attackerClient.player.kills++;
    attackerClient.player.money = Math.min(ADMIN_SETTINGS.maxMoney, attackerClient.player.money + 300);
    addKillFeed(attackerClient.name, targetClient.name, reason);
    if (gameMode === "deathmatch") {
      const idStr = String(attackerClient.id);
      match.deathmatchKills[idStr] = (match.deathmatchKills[idStr] || 0) + 1;
    }
  }
  if (target.primary) groundWeapons.push({ x: target.x, y: target.y, weapon: target.primary });
  target.primary = null;
  if (target.hasBomb) dropBomb(target.x, target.y);

  if (gameMode === "deathmatch" || gameMode === "practice") {
    setTimeout(() => {
      if (!targetClient.player) return;
      const spawnList = currentMap.spawns[targetClient.team];
      const spawn = spawnList[Math.floor(Math.random() * spawnList.length)];
      targetClient.player.x = spawn.x;
      targetClient.player.y = spawn.y;
      targetClient.player.health = MAX_HEALTH;
      targetClient.player.alive = true;
      targetClient.player.armor = 0;
      targetClient.player.flashedUntil = 0;
      if (gameMode === "deathmatch") {
        targetClient.player.money = ADMIN_SETTINGS.startMoney;
        targetClient.player.weapon = weaponState("pistol");
        targetClient.player.primary = null;
        targetClient.player.grenades = { smoke: 0, flash: 0, he: 0, molotov: 0 };
        if (targetClient.bot && Math.random() < 0.6) targetClient.player.primary = weaponState(Math.random() < 0.5 ? "rifle" : "shotgun");
      }
    }, gameMode === "practice" ? 500 : 1500);
  }
}

function addKillFeed(killer, victim, reason) {
  killFeed.unshift({ killer, victim, reason, time: Date.now() / 1000 });
  if (killFeed.length > 6) killFeed.pop();
}

function addShot(shooter, angle, distance) {
  const now = Date.now() / 1000;
  const startX = shooter.x + Math.cos(angle) * 18;
  const startY = shooter.y + Math.sin(angle) * 18;
  round.shots.push({
    x1: startX,
    y1: startY,
    x2: shooter.x + Math.cos(angle) * distance,
    y2: shooter.y + Math.sin(angle) * distance,
    time: now
  });
  if (round.shots.length > 20) round.shots.shift();
}

function hasLineOfSight(x1, y1, x2, y2, viewerId) {
  if (rayBlockedByWalls(x1, y1, x2, y2)) return false;
  if (rayBlockedBySmoke(x1, y1, x2, y2)) return false;
  return true;
}

function rayBlockedByWalls(x1, y1, x2, y2) {
  const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 8);
  const walls = getSolidWalls();
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t;
    if (walls.some(w => pointInRect(x, y, w))) return true;
  }
  return false;
}

function rayBlockedBySmoke(x1, y1, x2, y2) {
  const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 16);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t;
    for (const s of smokes) {
      if (Math.hypot(x - s.x, y - s.y) < s.r * 0.85) return true;
    }
  }
  return false;
}

function rayCircleDistance(origin, angle, target) {
  const vx = Math.cos(angle);
  const vy = Math.sin(angle);
  const tx = target.x - origin.x;
  const ty = target.y - origin.y;
  const projection = tx * vx + ty * vy;
  if (projection < 0) return null;
  const closestX = origin.x + vx * projection;
  const closestY = origin.y + vy * projection;
  const distance = Math.hypot(target.x - closestX, target.y - closestY);
  return distance <= target.radius + 4 ? projection : null;
}

function dropBomb(x, y) {
  round.bomb.carrierId = null;
  round.bomb.x = x;
  round.bomb.y = y;
  round.bomb.plantProgress = 0;
  for (const a of allActors()) a.player.hasBomb = false;
}

function updateBomb(dt, now) {
  const bomb = round.bomb;
  if (bomb.planted) {
    const defuser = allActors().find(c => {
      const p = c.player;
      return p.alive && p.team === "CT" && c.input.use && Math.hypot(p.x - bomb.x, p.y - bomb.y) < 55;
    });
    const defuseTime = defuser && defuser.player.hasDefuseKit ? DEFUSE_KIT_TIME : DEFUSE_TIME;
    bomb.defuseProgress = defuser ? Math.min(1, bomb.defuseProgress + dt / defuseTime) : Math.max(0, bomb.defuseProgress - dt * 2);
    if (bomb.defuseProgress >= 1) endRound("CT", "Bomba imha edildi");
    if (now >= bomb.explodeAt) endRound("T", "Bomba patladi");
    return;
  }

  const carrier = allActors().find(c => c.id === bomb.carrierId);
  if (carrier && carrier.player.alive) {
    bomb.x = carrier.player.x;
    bomb.y = carrier.player.y;
  }

  for (const a of allActors()) {
    const p = a.player;
    if (p.alive && p.team === "T" && !bomb.carrierId && Math.hypot(p.x - bomb.x, p.y - bomb.y) < 32) {
      p.hasBomb = true;
      bomb.carrierId = a.id;
      break;
    }
  }

  const planter = bomb.carrierId ? allActors().find(c => c.id === bomb.carrierId) : null;
  const inSiteA = planter && currentMap.sites.A && pointInRect(planter.player.x, planter.player.y, currentMap.sites.A);
  const inSiteB = planter && currentMap.sites.B && pointInRect(planter.player.x, planter.player.y, currentMap.sites.B);
  if (planter && planter.player.alive && planter.input.use && now >= round.startedAt && (inSiteA || inSiteB)) {
    bomb.plantProgress = Math.min(1, bomb.plantProgress + dt / PLANT_TIME);
  } else {
    bomb.plantProgress = Math.max(0, bomb.plantProgress - dt * 3);
  }

  if (bomb.plantProgress >= 1 && planter) {
    planter.player.hasBomb = false;
    bomb.carrierId = null;
    bomb.planted = true;
    bomb.site = round.targetSite;
    bomb.x = planter.player.x;
    bomb.y = planter.player.y;
    bomb.plantedAt = now;
    bomb.explodeAt = now + BOMB_TIME;
    bomb.plantProgress = 0;
    for (const a of allActors()) if (a.team === "T" && a.player.alive) a.player.money = Math.min(ADMIN_SETTINGS.maxMoney, a.player.money + 300);
  }
}

function checkRoundEnd(now) {
  if (!round || round.state === "ended") return;
  if (gameMode === "deathmatch") {
    if (now >= match.startTime + match.duration) endRound(match.scores.T >= match.scores.CT ? "T" : "CT", "Sure doldu");
    return;
  }
  if (gameMode === "practice") {
    return;
  }
  const aliveT = allActors().some(c => c.player.team === "T" && c.player.alive);
  const aliveCT = allActors().some(c => c.player.team === "CT" && c.player.alive);
  if (!aliveT && !round.bomb.planted) endRound("CT", "T takimi elendi");
  if (!aliveCT) endRound("T", "CT takimi elendi");
  if (now >= round.endsAt && !round.bomb.planted) endRound("CT", "Sure doldu");
}

function broadcastState(now) {
  const nowSeconds = Date.now() / 1000;
  round.shots = round.shots.filter(shot => nowSeconds - shot.time < 0.2);
  killFeed = killFeed.filter(k => nowSeconds - k.time < 5);

  const players = allActors().map(c => ({
    id: c.id,
    name: c.name,
    team: c.player.team,
    x: c.player.x,
    y: c.player.y,
    angle: c.player.angle,
    health: c.player.health,
    armor: c.player.armor,
    alive: c.player.alive,
    hasBomb: c.player.hasBomb,
    hasDefuseKit: c.player.hasDefuseKit,
    kills: c.player.kills,
    deaths: c.player.deaths,
    money: c.player.money,
    weapon: c.player.primary ? c.player.primary.id : c.player.weapon.id,
    mag: activeWeapon(c.player).mag,
    reserve: activeWeapon(c.player).reserve,
    grenades: c.player.grenades,
    flashed: c.player.flashedUntil > nowSeconds,
    bot: !!c.bot,
    crouching: c.player.crouching
  }));

  for (const c of clients.values()) {
    if (SERVER_PASS && !c.authenticated) continue;
    send(c, {
      type: "state",
      map: { width: currentMap.width, height: currentMap.height, name: currentMap.name },
      walls: currentMap.walls,
      doors: currentMap.doors,
      sites: currentMap.sites,
      round: {
        state: round.state,
        message: round.message,
        winner: round.winner,
        scores: match.scores,
        roundNumber: match.roundNumber,
        timeLeft: Math.max(0, Math.ceil((gameMode === "deathmatch" ? match.startTime + match.duration : round.endsAt) - now)),
        freezeLeft: Math.max(0, Math.ceil(round.startedAt - now)),
        targetSite: round.targetSite,
        phase: match.phase,
        matchWinner: match.winner,
        overtime: match.overtime
      },
      bomb: round.bomb,
      shots: round.shots,
      players,
      smokes,
      fires,
      groundWeapons,
      projectiles,
      killFeed,
      hostId,
      botCount,
      botDifficulty,
      fovHalf: FOV_HALF,
      gameMode: gameMode,
      adminSettings: ADMIN_SETTINGS,
      roundSummary: roundSummary
    });
  }
}

function circleRect(cx, cy, radius, rect) {
  const closestX = clamp(cx, rect.x, rect.x + rect.w);
  const closestY = clamp(cy, rect.y, rect.y + rect.h);
  return Math.hypot(cx - closestX, cy - closestY) < radius;
}

function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.log('Port ' + PORT + ' kullanımda, ' + (PORT + 1) + ' deneniyor...');
    PORT++;
    server.listen(PORT, "0.0.0.0");
  } else {
    console.error(e);
    process.exit(1);
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("Sunucu basladi: http://localhost:" + PORT);
  for (const url of getLanUrls()) console.log("LAN IP: " + url);
  if (SERVER_PASS) console.log("Sifre aktif");
  if (PUBLIC_HOST) {
    publicIp = PUBLIC_HOST;
    console.log("Public host: " + publicIp);
  } else {
    https.get("https://api.ipify.org", res => {
      let data = "";
      res.on("data", c => data += c);
      res.on("end", () => { publicIp = data.trim(); if (publicIp) console.log("Dis IP: " + publicIp); });
    }).on("error", () => {});
    https.get("https://icanhazip.com", res => {
      let data = "";
      res.on("data", c => data += c);
      res.on("end", () => { if (!publicIp) publicIp = data.trim(); });
    }).on("error", () => {});
  }
});

setInterval(tick, 1000 / TICK_RATE);

function getLanIps() {
  const ips = [];
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries || []) {
      if (entry.family === "IPv4" && !entry.internal) ips.push(entry.address);
    }
  }
  return ips.length ? ips : ["127.0.0.1"];
}

function getLanUrls() {
  return getLanIps().map(ip => "http://" + ip + ":" + PORT);
}

// UDP LAN BROADCAST - sunucu keşfi için
const dgram = require("dgram");
const udpSock = dgram.createSocket({ type: "udp4", reuseAddr: true });
const BROADCAST_PORT = 41234;
function getServerBroadcast() {
  const players = [];
  for (const [id, c] of clients) {
    if (c.connected && c.player && c.player.alive !== false) players.push(c.name);
  }
  const lobbyPlayers = clients.size;
  const phase = match ? (match.phase || "menu") : "menu";
  const mapName = match ? (match.mapName || "") : "";
  const gameMode = match ? (match.gameMode || "defuse") : "defuse";
  return JSON.stringify({
    name: SERVER_NAME,
    ip: getLanIps()[0] || "127.0.0.1",
    port: PORT,
    players: lobbyPlayers,
    alive: players.length,
    phase: phase,
    map: mapName,
    mode: gameMode,
    hasPassword: !!SERVER_PASS,
    id: SERVER_ID
  });
}
try {
  udpSock.bind(0, () => {
    udpSock.setBroadcast(true);
    setInterval(() => {
      const msg = Buffer.from(getServerBroadcast());
      udpSock.send(msg, 0, msg.length, BROADCAST_PORT, "255.255.255.255");
      for (const ip of getLanIps()) {
        const parts = ip.split(".");
        parts[3] = "255";
        udpSock.send(msg, 0, msg.length, BROADCAST_PORT, parts.join("."));
      }
    }, 2000);
    console.log("UDP broadcast aktif (port " + BROADCAST_PORT + ")");
  });
} catch (e) { console.log("UDP broadcast baslatilamadi:", e.message); }
