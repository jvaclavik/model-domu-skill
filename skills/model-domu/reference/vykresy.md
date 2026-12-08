# Jak číst české stavební výkresy

## Co v projektu bývá
- **Dokumentace pro stavební povolení (DSP / DPS)**, část D.1.1 Architektonicko-stavební řešení: technická zpráva,
  **půdorysy** (1.PP, 1.NP, 2.NP, podkroví, střecha), **řezy** (A-A', B-B'), **pohledy** (severní, jižní…),
  výpisy (okna, dveře, klempířské prvky), skladby konstrukcí. Část C: **situace** (pozemek, sever, výšky, napojení).
- Popisové pole (vpravo dole): název výkresu, **měřítko** (1:50 půdorysy, 1:100 pohledy, 1:200–1:500 situace), datum.
- NP = nadzemní podlaží (1.NP = přízemí), PP = podzemní (sklep).

## Nástroj `npm run vykres`
| Příkaz | K čemu |
|---|---|
| `info X.pdf` | stránky, formát (mm), otočení, jestli je textová vrstva |
| `nahled X.pdf -s 1` | celá stránka s mm mřížkou (po 10 mm) → orientace, kde co je |
| `vyrez X.pdf -s 1 --oblast x1,y1,x2,y2 [--dpi 300]` | výřez s mm mřížkou, ostrý (dpi se samo zvedne) |
| `vyrez … --pocatek X,Y --meritko 50 [--krok 0.5]` | výřez s mřížkou **v metrech modelu** |
| `cary X.pdf -s 1 [--oblast …] [--min-tl 1.5] [--min-delka 5] [--pocatek … --meritko …]` | tlusté čáry (řezané stěny) jako souřadnice |
| `texty X.pdf -s 1 [--hledej regex]` | text, pokud ho PDF má (z CADu často ne) |
| `prevod --pocatek X,Y --meritko 50 x,y …` | přepočet bodů papír (mm) → model (m) |
Souřadnice na papíře = mm od levého horního rohu stránky **tak, jak se zobrazuje** (otočené stránky se otočí).
Obrázky jdou do `pracovni/` – prohlédni si je nástrojem Read. Výřez drž rozumně malý (např. 60 × 40 mm), ať
jsou kóty čitelné; na celou stránku je `nahled`.

## Půdorys
- **Řezané stěny** = tlusté čáry se šrafou/výplní; tloušťku zjistíš z kóty nebo legendy materiálů
  (např. „POROTHERM 30 + EPS 150“ = 300 + 150 mm). Příčky 100–150 mm. Zateplení bývá kreslené tenčí šrafou vně.
- **Kóty** v mm (bez jednotky). Řetězce kót: vnější (celkové rozměry, osy otvorů, pilíře) a vnitřní (místnosti).
  Součet řetězce má dát celkovou kótu – dobrá kontrola, že čteš správně. Kóty mají přednost před odměřením.
- **Okna a dveře**: u otvoru zlomek nebo dvojice `š/v`, např. `1250/1500` = šířka 1250, výška 1500 mm.
  Někdy jen značka (O1, D3) → výpis oken/dveří. Parapet: `P=900` / `PAR. 900`, jinak řez nebo pohled.
  Rozměr bývá **stavební otvor** (zdivo). Dveře: oblouk ukazuje, kam se otvírá křídlo a kde je pant.
- **Výškové kóty**: `±0,000` (čistá podlaha 1.NP), `+2,900`, `−0,150` (venkovní terén, terasa). Údaj v metrech.
  Někdy i nadmořská výška: `±0,000 = 312,450 m n. m. Bpv`.
- **Místnosti**: číslo (101, 1.01), název, plocha m², nášlapná vrstva, někdy světlá výška. Tabulka místností
  na výkrese = kontrolní plochy pro `npm run kontrola`.
- **Schodiště**: šipka ve směru stoupání, zápis `16 × 172,5/280` = 16 výšek po 172,5 mm, stupeň 280 mm. Řez
  půdorysem (šikmá čára) = 1,2 m nad podlahou; nad ní čárkovaně. Počet stupňů × výška = konstrukční výška podlaží.
- **Čárkovaně**: co je nad řezem (průvlak, strop, přesah střechy, horní skříňky), nebo zrušené konstrukce (bourání).
- Stavební úpravy: černě stávající, červeně/šrafou nové, žlutě/čárkovaně bourané – ověř legendu a ptej se, co platí.

## Řez
- Výšky: čistá podlaha každého podlaží, horní hrana stropu, podhled, okap (průnik střechy s lícem stěny), hřeben,
  atika, základy, terén u domu. **Konstrukční výška** = podlaha → podlaha nad ní. **Strop** v modelu = konstrukční
  výška − světlá výška (deska + podlahy).
- Sklon střechy (°) a skladba střechy; přesah u okapu. Parapety a nadpraží oken v řezaných stěnách.

## Pohledy
- Okna na fasádě (kontrola polohy a výšky), barvy a materiály fasády (legenda: „omítka RAL 9010“, „obklad dřevo“),
  sokl, komín, střešní krytina, okapy, zábradlí. Severní pohled = fasáda **obrácená k severu**.

## Situace
- Hranice pozemku, dům na pozemku (odstupy), **šipka severu** → `azimutSeveru` (o kolik stupňů je „nahoru na
  výkrese“ otočeno od skutečného severu po směru hodin), zpevněné plochy, oplocení, výškové body terénu,
  přípojky. Měřítko jiné než u půdorysu – počátek a měřítko urči zvlášť (roh domu i tady).
- Poloha (lat/lon) pro slunce stačí na obec: zjisti z adresy nebo se zeptej; na web ji nedávej.

## Typické pasti
- Výkres otočený na stránce (popisové pole na kratší straně) – `info` ukáže otočení; souřadnice berou zobrazení.
- Dva půdorysy na jedné stránce, nebo půdorys a řez vedle sebe – každý má vlastní počátek.
- Kóta zateplení zvlášť (např. `150 | 300`) – obvod v modelu je vnější líc **včetně** zateplení.
- „Světlá“ vs. „konstrukční“ výška; výška okna stavební vs. rám.
- Měřítko na výkrese neodpovídá tisku (A3 zmenšené z A1) → ověř přes `prevod` na celkovou kótu, ne slepě.
- Starý ruční výkres / sken: čáry nejsou vektory (`cary` nic nenajde) → jen výřezy a kóty; počítej s ±5 cm.
