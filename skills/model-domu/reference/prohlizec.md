# Prohlížeč modelu

Spuštění: `npm run nahled` (otevře prohlížeč) nebo `npm run dev` (jen server). Po uložení `src/dum/dum.ts`
se model sám přestaví (kamera zůstane). Panel vlevo nahoře (☰) má sekce:

- **Zobrazení**: celý dům / jedno podlaží, **řez** ve výšce 1,2 m (jako půdorys), popisky místností, terén,
  mřížka se souřadnicemi, podklad (PDF výkres pod podlažím) a jeho průhlednost.
- **Pohled**: 3D (otáčení levým tlačítkem, posun pravým, zoom kolečkem, dvojklik = přiblížit na bod),
  shora, fasády (horní/dolní/levá/pravá strana výkresu – popisek ukáže i světovou stranu podle `azimutSeveru`).
- **Slunce a stíny**: den v roce a čas → poloha slunce podle `poloha`; východ/západ; stíny zap/vyp. Kompas.
- **Nástroje**: 🚶 procházka (W/S/A/D nebo šipky, Shift rychleji, táhnutí myší = rozhlížení, Esc konec; stěny
  nepustí, schody vyjde), otevřít/zavřít všechny dveře (klik na dveře = jedny), **měření** (klikat body, Esc smaže),
  uložit obrázek (PNG).
- **Nábytek a zahrada**: režim úprav → klik vybere kus, táhnutí posune, šipky posun po 5 cm (Shift 1 cm),
  R otočí o 90°, Q/E o 15°, Delete smaže; přidat z katalogu (položí se do středu pohledu). Ukládá se samo
  do `src/dum/nabytek.json` (jen při `npm run dev`; na zveřejněném webu do prohlížeče návštěvníka a jde stáhnout).
- **Kontrola dat**: stejné nálezy jako `npm run kontrola`.
- Klik na cokoli ukáže ve stavovém řádku, co to je (stěna + id, místnost + plocha, okno + rozměr).

## Parametry adresy (sdílení pohledu, snímky)
| Parametr | Hodnoty |
|---|---|
| `pohled` | `perspektiva`, `shora`, `horni`, `dolni`, `leva`, `prava` (fasády podle strany výkresu) |
| `podlazi` | id podlaží (`1NP`…), `cely` = celý dům |
| `rez` | `1` / `0` – řez 1,2 m nad podlahou |
| `mrizka`, `popisky`, `teren`, `podklad` | `1` / `0` |
| `cas` | `2026-06-21T15:00` – datum a čas pro slunce |
| `chuze` | `1` (střed největší místnosti) nebo `x,z,smer` (smer ve stupních, 0 = nahoru po výkrese, 90 = doprava) |
| `panel` | `0` = bez panelu (čistý obrázek) |
Příklady: `?pohled=shora&podlazi=2NP&rez=1&mrizka=1`, `?pohled=dolni&teren=1`, `?chuze=5.2,6.4,180&cas=2026-12-21T12:00`.
Adresa se při změnách v panelu sama aktualizuje – uživatel ti může poslat odkaz na to, co vidí.

## Snímky pro tebe
`npm run snimek -- pracovni/nazev.png "<parametry>" [--velikost 1500,950] [--adresa http://localhost:5174]`
(vyžaduje běžící `npm run dev`). Chrome bez okna: PDF podklad se nestihne vykreslit – podklad ověřuj v nástroji
prohlížeče (Claude in Chrome), nebo požádej uživatele o snímek obrazovky. V konzoli prohlížeče je `window.model`
(objekt prohlížeče): `model.nastav({ pohled: 'shora', rezim: '1NP', rez: true })`, `model.snimekPng()`.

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
- **Venku:** auto, zahradniStul, gril, lehatko, ohniste, popelnice
- **Zahrada:** zahonMaly, zahonVelky, truhlikBeton, vyvysenyZahon, lavickaZahradni, altan
- **Stromy:** listnatyStrom, ovocnyStrom, briza, jehlicnan, tuje, ker, kerKvetouci, zivyPlot1 (`seed` mění tvar)
Rozměry a popis: `KATALOG` v `src/nabytek/katalog.ts` (`w` × `d` = šířka × hloubka, střed v `x, z`).
Kus „na míru“ (vestavěná skříň, kuchyň do L): nejjednodušší je skládat z existujících (linka + linkaKratka otočená),
nebo přidat typ do katalogu – vzor je v `src/nabytek/kusy.ts` (funkce `postav(g, p)` staví do skupiny `g` v metrech,
střed dole v [0, 0, 0], „předek“ ve směru +z).

## Rozšíření enginu (když data nestačí)
- Engine je v `src/engine/`: `stavba.ts` (data → skupiny modelu), `steny.ts` (stěny, rohy, otvory, výplně),
  `geometrie.ts` (pomocné tvary: `kvadr`, `hranol` – vytažený půdorys, `deskaVRovine` – deska libovolnou
  rovinou, `orizni`), `materialy.ts`, `viewer.ts` (prohlížeč), `kontrola.ts`.
- Nový druh prvku: přidej pole do `typy.ts` (s komentářem), stavbu do `stavba.ts` do správné skupiny
  (`sk(podlazi)`, `'strecha'`, `'venku'` – kvůli skrývání pater), objektu dej `userData.info` (popis při kliknutí)
  a stíny (`nastavStin`). Pak `npm run typecheck`.
- Pro jednorázovou věc (vikýř, oblouk, točité schody) je často jednodušší funkce přímo v `src/dum/` vracející
  `kvadry`/`desky`/`strechy` – engine zůstane netknutý a aktualizace skillu ho nepřepíše.
- Každou změnu enginu zapiš do `poznamky_pro_skill.md` v projektu (co, proč, který soubor) – při aktualizaci
  skillu se engine přepíše a změnu bude potřeba přenést; případně ji navrhni autorovi skillu.
