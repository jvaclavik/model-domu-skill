# Zveřejnění modelu na webu

## Soukromí – proberte předem
Model ukazuje **dispozici domu**: kde jsou vchody, okna, ložnice, dětské pokoje. Na veřejném webu proto:
- žádná adresa, číslo popisné, jména, fotky dětí; `nazev` domu neutrální („Náš dům“);
- `poloha` (pro slunce) stačí zaokrouhlená na obec (2 desetinná místa ≈ 1 km);
- **výkresy se do webu nedostávají** – složka `vykresy/` se nekopíruje a `podklady` se na webu nenačtou;
- **skutečné okolí na web samo nejde** – podle krajiny a sousedů by dům kdokoli našel. `npm run build` ho vynechá;
  s ním sestaví jen `npm run build:s-okolim`, a to až po výslovném „ano“ k tomuhle konkrétnímu riziku;
- zvažte neveřejný odkaz (náhodná adresa, nikde neodkazovaná) nebo heslo (Cloudflare Access, Netlify heslo).
Rozhoduje uživatel; před nahráním mu ukaž, co přesně jde ven, a počkej na výslovné „ano“.

## Sestavení
```
npm run build             # kontrola typů + sestavení do dist/ (bez okolí)
npm run build:s-okolim    # totéž i se skutečným okolím (prozrazuje polohu domu, o pár MB víc)
npm run preview           # vyzkoušet sestavený web lokálně
```
`dist/` je hotový statický web (HTML + JS), funguje z libovolného hostingu i z podsložky (relativní cesty).
Nábytek: na webu se úpravy ukládají jen v prohlížeči návštěvníka; „Stáhnout nabytek.json“ je umí přenést zpět.

## Kam nahrát (zdarma)
- **Cloudflare Pages** – https://pages.cloudflare.com → „Upload assets“ → přetáhnout složku `dist`. Adresa
  `nazev.pages.dev`; heslo přes Cloudflare Access (Zero Trust, zdarma do 50 uživatelů).
- **Netlify Drop** – https://app.netlify.com/drop → přetáhnout `dist`. Nejrychlejší; heslo jen v placené verzi.
- **GitHub Pages** – když už projekt je na GitHubu (pozor: veřejný repozitář = veřejné i `src/dum/dum.ts`
  včetně `poloha`, a případně výkresy v historii gitu! Výkresy do gitu nedávat, nebo repozitář soukromý).
Účet si zakládá a přihlašuje se uživatel sám; ty připravíš `dist/` a řekneš, co kam přetáhnout.
Aktualizace = znovu `npm run build` a nahrát `dist` (u Cloudflare „Create new deployment“).

## Sdílení bez webu
- Odkaz s parametry na konkrétní pohled (viz `reference/prohlizec.md`) – funguje i na zveřejněném webu.
- Obrázky: tlačítko „Uložit obrázek“ nebo `npm run snimek` (pohledy shora, fasády, interiér z procházky).
- Celý projekt (bez `node_modules`) jako zip – příjemce s Node.js spustí `npm install` a `npm run nahled`.
