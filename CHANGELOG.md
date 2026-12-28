# Změny

## 0.3.0 – 2026-12-28
- Nové ovládání: lišty dole (Vrstvy, Čas, Ovládání; úpravy, podlaží, nástroje) místo jednoho dlouhého panelu.
  Funguje i při procházce a na telefonu.
- Rozbory domu: teplo, osvětlení a průchodnost mezi nábytkem. Rozbory zahrady: soukromí a hluk z ulice.
- Rozvody (topení, voda, kanalizace, elektřina) z dat domu, za zdmi slabší.
- Čas: osa dne a roku, přehrávání dne, roku i let; stromy rostou, kvetou, plodí a shazují listí.
- Úpravy: zpět a znovu, kopie, zamčení kusu, katalog s náhledy, varianty rozmístění.
- Světla se dají rozsvítit, měření jde přes víc bodů, úsporný režim pro slabší počítače.
- Nové druhy stromů a keřů, slunečník, propracovanější gril.
- V datech domu nově `ulice` a `rozvody`, u nábytku `vysazeno`, `vyska0` a `zamceno`.
- Nový ukázkový dům se zařízením, zahradou, ulicí a sousedy.
- Oprava: otvor nad schodištěm (`otvoryVPodlaze`) už nezakrývá podlaha místnosti v patře.
- Demo stránka v `demo/`, připravená pro Vercel i Netlify.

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
