# LAN Defuse 2D

Hafif, LAN uyumlu, ustten gorunumlu bomba imha oyunu.

## Calistirma

1. **Node.js** kur (https://nodejs.org)
2. `start-app.bat` dosyasini calistir
3. Uygulama acilir, sunucu kendiliginden baslar
4. Ana menuden **"OYUN OLUSTUR"** ile mac baslat
5. Arkadaslarin da ayni uygulamayi acip **"OYUNA KATIL"** ile IP girip baglanir
6. Host'un IP'si ana menude gorunur, **KOPYALA** butonuyla kopyalanabilir

## Uygulamayi Derleme (itch.io icin)

```bat
npm install
npm run build:win
```

`dist/` klasorunde `.exe` kurulum dosyasi olusur.

## Sunucu Sifresi

```bat
set GAME_PASSWORD=lan123
npx electron .
```

## Kontroller

| Tus | Islem |
|-----|--------|
| WASD | Hareket |
| Shift | Sessiz yuru |
| Mouse | Nisan |
| Sol tik | Ates |
| R | Sarjor degistir |
| E | Bomba kur / imha / silah al / kapi ac |
| Q | Silah birak |
| G / F / V / B | HE / Flas / Duman / Molotov |
| SPACE | Olunce baska oyuncuyu izle |
| Enter | Sohbet (Shift+Enter = takim) |

## Ozellikler

- 3 harita (Fabrika, Ofis, Avlu) — mac basinda oylama
- A ve B bomba bolgeleri
- 4 silah: tabanca, tufek, pompali, keskin nisanci
- Ekonomi ve alisveris menusu
- Zirh, imha kiti, kafa vurusu
- Duman, flas, HE, molotov
- Bot (0-8), 3 zorluk
- 13 round mac, devre arasi takim degisimi, uzatma
- Lobide hazir ol, kill feed, crosshair, spectate, sohbet
- Ping gostergesi
