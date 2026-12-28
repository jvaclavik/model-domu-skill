# Repozitář skillu model-domu

Plugin pro Claude Code. Skill je v `skills/model-domu/` (`SKILL.md`, `reference/`, `tools/`, `template/`).

- `template/` je projekt, který dostane uživatel (`tools/novy_projekt.mjs` ho zkopíruje). Ukázkový dům v něm je
  **vymyšlený** – nikdy do šablony nedávej data skutečného domu (adresy, výkresy, jména).
- Ověření šablony: v `skills/model-domu/template/` `npm install && npm run typecheck && npm run kontrola`
  (0 chyb, 0 varování) a pohled v prohlížeči (`npm run dev`, `npm run snimek`).
- Při změně šablony nebo skillu: zvyš verzi v `skills/model-domu/VERZE` i `.claude-plugin/plugin.json`
  a zapiš `CHANGELOG.md`.
- `demo/` je ukázkový web (úvodní stránka + model sestavený ze šablony). Řídí model přes `window.model`
  (`nastav`, `nastavChuzi`, `nastavCas`, `nastavVrstvy`, `nastavUpravy`…) a ovládání schovává třídou `bez-ui` – po změně
  enginu nebo šablony ho sestav (`node demo/sestav.mjs`) a projdi všechny karty.
- Texty skillu jsou česky a pro Clauda; README je pro koncové uživatele (neprogramátory).
