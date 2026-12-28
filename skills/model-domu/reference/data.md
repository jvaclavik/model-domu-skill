# Data domu (`src/dum/dum.ts`)

Celý dům je jeden objekt `DUM` typu `Dum`. Přesná definice všech polí s komentáři je v
`src/engine/typy.ts` – při pochybnosti čti tam. Ukázkový dům v šabloně je funkční vzor všeho podstatného.
Nábytek je zvlášť v `src/dum/nabytek.json` (zapisuje ho i editor v prohlížeči).

## Souřadnice a jednotky
- Metry. `[x, z]` v půdorysu: **x doprava, z dolů po výkrese**; `y` = výška. ±0,000 = čistá podlaha 1. NP = `y 0`.
- Počátek `[0, 0]` = levý horní vnější roh domu (vč. zateplení) na půdorysu 1. NP.
- Kóty v mm → ÷ 1000, nebo `kota(1250, 300, 1250)` = 2,8 (součet řetězce).
- Obdélník `[x1, z1, x2, z2]`; mnohoúhelník `[[x, z], …]` (pořadí bodů libovolné).
- Výšky drž v konstantách nahoře (`P1`, `V1`, `P2`…) a odvozuj (`P2 = P1 + V1`), ať jde výška změnit na jednom místě.

## Podlaží
```ts
{ id: '1NP', nazev: '1. NP', uroven: 0, vyska: 2.9, strop: 0.25, obrys: DESKA }
{ id: '2NP', nazev: '2. NP', uroven: 2.9, vyska: 2.75, strop: 0.3, obrys: DESKA, otvoryVPodlaze: [obdelnik(4.3, 0.45, 7.5, 1.4)] }
{ id: '1PP', nazev: 'Sklep', uroven: -2.6, vyska: 2.6, … }      // sklep pod terénem
{ id: 'podkrovi', nazev: 'Podkroví', uroven: 5.65, vyska: 2.6, bezStropu: true }   // pod šikmou střechou
```
- `vyska` = konstrukční (podlaha → podlaha nad); výchozí výška stěn podlaží. `strop` = deska + podlaha nad (výchozí 0,3).
- `obrys` = vnější líc nosného zdiva **bez** zateplení → z něj podlahová deska i strop. Chybí-li, deska se nekreslí.
- `otvoryVPodlaze` = díra v podlaze **tohoto** podlaží (schodiště zespodu, galerie).
- Strop nejvyššího podlaží patří ke skupině „střecha“ (skryje se s ní). Podkroví: `bezStropu: true`.

## Stěny
```ts
stena(podlazi, od, do, tl, otvory?, navic?)       // čára = osa stěny
obvod(podlazi, body, { tl, fasada?, material?, vyska?, odY?, otvory?: { [hrana]: Otvor[] }, popis? })
```
- `obvod`: body po **vnějším líci** po směru hodinových ručiček (na výkrese). Vznikne stěna pro každou hranu
  (id `1NP-o0`, `1NP-o1`…), hrana *i* vede z bodu *i* do bodu *i+1*. U obdélníku od levého horního rohu:
  0 = horní (→), 1 = pravá (↓), 2 = dolní (←), 3 = levá (↑). `od` otvoru se měří **od začátku hrany ve směru hrany**
  – u dolní hrany tedy zprava!
- `tl` = celková tloušťka vč. `fasada` (zateplení + omítka, obklad). `fasada: { tl: 0.15, material: 'omitka', odY: -0.3 }`
  – `odY` = kde vrstva začíná vůči podlaze (sokl nebo přetažení pod terén).
- `strana`: kde leží zadaná čára vůči tloušťce při pohledu od `od` k `do`: `'osa'` (výchozí), `'vlevo'`, `'vpravo'`.
  `obvod` nastaví `'vpravo'` sám (vnější líc, po směru hodin → zeď leží uvnitř).
- Rohy: kde se **koncovými body** potkají právě dvě stěny stejného podlaží, roh se sám zkosí (pokos). T-spoj: vnitřní
  stěnu ukonči na líci druhé stěny (nebo klidně v její ose – překryv nevadí).
- `vyska` a `odY`: nadezdívka v podkroví (`vyska: 1.2`), zídka, stěna od jiné výšky. Obvodové stěny nejnižšího
  podlaží sahají samy až k terénu.
- `material`: povrch (výchozí `'malba'`; venkovní líc bez fasády `'omitka'` apod.). `venku: 'vlevo'|'vpravo'` jen když
  automatika (strana dál od středu podlaží) netrefí – typicky stěna garáže nebo terasy.

## Otvory
```ts
okno(od, sirka, vyska, parapet = 0.9, navic?)        // { kridla: [1, 2, 1], pricka: 1.6, popis }
dvere(od, sirka = 0.8, { otevira, pant, vyska })     // vnitřní, výška 1,97
vstupni(od, sirka = 1.0, vyska = 2.1, navic?)
balkonove(od, sirka, vyska = 2.2) / posuvne(od, sirka, vyska = 2.2)   // HS portál
pruchod(od, sirka, vyska = 2.0) / garazova(od, sirka = 2.5, vyska = 2.125)
```
- `od` = vzdálenost začátku otvoru od bodu `od` stěny podél zadané čáry (osa, u obvodu vnější líc).
  Prakticky: přečti v model-mřížce souřadnici hrany otvoru a odečti souřadnici začátku stěny.
- Rozměr = stavební otvor. `parapet` = spodní hrana nad podlahou podlaží.
- `otevira: 'vlevo'|'vpravo'` = na kterou stranu stěny křídlo jde (při pohledu od `od` k `do`); `pant: 'od'|'do'` =
  u kterého konce otvoru je pant. Ověř ve snímku shora (oblouk na výkrese vs. otevřené křídlo – klik na dveře v prohlížeči).
- Kontrola hlásí otvor mimo stěnu, přes jiný otvor, nebo podezřelé rozměry (mm místo m).

## Místnosti
```ts
{ cislo: '101', nazev: 'Obývací pokoj', podlazi: '1NP', obrys: [0.45, 4.75, 10.55, 8.05], plocha: 33.33, podlaha: 'drevo' }
```
- `obrys` po vnitřních lících stěn (světlé rozměry); u příčky v ose x = 3,5 s tl 0,125 je líc 3,4375 / 3,5625.
- `plocha` z tabulky místností → kontrola porovná (> 3 % a > 0,3 m² = varování). Ve výkresech bývá plocha
  bez omítek nebo i s dveřními nikami – malá odchylka je normální, velká = chyba stěny.
- `podlaha`: materiál nášlapné vrstvy (výchozí `'drevo'`). Popisek se ukazuje uprostřed.

## Desky, schodiště, zábradlí
```ts
desky: [{ obrys: [11, 2, 13, 4.5], y: 2.9, tl: 0.2, material: 'beton', skupina: '2NP', popis: 'Balkon' }]
schodiste: [{ podlazi: '1NP', konstrukce: 'deska', ramena: [
  { od: [3.6, 0.9], smer: 'x+', sirka: 0.9, stupnu: 9, vyskaStupne: 0.172, hloubkaStupne: 0.28 },
  { od: [6.2, 1.8], smer: 'z+', sirka: 0.9, stupnu: 8, vyskaStupne: 0.172, hloubkaStupne: 0.28, y0: 9 * 0.172 } ],
  podesty: [{ obrys: [5.75, 0.45, 6.65, 1.35], y: 9 * 0.172 }] }]
zabradli: [{ podlazi: '2NP', body: [[4.3, 1.4], [7.54, 1.4]], vyska: 1.0, druh: 'tyce' }]
```
- Rameno: `od` = **střed nástupní hrany prvního stupně**, `smer` = kam stoupá (`x+` doprava, `z+` dolů po výkrese),
  `stupnu` = počet výšek („16 × 172/280“ → 16). Poslední výška je podlaha/podesta (nekreslí se, `posledniStupen`
  to změní). Druhé rameno: `y0` = výška podesty. Kontrola hlídá součet výšek vs. výšku podlaží a pravidlo 2h + b.
- Zábradlí podél schodů: třetí číslo bodu = výška spodku nad podlahou (`[x, z, 1.2]`), mezi body stoupá.
- Točité schodiště engine nemá – rozlož na krátká ramena s podestami, nebo `kvadry`, nebo rozšiř engine.

## Střechy
```ts
{ typ: 'sedlova', obdelnik: [0, 0, 11, 8.5], hreben: 'x', okap: P2 + V2 + 0.35, sklon: 35, presah: 0.6, presahStit: 0.4, material: 'taskaCerna' }
{ typ: 'valbova', … } / { typ: 'pultova', spad: 'z+', … }
{ typ: 'plocha', obrys: [...], y: 6.2, tl: 0.4, atika: 0.5, material: 'strechaPlocha' }
```
- `obdelnik` = vnější líc stěn pod střechou (bez přesahu); `okap` = absolutní výška horního povrchu střechy nad
  lícem stěny (z řezu: průsečík střechy s vnějším lícem); `sklon` ve stupních. Štíty a nadezdívky se dozdí samy
  (`stity: false` je vypne). Výšku hřebene si spočítej a porovnej s řezem.
- L-půdorys = dvě střechy (hlavní + křídlo); průnik se jen prolne – na „vizualizační“ přesnost stačí.
- Vikýř, vlašák, mansarda: kombinace střech + `kvadry`/`desky`, nebo rozšíření enginu (`reference/prohlizec.md`).

## Okolí
```ts
teren: { body: [[-8, -6, -0.15], [22, -6, -0.45], …], pozemek: [[-6, -5], [20, -5], …], okraj: 25 }
plochy: [{ obrys: [1.5, 8.5, 8.5, 11.5], y: -0.02, tl: 0.2, material: 'paluby', popis: 'Terasa' }]   // bez y leží na terénu
ploty: [{ body: [...], vyska: 1.5, druh: 'pletivo' | 'latky' | 'plny' | 'zivy', podezdivka: 0.3 }]
kvadry: [{ od: [7, 7, 3.2], do: [7.5, 9.3, 3.7], material: 'omitkaTmava', skupina: 'strecha', popis: 'Komín' }]
poloha: { lat: 49.8, lon: 15.5, azimutSeveru: 0 }
ulice: [{ body: [[-30, -9], [40, -9]], sirka: 5.5, chodnik: 1.5, hluk: 52 }]
rozvody: [{ druh: 'voda', popis: 'studená voda', barva: '#3e7fd6', body: [[9.8, -1.2, -6], [9.8, -1.2, 2], [9.8, 0.4, 2]] }]
```
- Terén: výškové body ze situace (y vůči ±0,000); mezi nimi se dopočítá; pod domem se srovná. Bez bodů `vyska: -0.3`.
- `kvadry` – cokoli hranatého: komín, sloupy, pergola, markýza, kontejner, sousední dům (`skupina: 'venku'`).
  `od`/`do` jsou protější rohy `[x, y, z]` – pozor, **y uprostřed**.
- `okoli` – ruční doplňky ke skutečnému okolí (`stavby`, `vynechat`); samotné okolí vytvoří `npm run okoli`, viz `okoli.md`.
- `ulice` – osa vozovky; vykreslí ji s chodníky a zapne vrstvy Soukromí a Hluk (`hluk` = dB 10 m od osy: klidná 52, hlavní 68).
- `rozvody` – `druh` je `topeni`, `voda`, `kanalizace` nebo `elektro`; body `[x, y, z]`, pod podlahou a zemí je y záporné.
  Zadávej jen podle projektu, nevymýšlej je.
- `azimutSeveru`: o kolik stupňů je „nahoru na výkrese“ otočeno od severu po směru hodin (šipka severu ukazuje
  doleva nahoru o 30° → nahoru je 30° východně od severu → `30`). Ověř stíny: v poledne míří k severu.

## Nábytek (`src/dum/nabytek.json`)
```json
{ "typ": "pohovka", "podlazi": "1NP", "x": 2.4, "z": 6.3, "rot": 90 }
{ "typ": "ovocnyStrom", "podlazi": "venku", "x": -3, "z": 12, "seed": 4 }
```
- `typ` = klíč z katalogu (`src/nabytek/katalog.ts`, seznam v `reference/prohlizec.md`); `x, z` = střed;
  `rot` = stupně po směru hodin shora; `y` = výška nad podlahou (police, světla se pověsí na strop sama).
- Stromy: `vysazeno` = rok výsadby (`2024.25` = jaro 2024), `vyska0` = výška při výsadbě v m; bez nich výchozí stáří.
- `zamceno: true` = kus nejde omylem přesunout.
- `podlazi: 'venku'` = stojí na terénu. Uživatel umí nábytek přidávat a posouvat v prohlížeči – po jeho úpravách
  si soubor znovu načti, než ho měníš.

## Materiály
Jméno z palety (`src/engine/materialy.ts` → `MATERIALY`) nebo `{ barva: '#b5651d', textura?: 'drevo'|'cihla'|… }`.
Stěny: `malba zdivo omitka omitkaSeda omitkaTmava omitkaBezova sokl cihla beton sterka obklad obkladSedy obkladTmavy`.
Podlahy: `drevo drevoTmave vinyl dlazba dlazbaTmava dlazbaVelka koberec osb`.
Venku: `dlazbaVenku paluby strk trava teren hlina asfalt`. Střechy: `taska taskaCerna taskaSeda plech strechaPlocha zelenaStrecha`.
Výplně: `ram dvere vstupniDvere parapet ocel nerez sklo skloZabradli garaz`. Barvy výplní celého domu: `barvy: { ram, dvere, vstupniDvere }`.
Novou položku palety přidej do `MATERIALY` (změna enginu → `poznamky_pro_skill.md`), nebo použij `{ barva }`.

## Podklady (výkres pod modelem)
```ts
podklady: [{ soubor: 'pudorys-1np.pdf', strana: 1, podlazi: '1NP',
  body: [{ papir: [52.3, 41.0], model: [0, 0] }, { papir: [272.3, 211.0], model: [11, 8.5] }] }]
```
Dva body (mm na papíře → m v modelu), co nejdál od sebe; otočení i měřítko se dopočítá. Zapni ve Vrstvy → Zobrazení → Výkres
(nebo `?podklad=1`) – při vývoji, na web se nedává.
