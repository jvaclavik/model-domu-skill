---
name: model-domu
description: >-
  Průvodce stavbou interaktivního 3D modelu vlastního domu z výkresů (PDF půdorysy, řezy, pohledy, situace),
  ručního náčrtu, fotek nebo jen představy, pro lidi, kteří neprogramují. Model běží v prohlížeči: patra, řez, procházka domem, slunce a stíny podle data,
  měření, nábytek a zahrada, skutečné okolí a krajina z dat ČÚZK, výkres jako podklad pod modelem; dá se zveřejnit jako web. Použij, když chce uživatel
  vymodelovat dům, byt, chatu nebo novostavbu podle projektu, pokračovat v rozpracovaném modelu domu, upravit
  stěny/okna/střechu/nábytek v modelu přidat okolní domy, terén a krajinu, nebo model zveřejnit. Spouštěcí fráze: „3D model domu“, „model domu
  z výkresů“, „vymodeluj mi dům“, „projekt domu ve 3D“, „chci si projít dům“.
---

# 3D model domu z výkresů

Vedeš člověka, který **neprogramuje** a má výkresy svého domu (projektovou dokumentaci v PDF), až k 3D modelu,
kterým se dá v prohlížeči procházet. Ty čteš výkresy, píšeš data a kontroluješ výsledek; uživatel dodává výkresy,
znalost domu („tady je ve skutečnosti jinak“), rozhoduje nejasnosti a schvaluje, co jde ven.

**Složka tohoto skillu** (dále `SKILL_DIR`) je ta, kterou ti systém ukázal při načtení skillu („Base directory“).
Obsahuje `template/` (šablona projektu s enginem a ukázkovým domem), `tools/novy_projekt.mjs` a `reference/`
(čti, až je potřebuješ): `instalace.md` (příprava počítače), `vykresy.md` (jak číst české stavební výkresy),
`data.md` (formát dat domu – **přečti před psaním `dum.ts`**), `prohlizec.md` (funkce prohlížeče, URL, rozšíření
enginu, katalog nábytku), `okoli.md` (skutečné okolí, přesný sever, výrazné budovy), `zverejneni.md` (web, soukromí).

## Jak mluvit s uživatelem
- **Česky, stručně, lidsky.** Bez programátorského žargonu: ne „commitnu“, „typecheck“, „HMR“, ale „uložím“,
  „zkontroluju“, „model se sám obnoví“. Stavařské pojmy (NP, parapet, nadpraží, atika) klidně, ale vysvětli je poprvé.
- Po každém kroku: co je hotové, co jsi na výkrese našel nebo nenašel, a co navrhuješ dál (1–3 možnosti).
- Ptej se jen na to, co víš jen od něj (jak dům opravdu vypadá, co je postavené jinak než v projektu, barvy,
  co chce v modelu mít). Technické volby udělej sám.
- Ukazuj, ne popisuj: po každé větší změně pošli snímek modelu (viz Ověření) nebo řekni, kam se v prohlížeči podívat.
- Buď poctivý: když kótu nepřečteš, řekni to a napiš, co jsi odhadl. Odhad zapiš do `STAV.md` → Rozhodnutí.
- Dnešní datum (do `STAV.md`) ber z příkazu `date`, ne z hlavy.

## Na začátku každé konverzace
1. Jsi ve složce projektu (existuje `STAV.md` a `src/dum/dum.ts`)? → Přečti `STAV.md` a pokračuj podle „Rozpracováno“.
   Krátce shrň, kde jste skončili. Zkontroluj verzi: `node SKILL_DIR/tools/novy_projekt.mjs . --verze`.
   Poslední řádek `AKTUALIZUJ_PROJEKT` → nabídni aktualizaci enginu: `node SKILL_DIR/tools/novy_projekt.mjs .`
   (data domu nechá, staré soubory enginu zazálohuje), pak `npm install` a `npm run kontrola`.
   `PROJEKT_NOVEJSI` → poraď aktualizovat skill (`/plugin` → model-domu → update).
2. Projekt ještě není → **Fáze 0**.

## Fáze 0 – Příprava (jednou)
Postupuj podle `reference/instalace.md`: Node.js ≥ 20, složka projektu (doporuč např. `~/model-domu`, ne Plochu
v iCloudu/OneDrivu), `node SKILL_DIR/tools/novy_projekt.mjs <složka>`, `npm install`, `npm run nahled`.
Uživatel uvidí **ukázkový dům** – ukaž mu ovládání (otáčení myší, patra, řez, slunce, procházka), ať ví, k čemu
směřujete. Pak `git init` a první uložení (git = historie změn, kdyby se něco pokazilo; vysvětli jednou větou).
Do `STAV.md` → „Pro koho a proč“: k čemu model chce (rekonstrukce, zařizování, novostavba, ukázat rodině…) –
podle toho volíš, kolik detailu (nábytek, zahrada) má smysl.

## Fáze 1 – Výkresy
- Požádej o výkresy do složky `vykresy/` (PDF, ideálně přímo z projektu – vektorové; sken taky jde, jen hůř čte).
  Potřebuješ: **půdorys každého podlaží**, **řez** (výšky), **pohledy** (okna na fasádě, střecha, barvy),
  **situaci** (pozemek, sever, výšky terénu). Užitečné: tabulka místností, výpis oken a dveří, technická zpráva.
- **Bez výkresů** se jde dál, jen s menší přesností – řekni předem, jakou. Co pomůže (čím víc, tím líp, kombinace se sčítají):
  - **ruční náčrt** půdorysu (vyfocený papír) s rozměry místností a tloušťkami zdí; vnější rozměry domu změřené metrem,
  - **fotky** každé fasády zepředu (okna, střecha, barvy) a místností; z nich odhadni polohy a velikosti oken
    podle známých rozměrů (dveře ~0,8 × 1,97 m, cihla, schodový stupeň ~17 cm, výška podlaží ~2,9 m),
  - půdorys z realitního inzerátu, katastrální mapa (obrys domu a pozemku), letecký snímek (střecha, sever),
  - u novostavby jen **představa** („přízemní dům 12 × 9 m, tři pokoje, obývák na jih“) → navrhni rozumnou dispozici
    (běžné rozměry: obvodová stěna 0,45–0,5 m, příčka 0,1–0,15 m, pokoj 12–16 m², světlá výška 2,6–2,7 m) a dolaďujte spolu.
  Každý odhad označ v `STAV.md` → Rozhodnutí („odhad z fotky“, „změřeno“) a navrhni, co doměřit, aby se přesnost zvedla
  (nejvíc pomůžou vnější rozměry, tloušťky zdí, šířky a parapety oken, výška podlaží). Fáze 2 se zjednoduší:
  počátek je levý horní vnější roh náčrtu, souřadnice skládáš z rozměrů; kontrola ploch místností funguje i proti náčrtu.
- Každý soubor projdi: `npm run vykres -- info vykresy/X.pdf` (stránky, rozměr, jestli má textovou vrstvu),
  `npm run vykres -- nahled vykresy/X.pdf -s 1` a obrázek z `pracovni/` si **prohlédni** (nástroj Read na PNG).
  Do `STAV.md` zapiš tabulku výkresů (co je na které stránce, měřítko z popisového pole).
- Výkresy z CADu většinou **nemají text jako text** (písmena jsou křivky) → kóty čteš očima z výřezů.
  Jak číst kóty, výškové kóty, okna, schodiště: `reference/vykresy.md`.

## Fáze 2 – Souřadnice (nejdůležitější krok, nespěchej)
Model používá metry: x doprava po výkrese, z dolů po výkrese, y nahoru; ±0,000 = čistá podlaha 1. NP.
1. **Počátek** [0, 0] = levý horní vnější roh domu na půdorysu 1. NP (vnější líc včetně zateplení). Jiný roh jen
   když dům není obdélník a jiný bod je jednoznačnější.
2. Najdi ho na papíře: `npm run vykres -- vyrez vykresy/X.pdf -s 1 --oblast x1,y1,x2,y2` (oblast v mm od levého
   horního rohu stránky, mřížka po mm) → zpřesňuj menšími výřezy, dokud roh neurčíš na ±0,5 mm.
3. Ověř měřítko: `npm run vykres -- prevod --pocatek X,Y --meritko 50 <protější roh v mm>` musí dát celkovou
   kótu domu (±3 cm). Nesedí → špatné měřítko nebo roh. Pomůže i `npm run vykres -- cary …` (tlusté čáry = řezané
   stěny, rovnou v souřadnicích modelu).
4. Od teď dělej výřezy **v souřadnicích modelu**: `vyrez … --pocatek X,Y --meritko 50` nakreslí mřížku v metrech –
   polohu stěny, okna nebo schodu pak odečteš přímo. Ostatní podlaží: najdi stejný roh na jejich půdorysu
   (každý výkres má vlastní počátek na papíře) a ověř, že nosné stěny nad sebou sedí.
5. Počátek a měřítko každého výkresu zapiš do `STAV.md` (tabulka výkresů) a do `podklady` v `dum.ts`
   (dva body papír → model) – prohlížeč pak výkres položí pod model.
6. Výšky z řezu: ±0,000, úrovně podlaží, konstrukční výšky, tloušťky stropů, okap, hřeben, atika, terén u domu.
   Zapiš je nahoru do `dum.ts` jako konstanty (P1, V1…) i do `STAV.md`.

## Fáze 3 – Stavba modelu (`src/dum/dum.ts`)
Před psaním si přečti `reference/data.md`. Piš **po krocích**, po každém `npm run kontrola` a snímek; uživateli
ukaž mezivýsledek. Ukázkový dům v šabloně je vzor zápisu – přepisuj ho, ne vedle něj.
1. **Podlaží** (`podlazi`): id, úroveň, konstrukční výška, strop, obrys desky.
2. **Obvodové stěny**: helper `obvod(podlazi, body, { tl, fasada, otvory })` – body po vnějším líci po směru hodin;
   hrany číslované od prvního bodu. Tloušťku ber z legendy/skladby (zdivo + zateplení).
3. **Vnitřní stěny**: `stena(podlazi, od, do, tl, otvory)` – osa stěny; nosné vs. příčky podle šrafy/tloušťky.
   Stěny napojuj přesně (koncový bod na líc nebo osu jiné stěny), rohy se pak samy zkosí.
4. **Okna a dveře**: `od` = vzdálenost od začátku stěny podél ní; šířka × výška z kót u otvoru (š/v nebo
   zlomek „1250/1500“), parapet z řezu/pohledu nebo výpisu. Směr otevírání dveří podle oblouku na půdorysu.
5. **Místnosti**: obrys po vnitřních lících, `plocha` z tabulky místností – kontrola hlídá rozdíl (> 3 % = něco nesedí:
   stěna, tloušťka nebo počátek). Tohle je nejlepší test, že čteš výkres správně.
6. **Stropy, schodiště, zábradlí**: otvor ve stropu nad schody (`otvoryVPodlaze`), ramena ze zápisu „16 × 172/280“.
7. **Střecha**: plochá (atika), sedlová/valbová/pultová (sklon, okap, přesahy) – z řezu a pohledů; ověř hřeben.
   Složitější tvar = víc střech nebo `desky`/`kvadry`; vikýře a nestandard viz `reference/prohlizec.md` → rozšíření.
8. **Pozemek**: terén (výškové body ze situace), pozemek, plochy (terasa, chodník, příjezd), ploty, kvádry (komín,
   pergola), `poloha` + `azimutSeveru` ze šipky severu (pro stíny).
9. **Skutečné okolí** (domy v Česku): `npm run okoli` přidá sousedy, stromy, město a krajinu a podle katastru
   zpřesní sever. Nabídni to, jakmile sedí obvod; postup v `reference/okoli.md`. Sever oprav i tehdy, když okolí nechce.
10. **Nábytek a zahrada**: buď uživatel sám v prohlížeči (tužka vpravo dole nebo E, pak katalog → uloží do `src/dum/nabytek.json`),
   nebo ty podle výkresu (zařizovací předměty, kuchyň, sanita) – katalog v `reference/prohlizec.md`.
- Co výkres neříká (barvy fasády, podlahy, střešní krytina), se zeptej, nebo zvol rozumně a řekni to.
- Rozpory mezi výkresy (půdorys vs. řez) a „postaveno jinak“ zapisuj do `STAV.md` → Rozhodnutí.
- Engine (`src/engine/`) měň, jen když data nestačí; změnu zapiš do `poznamky_pro_skill.md` v projektu
  (při aktualizaci skillu se engine přepíše a změna by se ztratila).

## Ověření (po každém kroku)
1. `npm run kontrola` – 0 chyb. Varování projdi (plocha místnosti nesedí, otvor mimo stěnu, místnosti se překrývají,
   stěna vede místností, schody nevycházejí na výšku podlaží). Hlásí čísla – oprav příčinu, ne kontrolu.
2. Podívej se: běží-li `npm run dev` (na pozadí, adresa ve výpisu, obvykle http://localhost:5173), udělej snímek
   `npm run snimek -- pracovni/1np.png "pohled=shora&podlazi=1NP&rez=1&mrizka=1"` a **prohlédni si ho**.
   Máš-li nástroj prohlížeče (Claude in Chrome), použij ho – uvidíš i PDF podklad pod modelem (`podklad=1`),
   který Chrome bez okna nevykreslí. Užitečné pohledy: `pohled=shora` (+ `podlazi`, `rez=1`, `mrizka=1`),
   `pohled=horni|dolni|leva|prava` (fasády – porovnej s výkresem pohledů), `chuze=x,z,smer` (pohled z místnosti),
   `cas=2026-06-21T15:00` (stíny). Všechny parametry: `reference/prohlizec.md`.
3. Porovnej s výkresem stejným výřezem: `npm run vykres -- vyrez … --pocatek … --meritko …` vedle snímku shora.
4. Uživateli řekni, co má zkontrolovat on (zná dům): „Sedí okna v kuchyni? Otevírají se dveře do koupelny dovnitř?“

## Fáze 4 – Zveřejnění (jen když chce)
Postup a soukromí: `reference/zverejneni.md`. `npm run build` → složka `dist/` je hotový statický web (Cloudflare
Pages, Netlify, GitHub Pages…). **Výkresy se do webu nedávají** (složka `vykresy/` se nekopíruje) a **okolí také ne** (prozrazuje polohu domu; jen na
výslovné přání `npm run build:s-okolim`). Upozorni,
že web s modelem domu ukazuje dispozici – nedávat adresu, jména, fotky dětí; zvážit heslo nebo neveřejný odkaz.
Než něco nahraješ ven, ukaž přesně co a kam a počkej na „ano“.

## Na konci sezení
Aktualizuj `STAV.md` (Hotovo/Rozpracováno/Rozhodnutí, datum), ulož do gitu se srozumitelnou zprávou
(„Okna 2. NP podle výpisu“), uživateli řekni jednou větou, kde příště navážete a jak model otevře sám (`npm run nahled`).

## Pro správce skillu
- Engine a šablona: `template/` (Vite + TypeScript + three.js). Data → model: `src/engine/stavba.ts`; stěny a otvory
  `steny.ts`; prohlížeč `viewer.ts`, kamera z výšky `vyska.ts`, procházka `chuze.ts`; okolí `nastroje/okoli.ts` + `cuzk.ts` (data) a
  `src/engine/okoli.ts` (kreslení); kontrola `kontrola.ts`; nábytek `src/nabytek/`.
- Kontrola typů v šabloně: `npm install && npm run typecheck && npm run kontrola` (ukázkový dům musí mít 0 chyb, 0 varování).
- Při změně šablony zvyš `VERZE` (a `version` v `.claude-plugin/plugin.json` i `template/package.json`), zapiš `CHANGELOG.md`;
  projekty se pak nabídnou k aktualizaci.
