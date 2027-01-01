# LAN Defuse 2D — Devlog v2.4.3 → v2.5.1

**v2.4.3 → v2.5.1**  
Yeni özellikler + bug fixler + Android APK desteği.

---

## v2.4.3 → v2.5.1 — Yeni Özellikler

### 1. [FEATURE] Kapı Mekaniği Düzeltmesi — Ulusal Haritası (server.js)
Kapıların karşısındaki duvarlar oyuncunun geçmesini engelliyordu.  
4 duvar split edilerek kapı aralıkları açıldı + park duvarı genişletildi.  
Kapı yükseklikleri `h:12` → `h:25` olarak artırıldı.

| Konum | Eski | Yeni |
|-------|------|------|
| Downtown alt duvar | `{300,525,600×25}` | `{300,525,460×25}` + `{820,525,80×25}` |
| Shopping alt duvar | `{1100,475,500×25}` | `{1100,475,120×25}` + `{1280,475,320×25}` |
| Industrial üst duvar | `{200,750,400×25}` | `{200,750,260×25}` + `{520,750,80×25}` |
| Residential üst duvar | `{1000,750,600×25}` | `{1000,750,480×25}` + `{1540,750,60×25}` |
| Park kuzey duvarı | `{700,600,400×25}` | `{700,600,60×25}` + `{820,600,280×25}` |

### 2. [CRITICAL] Kapı Toggle Edge Detection (server.js:1353)
`tryDoor()` fonksiyonu `input.use` basılı tutulduğunda kapıyı birden fazla kez açıp kapıyordu (30Hz tick rate).  
Rising edge kontrolü eklendi: `client._prevUse` flag ile sadece `false→true` geçişinde toggle çalışır.

### 3. [HIGH] ESC Pause Menüsü Hızlı Kapanma Düzeltmesi (game.js)
`updateMenuState()` her 30Hz'de çağrılıp menüyü kapatıyordu.  
`pauseMenuOpen` flag eklendi — ESC menüsü açıkken `updateMenuState()` erken dönüyor.  
`ingamePauseOverlay` menüler listesinden çıkarıldı.

### 4. [FEATURE] UI Düzenleme Sistemi (game.js + style.css + index.html)
Tamamen yeniden yapılandırılmış sürükle/biçimlendir sistemi:

- **UI DÜZENLE butonu** — Ayarlar menüsünde sarı renkli buton
- **Düzenleme modu** — `data-ui-widget` olan tüm elemanlar sürüklenir/boyutlandırılabilir
- **Sürükleme** — `transform: translate()` ile çalışıyor (her pozisyonda)
- **Boyutlandırma** — Köşedeki sarı koldan拖拽 ile
- **Widget ekleme paneli** — +12 ek eleman:
  - Ateş, Eğil, Şarjör, Kullan, Bomba butonları
  - Hareket/Nişan joystick
  - Can/Zırh/Mermi/Para/Silah göstergeleri
- **Kaydet/Sıfırla** — `localStorage`'a `ld2d_ui_layout` key'inde
- **Canvas engeli** — `uiEditorActive` süresince canvas mousedown/mousemove engellendi
- **Z-index** — Editör overlay z-index: 55 (ana menü: 50)

### 5. [FEATURE] Nişan Joystick — Mobil (game.js)
İkinci joystick ekranın sağ altında — nişan hedefini hareket ettirir.  
Touchstart/Move ile hassasiyet kontrolü, touchend'de reset.

### 6. [FEATURE] Sunucu IP Girişi (game.js + index.html)
Ana menüye sunucu IP alanı + "BAGLAN" butonu eklendi.  
`customServerHost` localStorage'a kaydedilir, tekrar girmeye gerek yok.

### 7. [FEATURE] Sunucu Tarama — UDP Broadcast (server.js + game.js + index.html)
- **Server**: Her 2 saniyede UDP broadcast (port 41234) — sunucu adı, IP, port, oyuncu sayısı, harita, faz bilgisi
- **Client**: "SERVER TARA" butonu, 3 saniye ağ tarıyor, bulunan sunucuları kartlar halinde gösteriyor
- Tıklayınca otomatik bağlanma
- Şifreli sunucular kilit ikonuyla gösteriliyor

### 8. [FEATURE] Android APK — Capacitor (yeni)
- Android SDK kuruldu (command-line tools, build-tools 34, platform-tools)
- JDK 21 kuruldu (Microsoft OpenJDK)
- Capacitor ile `android/` projesi oluşturuldu
- `usesCleartextTraffic="true"` — ws:// bağlantısına izin
- **LanDiscovery.java** — Native Java UDP broadcast dinleme plugin
- **MainActivity.java** — Plugin register
- APK: `LAN-Defuse-2D.apk` (~4MB)

### 9. [FEATURE] Sunucu Tarama — Electron preload (game.js + preload.js + main.js)
- `electron/preload.js` — `contextBridge` ile `window.electronScan` API
- `electron/main.js` — `ipcMain.handle` ile ana süreçte UDP tarama
- PC'de de "SERVER TARA" butonu çalışıyor

### 10. [FIX] Electron Instance Kilidi (main.js)
`requestSingleInstanceLock` — Aynı anda 2 instance açılması engellendi.  
Signal handlers (`SIGTERM/SIGINT/SIGHUP`) ile temiz kapanma.

---

## Versiyonlama

| Dosya | Eski | Yeni |
|-------|------|------|
| `package.json` | 2.4.3 | 2.5.1 |
| `package-lock.json` | 2.4.3 | 2.5.1 |
| `index.html` | v2.4.3 | v2.5.1 |
| `lang.js` (TR+EN) | v2.4.3 | v2.5.1 |
| `build.gradle` | 1.0 | 2.5.1 (versionCode 251) |

---

## Build Notları

| Çıktı | Durum | Boyut |
|-------|-------|-------|
| `LAN Defuse 2D Setup 2.5.1.exe` | ✅ Başarılı | 78.1 MB |
| `LAN-Defuse-2D.apk` | ✅ Başarılı | ~4 MB |

---

*Notlar:*
- *Android SDK: `C:\Android\Sdk` — JDK 21: `C:\Java\jdk-21.0.4+7`*
- *Electron preload: `contextIsolation: true` + `ipcMain/ipcRenderer` pattern*
- *NSIS: `oneClick: false` — kurulum sihirbazı ile*
- *Kapı testi: `test-door.js` ile unit test doğrulandı*
