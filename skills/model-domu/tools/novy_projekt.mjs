#!/usr/bin/env node
// Založí nový projekt 3D modelu domu ze šablony skillu, nebo aktualizuje engine staršího projektu.
//
//   node <skill>/tools/novy_projekt.mjs <cílová složka>          založí projekt (nebo aktualizuje existující)
//   node <skill>/tools/novy_projekt.mjs <složka projektu> --verze  jen porovná verzi projektu a skillu
//
// Nový projekt: zkopíruje celou šablonu (ukázkový dům, engine, nástroje, CLAUDE.md, STAV.md).
// Existující projekt (má src/dum/dum.ts): přepíše jen engine a nástroje (src/engine, src/nabytek, src/main.ts,
// src/globalni.d.ts, src/styles.css, index.html, nastroje/, konfiguraci a package.json). Data domu (src/dum/), STAV.md, výkresy
// a poznámky nechá být. Původní verze změněných souborů uloží do pracovni/zaloha-<datum>/.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SKILL = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const SABLONA = path.join(SKILL, 'template')
const VERZE = fs.readFileSync(path.join(SKILL, 'VERZE'), 'utf8').trim()
const VYNECHAT = new Set(['node_modules', 'dist', 'pracovni', 'okoli', '.DS_Store']) // okoli = public/okoli, stažená data konkrétního místa
// soubory a složky, které patří enginu – při aktualizaci se přepíší
const ENGINE = ['src/engine', 'src/nabytek', 'src/main.ts', 'src/globalni.d.ts', 'src/styles.css', 'index.html', 'nastroje', 'vite.config.ts', 'tsconfig.json', 'package.json', 'package-lock.json', '.gitignore']

const [cil, ...volby] = process.argv.slice(2)
if (!cil) {
  console.log('Použití: node novy_projekt.mjs <složka projektu> [--verze]')
  process.exit(1)
}
const CIL = path.resolve(cil)
const souborVerze = path.join(CIL, '.verze_skillu')
const verzeProjektu = fs.existsSync(souborVerze) ? fs.readFileSync(souborVerze, 'utf8').trim() : null

function soubory(dir, rel = '') {
  const out = []
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    if (VYNECHAT.has(e.name)) continue
    const r = path.join(rel, e.name)
    if (e.isDirectory()) out.push(...soubory(dir, r))
    else out.push(r)
  }
  return out
}
const porovnej = (a, b) => {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0)
  return 0
}

if (volby.includes('--verze')) {
  console.log(`Skill: ${VERZE}, projekt: ${verzeProjektu ?? 'neznámá (starší než 0.1.0)'}`)
  if (!verzeProjektu || porovnej(VERZE, verzeProjektu) > 0) console.log('AKTUALIZUJ_PROJEKT')
  else if (porovnej(VERZE, verzeProjektu) < 0) console.log('PROJEKT_NOVEJSI')
  else console.log('OK')
  process.exit(0)
}

const existuje = fs.existsSync(path.join(CIL, 'src/dum/dum.ts'))
if (!existuje) {
  if (fs.existsSync(CIL) && fs.readdirSync(CIL).some((f) => !f.startsWith('.') && f !== 'vykresy'))
    console.log(`Pozor: složka ${CIL} není prázdná – kopíruji jen chybějící soubory.`)
  let n = 0
  for (const r of soubory(SABLONA)) {
    const out = path.join(CIL, r)
    if (fs.existsSync(out)) continue
    fs.mkdirSync(path.dirname(out), { recursive: true })
    fs.copyFileSync(path.join(SABLONA, r), out)
    n++
  }
  fs.writeFileSync(souborVerze, VERZE + '\n')
  console.log(`Projekt založen v ${CIL} (${n} souborů, verze skillu ${VERZE}).`)
  console.log('Další krok: cd do složky a „npm install“, pak „npm run nahled“ ukáže ukázkový dům.')
  process.exit(0)
}

// ── aktualizace existujícího projektu ──
const datum = new Date().toISOString().slice(0, 10)
const zaloha = path.join(CIL, 'pracovni', `zaloha-${datum}`)
const zmeneno = [], nove = []
for (const r of soubory(SABLONA)) {
  const rr = r.split(path.sep).join('/')
  if (!ENGINE.some((e) => rr === e || rr.startsWith(e + '/'))) continue
  const src = path.join(SABLONA, r), out = path.join(CIL, r)
  const data = fs.readFileSync(src)
  if (fs.existsSync(out)) {
    const stare = fs.readFileSync(out)
    if (stare.equals(data)) continue
    fs.mkdirSync(path.dirname(path.join(zaloha, r)), { recursive: true })
    fs.writeFileSync(path.join(zaloha, r), stare)
    zmeneno.push(rr)
  } else nove.push(rr)
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, data)
}
// soubory projektu, které šablona nemá (projekt je přidal) – jen ohlásit
for (const e of ['src/engine', 'src/nabytek', 'nastroje']) {
  const d = path.join(CIL, e)
  if (!fs.existsSync(d)) continue
  for (const r of soubory(d)) if (!fs.existsSync(path.join(SABLONA, e, r))) console.log(`  vlastní soubor projektu (nechávám): ${e}/${r.split(path.sep).join('/')}`)
}
fs.writeFileSync(souborVerze, VERZE + '\n')
console.log(`Projekt aktualizován z ${verzeProjektu ?? '?'} na ${VERZE}.`)
if (zmeneno.length) {
  console.log(`Přepsáno ${zmeneno.length} souborů (původní verze v ${path.relative(CIL, zaloha)}/):`)
  for (const r of zmeneno) console.log('  ' + r)
}
if (nove.length) console.log(`Nové soubory: ${nove.join(', ')}`)
if (!zmeneno.length && !nove.length) console.log('Engine už byl aktuální.')
console.log('Data domu (src/dum/), STAV.md a výkresy zůstaly beze změny. Spusť „npm install“ a „npm run kontrola“.')
console.log('Měl-li projekt vlastní úpravy enginu, porovnej je se zálohou (viz poznamky_pro_skill.md) a přenes je znovu.')
