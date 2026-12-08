#!/usr/bin/env node
// Snímek modelu z běžícího vývojového serveru (npm run dev) přes Chrome bez okna – aby se Claude mohl podívat.
//
//   npm run snimek -- pracovni/3d.png
//   npm run snimek -- pracovni/1np.png "pohled=shora&podlazi=1NP&rez=1&mrizka=1"
//   npm run snimek -- pracovni/jih.png "pohled=dolni" --velikost 1600,1000 --adresa http://localhost:5173
//
// Parametry v uvozovkách jsou stejné jako v adrese prohlížeče (viz README skillu / prohlížeč). panel=0 se přidá sám.
// Omezení: PDF podklad (podklad=1) se v Chromu bez okna často nestihne vykreslit – podklad kontroluj v normálním prohlížeči.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const arg = process.argv.slice(2)
const volba = (n, v) => {
  const i = arg.indexOf(n)
  if (i < 0) return v
  const x = arg[i + 1]
  arg.splice(i, 2)
  return x
}
const velikost = volba('--velikost', '1500,950')
const adresa = volba('--adresa', 'http://localhost:5173').replace(/\/$/, '')
const cas = volba('--cekat', '10000')
const [vystup, dotaz = ''] = arg
if (!vystup) {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((r) => r.startsWith('//')).map((r) => r.slice(3)).join('\n'))
  process.exit(1)
}

const kandidati = {
  darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'],
  win32: [
    `${process.env['PROGRAMFILES'] ?? 'C:\\Program Files'}\\Google\\Chrome\\Application\\chrome.exe`,
    `${process.env['PROGRAMFILES(X86)'] ?? 'C:\\Program Files (x86)'}\\Google\\Chrome\\Application\\chrome.exe`,
    `${process.env['LOCALAPPDATA'] ?? ''}\\Google\\Chrome\\Application\\chrome.exe`,
    `${process.env['PROGRAMFILES(X86)'] ?? 'C:\\Program Files (x86)'}\\Microsoft\\Edge\\Application\\msedge.exe`,
  ],
  linux: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'],
}
const chrome = process.env.CHROME ?? (kandidati[process.platform] ?? kandidati.linux).find((p) => fs.existsSync(p))
if (!chrome) {
  console.error('Nenašel jsem Chrome ani Edge. Nastav cestu: CHROME=/cesta/k/chrome npm run snimek -- …')
  process.exit(1)
}

const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'model-domu-chrome-'))
const url = `${adresa}/?${dotaz ? dotaz + '&' : ''}panel=0`
fs.mkdirSync(path.dirname(path.resolve(vystup)), { recursive: true })
const r = spawnSync(chrome, [
  '--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars',
  `--user-data-dir=${profil}`, `--window-size=${velikost}`, `--virtual-time-budget=${cas}`,
  '--enable-logging=stderr', '--v=0', `--screenshot=${path.resolve(vystup)}`, url,
], { encoding: 'utf8', timeout: 120000 })
fs.rmSync(profil, { recursive: true, force: true })

const chyby = (r.stderr ?? '').split('\n').filter((l) => /CONSOLE/.test(l) && /error|Error|chyb|Uncaught/.test(l) && !/vite|GL Driver/.test(l))
for (const c of chyby.slice(0, 8)) console.log('konzole:', c.replace(/^.*CONSOLE[^"]*"/, '').slice(0, 200))
if (!fs.existsSync(vystup)) {
  console.error(`Snímek se nepovedl. Běží „npm run dev“ na ${adresa}?`)
  process.exit(1)
}
console.log(`${vystup}  (${url})`)
