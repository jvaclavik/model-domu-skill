# Skutečné okolí domu (sousedé, stromy, město, krajina)

`npm run okoli` stáhne otevřená data ČÚZK a postaví kolem domu skutečný svět do 14 km: terén, sousední domy se
střechami, stromy, rybníky, město i kopce na obzoru. **Jen pro domy v Česku.** V cizině zůstaň u `teren`, `ploty`
a `kvadry` v `dum.ts`.

## Než začneš
- V `dum.ts` musí být hotový **obvod** přízemí a aspoň přibližný `azimutSeveru` (šipka severu na situaci).
- Potřebuješ **polohu domu na 5 desetinných míst**. Uživatel ji zjistí na mapy.cz nebo v Google Maps: pravé tlačítko
  na střechu → zkopírovat souřadnice. Neptej se na adresu, souřadnice stačí.
- Řekni uživateli: serveru ČÚZK jde jen mapový výřez (žádné jméno ani adresa), data zůstanou v jeho počítači,
  a na web se okolí samo nedostane (viz níže).
- Příkaz potřebuje síť k `ags.cuzk.cz`. Poprvé trvá 2–6 minut, podruhé půl minuty (mezipaměť `pracovni/cuzk/`).
  Spouštěj ho s dostatečným časovým limitem nebo na pozadí. V sandboxu může být potřeba tuto adresu povolit.

## Postup
1. **Usazení a sever**: `npm run okoli -- --usazeni --poloha 49.12345,14.12345`
   Najde stavbu v katastru, přiloží na ni obvod z `dum.ts` a vypíše přesný `azimutSeveru` se shodou půdorysů.
   Prohlédni `pracovni/okoli-usazeni.png` (červeně model, modře katastr).
   - Shoda nad 90 % a obrysy na sobě: přepiš `poloha.azimutSeveru` v `dum.ts` na vypsané číslo. Šipka severu na
     výkresech bývá o několik stupňů vedle a stíny pak nesedí.
   - Obdélníkový dům pasuje i otočený o 180°. Nástroj vybírá podle `azimutSeveru` z `dum.ts`; ověř s uživatelem
     („vchod je na obrázku dole, k ulici – souhlasí?“).
   - Shoda pod 80 %: přístavba, garáž nebo terasa v katastru, jiná stavba na poloze, nebo chyba v obvodu.
2. **Novostavba** (v katastru ještě není): přidej `--novostavba`. Poloha pak znamená střed domu a natočení se bere
   z `dum.ts`.
3. **Hranice pozemku**: `npm run okoli -- --parcely --poloha …` vypíše parcely u domu v souřadnicích modelu; tu
   správnou dej do `teren.pozemek`. Na pozemku platí terén z `dum.ts`, za hranicí plynule navazuje skutečný.
4. **Celé okolí**: `npm run okoli -- --poloha …`, obnovit stránku a prohlédnout zblízka i z výšky.
5. Zapiš do `STAV.md`, že okolí je hotové, a jaké usazení vyšlo. Po změně obvodu, pozemku, `azimutSeveru` nebo
   `okoli` v `dum.ts` spusť krok 4 znovu.

`--poloha` jde vynechat, když je v `dum.ts` `poloha` na 5 desetinných míst. Má-li být projekt nebo web veřejný,
nech v `dum.ts` polohu zaokrouhlenou (na slunce stačí) a přesnou zadávej jen v příkazu.

## Výrazné budovy ručně
Domy z katastru jsou zjednodušené: obrys, výška a odhad střechy. Nemocnici, kostel, školu nebo souseda přes plot
má smysl dodělat ručně:
1. Zjisti přibližné místo v modelu (panáčka postav vedle budovy, nebo odečti z mřížky).
2. `npm run okoli -- --poloha … --vyrez x,z,r` (střed a poloměr v metrech) uloží `pracovni/okoli-vyrez-foto.png`
   a `okoli-vyrez-vysky.png` s mřížkou v souřadnicích modelu a vypíše tabulku výšek nad terénem. Popros o fotky budovy.
3. Zapiš budovu po částech do `dum.ts` (křídlo, věž a přístavek = samostatné položky):
```ts
okoli: {
  stavby: [
    { obrys: [[30, -30], [52, -30], [52, -18], [30, -18]], vyska: 9, strecha: 'valbova', sklon: 40,
      barva: '#e8d9a0', barvaStrechy: '#a03a2a', okna: { podlazi: 3, roztec: 2.8 }, popis: 'Škola' },
  ],
  vynechat: [[[60, 10], [70, 10], [70, 20], [60, 20]]], // zbořený dům, chyba v katastru
}
```
   `vyska` = okap nad patou, `pata` = výška paty (výchozí terén), `strecha` = `plocha` | `sedlova` | `valbova`.
4. Spusť `npm run okoli` znovu: stavby z katastru, které leží v ručně zadaném obrysu, zmizí.

## Co čekat a co ne
- Zdroje: stavby, parcely a vodní plochy z RÚIAN, terén DMR 5G, výšky střech a stromů DMP, barvy z ortofota.
- Typ střechy, okna a druh stromu jsou **odhad**. Čerstvé novostavby v datech chybí, zbouraný dům v nich může být.
- Tvar terénu má přesnost asi 0,2–0,3 m; výšky u domu ber dál ze situace.
- Okolí je vidět ve 3D a v procházce. V půdorysech a pohledech na fasády se nekreslí.
- Pomalý počítač: vypni „Skutečné okolí a krajina“ (O) nebo stíny (H).
- `ČÚZK neodpovídá správně`: server má výpadek, zkus to za pár minut; stažené části se nestahují znovu.

## Soukromí a licence
- Okolí **prozrazuje, kde dům stojí**. `npm run build` ho proto do webu nedá. S okolím sestavuje jen
  `npm run build:s-okolim`; nejdřív uživateli řekni, že podle krajiny dům kdokoli najde, a počkej na „ano“.
- `public/okoli/` je v `.gitignore`. Na jiném počítači ho vytvoří `npm run okoli`.
- Data jsou CC BY 4.0: údaj „© ČÚZK“ dole v modelu nech, a uveď ho i u obrázků, které jdou ven.
