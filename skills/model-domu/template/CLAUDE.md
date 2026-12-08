# 3D model domu

Tohle je projekt 3D modelu domu vedený skillem **model-domu**. Na začátku každé konverzace:
1. Načti skill `model-domu` (pokud ještě není načtený).
2. Přečti `STAV.md` – pro koho model je, jaké výkresy máme, co je hotové a co rozpracované.
3. Pokračuj tam, kde se skončilo. Komunikuj česky, stručně a srozumitelně pro člověka, který neprogramuje.
4. Dům se popisuje jen v `src/dum/dum.ts` (a nábytek v `src/dum/nabytek.json`). Engine v `src/engine/` měň jen,
   když to model opravdu potřebuje – a zapiš to do `poznamky_pro_skill.md`.
5. Po každé změně dat: `npm run kontrola`, pak se podívej na model v prohlížeči (viz skill – Ověření).
