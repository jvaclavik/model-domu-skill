# Změny

## 0.2.0 – 2026-12-27
- Skutečné okolí domu z otevřených dat ČÚZK (`npm run okoli`, jen Česko): terén, sousední domy se střechami, stromy,
  rybníky, město a krajina do 14 km. Přesný sever a usazení podle katastru, hranice parcel, ruční model výrazných
  budov (`okoli.stavby`). Na web jde okolí jen přes `npm run build:s-okolim`, protože prozrazuje polohu.
- Zoom a posun z velké výšky; klik na kompas natočí na sever.
- Panáček: přetáhnout kamkoli, běh (Shift), třikrát rychlejší běh (Option/Alt), skok, přikrčení, dveře klávesou E,
  joystick na dotykovém displeji.
- Popisky: jeden vypínač pro všechny (P) a zvlášť místnosti, objekty a slunce.
- Klávesové zkratky s nápovědou (?), lišta s podlažími vpravo dole.
- Změna: vybraný nábytek se po 15° otáčí klávesami Q/W (dřív Q/E).

## 0.1.0 – 2026-12-08
- První verze: šablona projektu (Vite + three.js), ukázkový dům, datový formát domu, kontrola dat,
  nástroj na čtení PDF výkresů (`npm run vykres`), snímky modelu (`npm run snimek`), prohlížeč s patry,
  řezem, fasádami, procházkou, sluncem a stíny, měřením, PDF podkladem a editorem nábytku (≈ 90 položek).
- Licence GNU GPL v3 nebo novější.
