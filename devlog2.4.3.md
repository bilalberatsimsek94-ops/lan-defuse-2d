# LAN Defuse 2D — Bug Fix Chronicles

**v2.4.1 → v2.4.2 → v2.4.3**  
Toplam **19 bug** fixlendi.

---

## v2.4.1 — 9 Fix

**1. [CRITICAL] Kısmi frame bufferlaması (server.js)**  
Birden fazla WebSocket frame'i tek seferde gelince `Buffer.concat` patlıyordu.  
`_frameBuffer = null` → `Buffer.from(data)` yapıldı.

**2. [MEDIUM] Gamepad sticky boolean (game.js)**  
Gamepad tuşları bırakılınca hâlâ basılı kalıyordu.  
Ayrı `_gpState` objesi ile merge + disconnect temizliği eklendi.

**3. [LOW] Private server'lar listede görünüyordu (server.js)**  
`private: true` server'lar `/api/servers`'e sızıyordu. Filtre eklendi.

**4. [LOW] Ölü kod: burnUntil (server.js)**  
Kullanılmayan `burnUntil` değişkeni temizlendi.

**5. [MEDIUM] endRound timeout race (server.js)**  
5 saniyelik timer eski timer ile karışıp çift `endRound` çalıştırabiliyordu.  
`_roundTimer` + `clearRoundTimer()` ile eski timer iptal edildi.

**6. [LOW] Mobil aim joystick ölü değişkenler (game.js)**  
`_ajDX` / `_ajDY` kullanılmıyordu. Temizlendi.

**7. [MEDIUM] Kaydedilmiş şifre otomatik gönderilmiyordu (game.js)**  
WebSocket bağlanırken kayıtlı şifre artık otomatik gönderiliyor.

**8. [LOW] Gamepad bomba tuşu state takibi (game.js)**  
`_gpState._lastGrenadeBtn` ile son basılan tuş takip ediliyor.

**9. [LOW] Yerel oyuncu ölünce mermi doğrulama hatası**  
Geçmiş versiyonda fixlendi, kayıt düşüldü.

---

## v2.4.2 — 7 Fix

**1. [CRITICAL] Bot hareketi bozuk (server.js)**  
`moveMode: "legacy"` eklenmeyince botlar hedefe değil rastgele yöne gidiyordu.  
Fix: `bot.input`'e `moveMode: "legacy"` eklendi.

**2. [CRITICAL] Buffer.concat patlaması (server.js)**  
`_frameBuffer = null` → sonraki `Buffer.concat(null, ...)` TypeError.  
Fix: `Buffer.from(data)` ile sıfır uzunluklu buffer.

**3. [HIGH] Round arası bomba kaybı (server.js)**  
`savedGrenades = null` → bombalar her round sıfırlanıyordu.  
Fix: `prev && gameMode === "defuse" ? { ...prev.grenades } : null`

**4. [HIGH] Vote timer hep "10s" gösteriyordu (game.js)**  
Lokal `voteStartTime` + `Date.now()` countdown eklendi (12 → 0sn).

**5. [MEDIUM] Yanlış şifreye geri bildirim yoktu (game.js + lang.js)**  
Kırmızı border + hata mesajı eklendi. Input düzeltilince border sıfırlanıyor.  
`passwordWrong` çeviri anahtarı: TR "Hatalı şifre!", EN "Wrong password!".

**6. [LOW] Ölü değişkenler (game.js)**  
`mtEl` (duplicate), `_serverListCache` (atanmış okunmamış) — temizlendi.

**7. [LOW] passwordWrong çeviri anahtarı eksikti (lang.js)**  
TR/EN için eklendi.

---

## v2.4.3 — 3 Fix

**1. [CRITICAL] const PORT ile port auto-increment çalışmıyor (server.js)**  
`const PORT` → `PORT++` TypeError fırlatıyor, sunucu crash oluyordu.  
Fix: `const` → `let`.

**2. [HIGH] window.buyItem HTML onclick'i bloke ediyor (game.js)**  
HTML `onclick="buyItem(...)"` çağrısı için `window.buyItem` fonksiyonu hiç tanımlı değildi. JS loop'u HTML'i ezip geçersiz kılıyordu.  
Fix: `window.buyItem = function(cat, id) { ... }` eklendi, freeze kontrolü ile çalışıyor.

**3. [MEDIUM] Botlar flash bombasına karşı bağışıktı (server.js)**  
`flashedUntil` kontrolü botlarda yoktu.  
Fix: `updateBots`'a flash kontrolü eklendi; flash altındaki botun input'u blankleniyor.

---

## Build Notları

| Versiyon | Durum  | Çıktı |
|----------|--------|-------|
| v2.4.1   | ✅ Başarılı | `LAN Defuse 2D Setup 2.4.1.exe` |
| v2.4.2   | ✅ Başarılı | `LAN Defuse 2D Setup 2.4.2.exe` |
| v2.4.3   | ✅ Başarılı | `LAN Defuse 2D Setup 2.4.3.exe` |

*Not: v2.4.3 ilk build'de NSIS "Can't open output file" hatası verdi — `dist/` temizlenip yeniden derlendi.*

---

