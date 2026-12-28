# 🏠 Váš dům ve 3D – dřív, než do něj vkročíte

**Projděte si svůj dům v prohlížeči.** Vejděte dveřmi, vyjděte po schodech do patra, podívejte se z okna ložnice.
Přestavte nábytek, přidejte terasu, zjistěte, kam bude v prosinci odpoledne svítit slunce.

Tenhle skill naučí Clauda (AI asistenta v aplikaci Claude Code) **postavit interaktivní 3D model vašeho domu**
z toho, co máte po ruce: z projektu od architekta, starých výkresů, ručního náčrtu nebo z fotek a pár změřených
rozměrů. Programovat nemusíte. Claude se ptá, staví a ukazuje, vy jen říkáte, co sedí a co ne.

![Ukázkový dům ve 3D se sluncem a stíny](docs/ukazka-3d.png)

<sub>Ukázkový dům, který skill postaví hned po instalaci. Váš bude vypadat jako váš.</sub>

---

## ✨ Co s modelem uděláte

### 🚶 Projdete se domem
Zmáčknete **Projít se** a jste uvnitř: chodíte klávesami, rozhlížíte se myší, vyjdete schody do patra.
Zdi vás nepustí skrz, dveře otevřete kliknutím. Panáčka můžete přetáhnout kamkoli, třeba i na střechu. Zjistíte, jestli je chodba opravdu tak úzká, jak vypadá na papíře,
a co uvidíte z kuchyně, když se otočíte k oknu.

![Procházka domem – pohled z obýváku do kuchyně a na terasu](docs/ukazka-prochazka.png)

### 🛋️ Zařídíte si ho
Přes **100 kusů nábytku a zahrady** v katalogu s náhledy: kuchyňské linky a ostrůvky, sedačky, postele, skříně,
vany a sprchy, světla, pokojové rostliny, krb, a venku stromy, keře, živý plot, gril, lehátka, altán i auto na příjezdu.
Kusy **přetahujete myší**, otáčíte klávesou R, mažete klávesou Delete, posouváte šipkami po centimetrech.
Spletli jste se? Vrátíte se o krok zpět. Všechno se samo uloží a různá rozmístění si můžete schovat jako varianty. Vejde se pohovka pod okno? Zkuste to dřív, než ji koupíte.

### 💬 Měníte ho slovy
Nemusíte nic ovládat. Stačí Claudovi napsat:
> *„Posuň příčku mezi pokoji o 30 cm doleva.“*
> *„Co kdyby terasa byla o metr delší a měla pergolu?“*
> *„Dej do koupelny místo vany sprchový kout.“*
> *„Udělej fasádu tmavě šedou a střechu z plechu.“*

Model se během pár vteřin přestaví a vy hned vidíte výsledek.

### ☀️ Uvidíte slunce v kterýkoli den a hodinu
Nastavíte datum a čas a model vrhá **skutečné stíny** podle polohy domu a světových stran. Bude terasa v létě
odpoledne ve stínu? Kdy zapadá slunce za sousedův strom? Svítí v zimě do obýváku? Den i celý rok si můžete přehrát a po letech uvidíte i vzrostlé stromy.

![Panel Čas: hodina, měsíc a rok](docs/ukazka-panel.png)

### 🌡️ Zjistíte, jak se v něm bude žít
Model odhadne, **kde bude v létě horko**, kde chybí světlo a kudy se mezi nábytkem špatně prochází.
Na zahradě ukáže místa, kam je vidět z ulice, a místa, kde je klid. Jsou to odhady pro rozhodování, ne odborný posudek.

![Teplota v místnostech](docs/ukazka-teplo.png)

### 📐 Podíváte se jako architekt
- **Půdorys každého patra** s řezem ve výšce 1,2 m, popisky a plochami místností a mřížkou v metrech.
- **Fasády** ze všech čtyř stran, s označením světových stran.
- **Měření**: klik, klik, a víte, kolik je to metrů.
- **Rozvody** vody, topení a elektřiny, když je máte v projektu.
- **Váš výkres pod modelem**, takže na první pohled vidíte, jestli stěny sedí.
- **Uložit obrázek** jedním tlačítkem. Pohled se dá nasdílet i odkazem: pošlete adresu a druhý uvidí přesně to, co vy.

| Půdorys přízemí | Půdorys patra | Jižní fasáda |
|---|---|---|
| ![Půdorys 1. NP](docs/ukazka-pudorys.png) | ![Půdorys 2. NP](docs/ukazka-2np.png) | ![Fasáda](docs/ukazka-fasada.png) |

### 🌳 Dům i se zahradou
Terén podle výškových bodů, hranice pozemku, ploty, terasa, chodníky, příjezd, stromy a záhony.
Uvidíte dům tak, jak bude stát na pozemku.

### 🏘️ Uvidíte i sousedy, město a kopce
U domů v Česku Claude stáhne veřejná data zeměměřického úřadu a postaví kolem domu **skutečné okolí až do 14 km**:
domy se střechami, stromy, rybníky, krajinu. Zjistíte, co uvidíte z okna ložnice a jestli vám soused stíní na terasu.
Můžete vyletět nad město, nebo panáčka přetáhnout na protější kopec a podívat se na svůj dům odtud.

![Ukázkový dům zasazený do skutečného města](docs/ukazka-okoli.jpg)

<sub>Vymyšlený ukázkový dům zasazený do Telče. Okolí: © ČÚZK, CC BY 4.0.</sub>

### 🌐 Ukážete ho ostatním
Hotový model se dá jedním příkazem zabalit do **webové stránky**, kterou pošlete rodině, stavbyvedoucímu
nebo kamarádům. Funguje v každém prohlížeči i na telefonu a nic se neinstaluje. Výkresy ani osobní údaje se na web nedostanou.

---

## 📄 Z čeho model postaví? Z čehokoli, co máte

| Co máte | Jak přesný bude model |
|---|---|
| **Projekt od architekta v PDF** (půdorysy, řezy, pohledy, situace) | ⭐⭐⭐⭐⭐ Na centimetry. Claude čte kóty přímo z výkresů a kontroluje plochy místností proti tabulce. |
| **Starší nebo naskenované výkresy**, i z archivu stavebního úřadu | ⭐⭐⭐⭐ Velmi přesně, jen pomaleji. |
| **Ruční náčrt s rozměry** (třeba změřený metrem, nakreslený na papíře a vyfocený) | ⭐⭐⭐ Dobře. Co chybí, Claude doptá nebo rozumně odhadne. |
| **Fotky domu + pár změřených rozměrů** | ⭐⭐ Orientačně. Tvar, okna a střecha podle fotek, rozměry podle toho, co změříte. |
| **Jen představa** („přízemní dům 12 × 9 m, tři pokoje, obývák na jih, sedlová střecha“) | ⭐ Návrh k diskusi. Ideální na první hraní si s dispozicí novostavby. |

**Čím víc toho dodáte, tím přesnější model bude.** Kombinace pomáhají: náčrt plus fotky plus půdorys z realitního
inzerátu jsou mnohem víc než každé zvlášť. Začít můžete s málem a přesnost doplňovat postupně. Claude si pamatuje,
co je změřené a co jen odhadnuté.

---

## 🛠️ Jak to probíhá
1. **Ukázka.** Claude založí projekt a hned vám ukáže ukázkový dům, ať víte, kam to směřuje.
2. **Podklady.** Dáte mu, co máte (výkresy, náčrty, fotky). Claude je projde a řekne, co z nich vyčte a co mu chybí.
3. **Stavba krok po kroku.** Patra, zdi, okna a dveře, místnosti, schody, střecha, zahrada. Po každém kroku model
   sám zkontroluje (sedí plochy, nepřekrývají se místnosti, vycházejí schody) a ukáže vám obrázek.
4. **Vaše oko.** Vy znáte dům nejlíp: „Tady je ve skutečnosti okno širší.“ Claude opraví.
5. **Hraní.** Nábytek, barvy, změny dispozice, slunce, a když chcete, zveřejnění na webu.

Práci můžete kdykoli přerušit. Příště stačí napsat *„pokračujeme na modelu domu“* a Claude naváže tam, kde jste skončili.

---

## 🚀 Instalace (5 minut)

**Co potřebujete:**
- **Claude Code** (aplikace pro počítač nebo terminál) s předplatným Claude: https://claude.com/claude-code
- **Node.js 20+** (verze „LTS“ z https://nodejs.org). Když chybí, Claude vám poradí, jak ho nainstalovat.
- **Google Chrome** (nebo Edge) na prohlížení modelu.

**V Claude Code napište:**
```
/plugin marketplace add <adresa tohoto repozitáře, např. https://github.com/uzivatel/model-domu-skill>
/plugin install model-domu@model-domu-skill
```
Pokud jste repozitář dostali jako složku, místo adresy uveďte cestu k ní (např. `~/Stažené/model-domu-skill`).
Pak Claude Code restartujte a napište:
> **Chci si udělat 3D model svého domu.**

To je všechno. Model si pak kdykoli otevřete i bez Clauda: v terminálu ve složce projektu spusťte `npm run nahled`.

---

## 🔒 Soukromí
- Výkresy, fotky i model zůstávají **na vašem počítači**. Claude je čte jen kvůli stavbě modelu.
- Na web jde jen to, co výslovně schválíte. Výkresy, adresa ani jména se do webu nedávají.
  Podrobnosti jsou v [reference/zverejneni.md](skills/model-domu/reference/zverejneni.md).
- Skutečné okolí prozrazuje, kde dům stojí. Na web se proto dostane, jen když si o to výslovně řeknete.
  Při jeho stahování dostane server ČÚZK jen výřez mapy, žádné jméno ani adresu.

## 🌍 Ukázkový web
Ve složce `demo/` je stránka, která skill představuje na živém modelu ukázkového domu. Nasadíte ji takhle:
- **Vercel nebo Netlify:** naimportujte repozitář a potvrďte. Nastavení je ve `vercel.json` a `netlify.toml`.
- **Jiný hosting:** spusťte `node demo/sestav.mjs` a nahrajte obsah složky `demo/dist`. Funguje i v podsložce.
  Aby se při sdílení odkazu ukázal obrázek, přidejte adresu webu: `ADRESA_WEBU=https://… node demo/sestav.mjs`.

Prohlédnout u sebe: `node demo/sestav.mjs --nahled`.

## 🤓 Pro zvídavé
Model je obyčejná webová aplikace (Vite, TypeScript a three.js). Celý dům je popsaný v jednom čitelném souboru
`src/dum/dum.ts`: stěny, okna, místnosti, střecha. Dá se tedy kdykoli ručně upravit nebo dál rozvíjet.
Formát dat popisuje [reference/data.md](skills/model-domu/reference/data.md),
funkce prohlížeče [reference/prohlizec.md](skills/model-domu/reference/prohlizec.md).

## 📜 Licence
[GNU GPL v3](LICENSE) (nebo novější). Skill i engine smíte zdarma používat, upravovat a šířit.
Když ale šíříte upravenou verzi nebo na ní postavíte vlastní software (včetně zveřejněného webu s modelem),
musíte ho šířit pod stejnou licencí **i se zdrojovým kódem**. Co je open source, zůstane open source.
