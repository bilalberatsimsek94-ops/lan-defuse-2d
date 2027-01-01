# LAN Defuse 2D

Hafif, LAN uyumlu, ustten gorunumlu 2D bomba imha oyunu (CS tarzi). **Electron (Windows)** ve **Android (APK)** destekli — APK'nin icinde **gomulu Node.js oyun sunucusu** calisir, PC gerekmez!

## Ozellikler

- 🎯 CS tarzi 2D gameplay: ekonomi, alisveris, bomba kurma/imtihan etme
- 👥 LAN multiplayer (30Hz sunucu tick, 15Hz client input) + bot destegi
- 📱 **Android APK** — telefon hem sunucu hem istemci olabilir (gomulu Node.js sunucusu)
- 🖥️ **Windows (Electron)** — tek tiklama kurulum, otomatik sunucu
- 🔍 **SERVER TARA** — UDP broadcast ile agdaki sunuculari otomatik bulma
- 🆔 10 haneli Sunucu ID ile uzak baglanti
- 🎮 Gamepad + dokunmatik kontrol (joystick) destegi
- 🎨 UI editor — HUD elemanlarini surukle/boyutlandir, localStorage'a kaydet
- 🌐 TR / EN dil destegi

## Hızlı Başlangıç (Windows)

1. **Node.js** kur (https://nodejs.org)
2. `npm install`
3. `start-app.bat` calistir — sunucu otomatik baslar
4. Ana menuden **OYUN OLUSTUR**, arkadaslarin **OYUNA KATIL** ile IP girer

## Android (APK)

APK icinde Node.js 18 runtime + oyun sunucusu gomuludur:

1. `npm install`
2. `npx cap sync android`
3. `cd android && gradlew assembleDebug` (JAVA_HOME + ANDROID_HOME gerekli)
4. `android/app/build/outputs/apk/debug/app-debug.apk` dosyasini telefona kur
5. Ana menude **YEREL SUNUCU** butonuna bas — gomulu sunucuya baglanir
6. Ayni agdaki diger cihazlar **SERVER TARA** ile bu sunucuyu bulabilir

## Teknoloji

| Katman | Teknoloji |
|---|---|
| Client | Vanilla JS + Canvas (HTML/CSS) |
| Sunucu | Node.js (sadece built-in moduller: http, crypto, dgram, os) |
| WebSocket | Elle implemente (ham TCP + RFC6455 framing) |
| Desktop | Electron 28 + electron-builder (NSIS) |
| Mobil | Capacitor 8 + @capawesome/capacitor-nodejs (Node.js 18 runtime) |
| Kesif | UDP broadcast (port 41234) |

## Karsilastirmalar

- `PORT` — sunucu portu (varsayilan 3000)
- `SERVER_PASS` — sunucu sifresi (opsiyonel)
- `SERVER_NAME` — sunucu adi

## Lisans

MIT
