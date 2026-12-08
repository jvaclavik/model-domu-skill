// npm run kontrola – zkontroluje data domu (src/dum/dum.ts) a vypíše chyby, varování a souhrn ploch.
import { DUM } from '../src/dum/dum'
import { zkontroluj } from '../src/engine/kontrola'
import { naBody, plocha } from '../src/engine/geometrie'

// Katalog nábytku při načtení kreslí textury do <canvas>; v Node stačí atrapa, která nic nekreslí.
const atrapa: object = new Proxy(function () {}, { get: (_t, k) => (k === 'data' ? new Uint8Array(4) : k === Symbol.toPrimitive ? () => 0 : atrapa), apply: () => atrapa, construct: () => atrapa as object })
;(globalThis as Record<string, unknown>).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => atrapa, style: {} }) }
const { KATALOG } = await import('../src/nabytek/katalog')

const n = zkontroluj(DUM, KATALOG)
const ikona = { chyba: 'CHYBA   ', varovani: 'VAROVÁNÍ', info: 'info    ' }
for (const x of n) console.log(`${ikona[x.uroven]}  ${x.text}`)
console.log('')
for (const p of [...DUM.podlazi].sort((a, b) => a.uroven - b.uroven)) {
  const m = (DUM.mistnosti ?? []).filter((r) => r.podlazi === p.id)
  const sum = m.reduce((s, r) => s + plocha(naBody(r.obrys)), 0)
  const st = DUM.steny.filter((s) => s.podlazi === p.id).length
  console.log(`${p.nazev.padEnd(12)} úroveň ${p.uroven.toFixed(3).padStart(7)} m · ${st} stěn · ${m.length} místností · ${sum.toFixed(2)} m²`)
}
const chyb = n.filter((x) => x.uroven === 'chyba').length
const var_ = n.filter((x) => x.uroven === 'varovani').length
console.log(`\n${chyb} chyb, ${var_} varování.`)
process.exit(chyb ? 1 : 0)
