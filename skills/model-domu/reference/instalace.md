# Příprava počítače a založení projektu

## Co je potřeba
- **Node.js 20 nebo novější** (spouští model a nástroje). Zjisti: `node -v`.
- **npm** (přijde s Node.js). Zjisti: `npm -v`.
- **git** (historie změn) – na macOS se nabídne sám při prvním `git`, na Windows https://git-scm.com.
- **Google Chrome** (nebo Edge/Chromium) – na prohlížení modelu a na snímky (`npm run snimek`).
- Nic dalšího: čtení PDF i vykreslování výřezů obstarají balíčky z `npm install` (pdfjs-dist, @napi-rs/canvas
  – mají hotové binárky pro macOS, Windows i Linux, nic se nekompiluje).

## Instalace Node.js (když chybí nebo je starší než 20)
- **macOS:** instalátor „LTS“ z https://nodejs.org (nejjednodušší pro neprogramátora), nebo `brew install node`,
  má-li Homebrew. Po instalaci zavřít a otevřít terminál / restartovat Claude Code.
- **Windows:** instalátor „LTS“ z https://nodejs.org (nechat zaškrtnuté „Add to PATH“). Příkazy fungují v PowerShellu
  stejně; cesty piš s `\` nebo v uvozovkách.
- **Linux:** balíček z distribuce bývá starý → https://nodejs.org nebo `nvm`.
Instalaci programu dělá uživatel sám (stáhne a odklikne); ty mu dej odkaz a co vybrat.

## Založení projektu
```
node SKILL_DIR/tools/novy_projekt.mjs ~/model-domu
cd ~/model-domu
npm install
npm run nahled          # otevře prohlížeč s ukázkovým domem (Ctrl+C ukončí)
git init && git add -A && git commit -m "Založení modelu domu"
```
- Složku volte mimo synchronizované disky (iCloud Plocha, OneDrive) – `node_modules` má tisíce souborů.
- `npm run nahled` / `npm run dev` běží, dokud se neukončí. Ty ho spouštěj **na pozadí** (ať můžeš pracovat dál)
  a adresu z výpisu (obvykle http://localhost:5173) dej uživateli. Model se po uložení `dum.ts` obnoví sám.
- Uživatel může model otevřít i sám bez tebe: v terminálu ve složce projektu `npm run nahled`.

## Když něco nejde
- `npm install` hlásí chybu sítě / certifikátu → firemní síť nebo proxy; zkusit jinou síť.
- Vývojový server hlásí `EPERM` / `listen` → v Claude Code zapnutý sandbox nesmí otevřít port. Uživateli poraď
  povolit v nastavení `sandbox.network.allowLocalBinding: true` (projeví se hned), nebo server spustí sám v terminálu.
- `npm run okoli` hlásí `fetch failed` → chybí síť nebo ji blokuje sandbox; povol adresu `ags.cuzk.cz`.
- `npm run snimek` nenajde Chrome → nastav `CHROME=/cesta/k/prohlížeči`; na Linuxu bez grafiky jde Chromium.
- Port 5173 obsazený → Vite vezme další (5174…) a napíše ho; použij `--adresa` u `npm run snimek`.
- Prázdná stránka → otevři konzoli prohlížeče (F12) nebo `npm run typecheck`; chyba bývá v `dum.ts` (čárka, závorka).
