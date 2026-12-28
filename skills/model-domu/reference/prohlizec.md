# Prohlížeč modelu

Spuštění: `npm run nahled` (otevře prohlížeč) nebo `npm run dev` (jen server). Po uložení `src/dum/dum.ts`
se model sám přestaví (kamera zůstane). Ovládání je ve dvou lištách dole, panely se otevírají nad nimi.

## Vlevo dole
- **Vrstvy**
  - *Popisky*: hlavní vypínač (P) a druhy: místnosti, objekty, slunce, hodnoty rozborů, úzká místa.
  - *Teplo*: odhad teploty v místnostech pro zvolený den a hodinu, tepelná ztráta při −12 °C.
  - *Osvětlení* (K): světlo ve výšce stolu ze svítidel, z oken, nebo obojí.
  - *Soukromí* a *Hluk*: odkud je na zahradu vidět a kde je klid. Objeví se, jen když má dům `ulice`
    nebo sousedy (`okoli`).
  - *Průchodnost*: nejkratší cesty mezi nábytkem, úzká místa pod 65 cm, místa, kam se nedá dojít.
  - *Zobrazení*: řez, dveře, svítidla, rozsvítit, terén, okolí, mřížka, výkres (PDF pod podlažím, jen při vývoji).
  - *Rozvody*: trasy z `rozvody` v datech domu; bez dat se nezobrazí.
- **Čas**: hodina, měsíc, rok a jejich přehrávání; slunce, stíny a jejich popisky; přehled stromů a jejich stáří.
- **Ovládání** (⋯, Tab), čtyři záložky:
  - *Návrh*: plochy podlaží, pohledy a fasády (se světovou stranou podle `azimutSeveru`), uložit obrázek, varianty rozmístění
    (zůstávají jen v prohlížeči, kde vznikly).
  - *Interiér*: seznam místností (klik na ně doletí), vybraný kus s přesnou polohou, úpravy a katalog.
  - *Pozemek*: plochy domu, zpevněných ploch a zeleně.
  - *Tipy*: nálezy rozborů a **kontrola dat** (stejné nálezy jako `npm run kontrola`).

Rozbory jsou odhady pro rozhodování, ne posudek. Řekni to uživateli, když se o ně opírá.

## Vpravo dole
- **Úpravy** (tužka, E): klik vybere kus, táhnutí posune; lišta u kusu ho otočí, zkopíruje, zamkne, smaže. Přibudou
  tlačítka zpět, znovu a katalog s náhledy. Ukládá se samo do `src/dum/nabytek.json` (jen při `npm run dev`;
  na zveřejněném webu do prohlížeče návštěvníka a v záložce Interiér jde stáhnout).
- **Podlaží**: zkratky pater, celý dům a půdorys shora; u každého je vidět jeho klávesa.
- **Nástroje**: úsporný režim (blesk), pravítko (víc bodů za sebou, Shift = podél osy, Backspace = bod zpět) a panáček.
- **Panáček**: klik = procházka domem, přetáhnout kamkoli (pokoj, střecha, zahrada, ulice) = začít tam. Stěny nepustí, schody vyjde.
  Klik zachytí myš k rozhlížení (jinak tažením), Esc ji uvolní a podruhé končí. Tab otevře Vrstvy i při chůzi.
  Na dotykovém displeji je joystick.

3D pohled: otáčení levým tlačítkem, posun pravým, zoom kolečkem k místu pod myší, dvojklik = doletět blíž. S okolím jde
odletět až 8 km daleko. Klik na kompas = natočit na sever. Klik na cokoli ukáže, co to je a jaké má rozměry.

## Klávesy (v prohlížeči nápověda: ?)
| Klávesa | Co dělá |
|---|---|
| 1 2 3 … | podlaží odspodu, poslední = celý dům |
| V, T, X | 3D pohled, půdorys shora, řez stěnami |
| Shift+N, O | natočit na sever, okolí |
| Tab | ovládání (při chůzi vrstvy) |
| P, Shift+P, N | všechny popisky, místnosti, objekty |
| D, L, B, K | všechny dveře, rozsvítit, svítidla, mapa osvětlení |
| S, H | slunce, stíny |
| [ ], { }, `,` `.` | čas ∓ 30 minut, datum ∓ týden, rok ∓ 1 |
| G | přehrát roky |
| F, M, E | projít se / konec, pravítko, úpravy |

Procházka: W/S/A/D nebo šipky, Shift běh, Option/Alt třikrát rychlejší běh, mezerník skok, C přikrčit, E dveře a světla,
kolečko šířka záběru.
Úpravy: Ctrl/⌘ Z zpět (se Shiftem znovu), Ctrl/⌘ D kopie, R 90°, Q/W 15°, šipky 5 cm (Shift 1 cm), Delete, Esc zruší výběr.

## Parametry adresy (sdílení pohledu, snímky)
| Parametr | Hodnoty |
|---|---|
| `pohled` | `perspektiva`, `shora`, `horni`, `dolni`, `leva`, `prava` (fasády podle strany výkresu) |
| `podlazi` | id podlaží (`1NP`…), `cely` = celý dům |
| `rez` | `1` / `0` – řez 1,2 m nad podlahou |
| `mrizka`, `popisky`, `teren`, `podklad`, `okoli` | `1` / `0` |
| `cas` | `2026-06-21T15:00` – datum a čas pro slunce |
| `chuze` | `1` (střed největší místnosti) nebo `x,z,smer` (smer ve stupních, 0 = nahoru po výkrese, 90 = doprava) |
| `svetla` | `1` = rozsvícená světla |
| `panel` | `0` = bez ovládání (čistý obrázek), `vrstvy`, `cas`, `ovladani` = otevřený panel |
Příklady: `?pohled=shora&podlazi=2NP&rez=1&mrizka=1`, `?pohled=dolni&teren=1`, `?chuze=5.2,6.4,180&cas=2026-12-21T12:00`.
Pohled, podlaží a řez se do adresy zapisují samy – uživatel ti může poslat odkaz na to, co vidí.

## Snímky pro tebe
`npm run snimek -- pracovni/nazev.png "<parametry>" [--velikost 1500,950] [--adresa http://localhost:5174]`
(vyžaduje běžící `npm run dev`). Chrome bez okna: PDF podklad se nestihne vykreslit – podklad ověřuj v nástroji
prohlížeče (Claude in Chrome), nebo požádej uživatele o snímek obrazovky. V konzoli prohlížeče je `window.model`
(objekt prohlížeče): `model.nastav({ pohled: 'shora', rezim: '1NP', rez: true })`, `model.snimekPng()`,
`model.nastavVrstvy({ teplo: { zap: true } })` a `model.stav` (co je zapnuté, včetně výsledků rozborů).

## Katalog nábytku (`typ` v `nabytek.json`)
- **Obývání:** pohovka, pohovka2, rohovaPohovka, pohovkaL, lenoskaP, lenoskaL, relaxPohovka, kreslo, konferencniStolek,
  tvStolek, tvStena, knihovna, koberec, krb, krbRohovy, kosDrevo, zaves, obrazy, rostlina, fikus
- **Jídelna:** stul, stulKulaty, stulKulatyMaly, zidle
- **Kuchyň:** linka, linkaKratka, linkaPodOknem, kuchynLinka, kuchynVysoke, ostruvek, ostruvekBeton, lednice, barovaZidle
- **Ložnice:** postel180, postel90, nocniStolek, skrin, satniSkrin, komoda
- **Pracovna:** psaciStul, kancelarskaZidle, lavice
- **Koupelna:** vana, sprcha, wc, umyvadlo, dvojumyvadlo, pracka, susicka
- **Technika:** zasobnik, tcVenkovni, nadrz200, rack, ponk, deskaNaradi, regal, skrinDilna, zasuvkovaSkrin
- **Světla:** lampaKoule, svetloStropni, svetloBodove, lustr (visí ze stropu), lampaStojaci, lampaStolni, svetloNastenne,
  svetloFasada, sloupekZahradni, svetloZemni
- **Rostliny:** monstera, sansevierie, potos, potosZavesny, strelicie, olivovnik
- **Venku:** auto, zahradniStul, gril, lehatko, slunecnik, ohniste, popelnice
- **Zahrada:** zahonMaly, zahonVelky, truhlikBeton, vyvysenyZahon, lavickaZahradni, altan
- **Stromy:** listnatyStrom, ovocnyStrom, briza, jehlicnan, tuje, ker, kerKvetouci, zivyPlot1, dub, javorJaponsky, orech,
  ginkgo, svestka, tresen, hruska, broskev, serik, rybiz, rakytnik (`seed` mění tvar, `vysazeno` a `vyska0` stáří – viz `data.md`)
Rozměry a popis: `KATALOG` v `src/nabytek/katalog.ts` (`w` × `d` = šířka × hloubka, střed v `x, z`).
Kus „na míru“ (vestavěná skříň, kuchyň do L): nejjednodušší je skládat z existujících (linka + linkaKratka otočená),
nebo přidat typ do katalogu – vzor je v `src/nabytek/kusy.ts` (funkce `postav(g, p)` staví do skupiny `g` v metrech,
střed dole v [0, 0, 0], „předek“ ve směru +z).

## Rozšíření enginu (když data nestačí)
- Engine je v `src/engine/`: `stavba.ts` (data → skupiny modelu), `steny.ts` (stěny, rohy, otvory, výplně),
  `geometrie.ts` (pomocné tvary: `kvadr`, `hranol` – vytažený půdorys, `deskaVRovine` – deska libovolnou
  rovinou, `orizni`), `materialy.ts`, `teren.ts` (výška terénu), `okoli.ts` (sousedé, stromy, krajina), `vyska.ts` (zoom a posun z dálky),
  `chuze.ts` (procházka a kolize), `viewer.ts` (prohlížeč), `rozbory.ts` (výpočty tepla, světla, soukromí,
  hluku a cest), `mapy.ts` (jejich vykreslení a rozvody), `kontrola.ts`.
- Ovládání je v `src/ui/`: `lista.ts` (lišty dole, pravítko, nápověda), `vrstvy.ts`, `cas.ts`, `ovladani.ts`, `galerie.ts` (katalog),
  `morf.ts` (překreslení). Tlačítka mají `data-a` = akce v `src/main.ts`; co je zapnuté, drží jen `model.stav`.
- Nový druh prvku: přidej pole do `typy.ts` (s komentářem), stavbu do `stavba.ts` do správné skupiny
  (`sk(podlazi)`, `'strecha'`, `'venku'` – kvůli skrývání pater), objektu dej `userData.info` (popis při kliknutí)
  a stíny (`nastavStin`). Čím má chodec projít, tomu dej `userData.pruchozi = true`. Pak `npm run typecheck`.
- Pro jednorázovou věc (vikýř, oblouk, točité schody) je často jednodušší funkce přímo v `src/dum/` vracející
  `kvadry`/`desky`/`strechy` – engine zůstane netknutý a aktualizace skillu ho nepřepíše.
- Každou změnu enginu zapiš do `poznamky_pro_skill.md` v projektu (co, proč, který soubor) – při aktualizaci
  skillu se engine přepíše a změnu bude potřeba přenést; případně ji navrhni autorovi skillu.
