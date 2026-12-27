// Kontrola dat domu: najde chyby z přepisu výkresů dřív, než je člověk uvidí v modelu.
// Spouští se v prohlížeči (panel Kontrola) i z příkazové řádky: npm run kontrola.
import type { Dum } from './typy'
import { naBody, plocha, uvnitr, vzdalenostOdHranice } from './geometrie'
import { naSvet, pripravSteny } from './steny'
import { funkceTerenu } from './teren'

export interface Nalez {
  uroven: 'chyba' | 'varovani' | 'info'
  text: string
}

const m2 = (x: number) => x.toFixed(2).replace('.', ',')
const mm = (x: number) => Math.round(x * 1000)

/** katalog = známé typy nábytku (KATALOG); bez něj se typy nekontrolují. */
export function zkontroluj(d: Dum, katalog?: Record<string, { nazev: string }>): Nalez[] {
  const out: Nalez[] = []
  const chyba = (text: string) => out.push({ uroven: 'chyba', text })
  const varovani = (text: string) => out.push({ uroven: 'varovani', text })
  const info = (text: string) => out.push({ uroven: 'info', text })
  const P = new Map(d.podlazi.map((p) => [p.id, p]))
  if (P.size !== d.podlazi.length) chyba('Dvě podlaží mají stejné id.')

  for (const s of d.okoli?.stavby ?? []) {
    if (s.obrys.length < 3) chyba(`Stavba v okolí ${s.popis ?? ''}: obrys potřebuje aspoň 3 body.`)
    if (!(s.vyska > 0) || s.vyska > 200) chyba(`Stavba v okolí ${s.popis ?? ''}: výška ${s.vyska} m není v pořádku (metry nad patou).`)
  }

  // ── stěny a otvory ──
  for (const s of d.steny) {
    const jm = s.id ?? `${s.podlazi} [${s.od}]→[${s.do}]`
    if (!P.has(s.podlazi)) chyba(`Stěna ${jm}: neznámé podlaží „${s.podlazi}“.`)
    if (Math.hypot(s.do[0] - s.od[0], s.do[1] - s.od[1]) < 0.01) chyba(`Stěna ${jm}: začátek a konec jsou stejný bod.`)
    if (!(s.tl > 0)) chyba(`Stěna ${jm}: tloušťka musí být kladná (m, ne mm).`)
    if (s.tl > 1.2) varovani(`Stěna ${jm}: tloušťka ${s.tl} m je podezřele velká – nejsou to milimetry?`)
    if (s.fasada && s.fasada.tl >= s.tl) chyba(`Stěna ${jm}: fasáda (${s.fasada.tl} m) je tlustší než celá stěna (${s.tl} m). tl je celková tloušťka včetně zateplení.`)
  }
  const stredy = new Map<string, [number, number]>()
  for (const p of d.podlazi) if (p.obrys) stredy.set(p.id, [p.obrys.reduce((s, b) => s + b[0], 0) / p.obrys.length, p.obrys.reduce((s, b) => s + b[1], 0) / p.obrys.length])
  const G = pripravSteny(d.steny, d.podlazi, funkceTerenu(d), stredy)
  for (const g of G) {
    const jm = g.s.id ?? `${g.s.podlazi} [${g.s.od}]→[${g.s.do}]`
    const vys = g.y1 - g.P.uroven
    const ot = [...(g.s.otvory ?? [])].sort((a, b) => a.od - b.od)
    for (const o of ot) {
      const kde = `Stěna ${jm}, ${o.druh} od ${m2(o.od)} m`
      if (o.sirka > 10 || o.vyska > 10 || o.od > 100) chyba(`${kde}: rozměry vypadají jako milimetry – zadávej metry.`)
      if (o.od < -0.001 || o.od + o.sirka > g.L + 0.001) chyba(`${kde}: otvor (${m2(o.od)}–${m2(o.od + o.sirka)} m) přesahuje stěnu dlouhou ${m2(g.L)} m.`)
      const s0 = o.parapet ?? 0
      if (s0 + o.vyska > vys + 0.001) varovani(`${kde}: vršek otvoru ${m2(s0 + o.vyska)} m je nad stěnou (${m2(vys)} m nad podlahou).`)
      if (o.druh === 'okno' && (o.parapet ?? 0) < 0.01) info(`${kde}: okno bez parapetu – není to spíš balkonové dveře?`)
      if ((o.druh === 'dvere' || o.druh === 'vstupni') && o.sirka < 0.6) varovani(`${kde}: dveře užší než 600 mm.`)
    }
    for (let i = 1; i < ot.length; i++) {
      const a = ot[i - 1], b = ot[i]
      const ya = [a.parapet ?? 0, (a.parapet ?? 0) + a.vyska], yb = [b.parapet ?? 0, (b.parapet ?? 0) + b.vyska]
      if (b.od < a.od + a.sirka - 0.001 && yb[0] < ya[1] && ya[0] < yb[1]) chyba(`Stěna ${jm}: otvory od ${m2(a.od)} a od ${m2(b.od)} m se překrývají.`)
    }
  }

  // ── místnosti ──
  const mistnosti = (d.mistnosti ?? []).map((r) => ({ r, b: naBody(r.obrys) }))
  for (const { r, b } of mistnosti) {
    const jm = `${r.cislo ? r.cislo + ' ' : ''}${r.nazev}`
    if (!P.has(r.podlazi)) chyba(`Místnost ${jm}: neznámé podlaží „${r.podlazi}“.`)
    const A = plocha(b)
    if (A < 0.3) chyba(`Místnost ${jm}: plocha ${m2(A)} m² – špatný obrys?`)
    if (r.plocha) {
      const rozdil = A - r.plocha
      if (Math.abs(rozdil) > Math.max(0.3, r.plocha * 0.03)) varovani(`Místnost ${jm}: spočtená plocha ${m2(A)} m² ≠ ${m2(r.plocha)} m² z výkresu (rozdíl ${rozdil > 0 ? '+' : ''}${m2(rozdil)} m²). Zkontroluj obrys nebo tloušťky stěn.`)
    }
  }
  // překryv místností (vzorkování po 10 cm)
  const podle = new Map<string, typeof mistnosti>()
  for (const x of mistnosti) podle.set(x.r.podlazi, [...(podle.get(x.r.podlazi) ?? []), x])
  for (const seznam of podle.values())
    for (let i = 0; i < seznam.length; i++)
      for (let j = i + 1; j < seznam.length; j++) {
        const A = seznam[i], B = seznam[j]
        const bb = (b: [number, number][]) => [Math.min(...b.map((p) => p[0])), Math.min(...b.map((p) => p[1])), Math.max(...b.map((p) => p[0])), Math.max(...b.map((p) => p[1]))]
        const [a0, a1, a2, a3] = bb(A.b), [b0, b1, b2, b3] = bb(B.b)
        const x0 = Math.max(a0, b0), z0 = Math.max(a1, b1), x1 = Math.min(a2, b2), z1 = Math.min(a3, b3)
        if (x1 <= x0 || z1 <= z0) continue
        let n = 0
        for (let x = x0 + 0.05; x < x1; x += 0.1) for (let z = z0 + 0.05; z < z1; z += 0.1) if (uvnitr([x, z], A.b) && uvnitr([x, z], B.b)) n++
        if (n * 0.01 > 0.1) varovani(`Místnosti ${A.r.nazev} a ${B.r.nazev} (${A.r.podlazi}) se překrývají o ~${m2(n * 0.01)} m².`)
      }
  // stěna vede středem místnosti (chyba v souřadnici)
  for (const g of G) {
    const vM = podle.get(g.s.podlazi) ?? []
    const stredW = (g.wMin + g.wMax) / 2
    for (const { r, b } of vM) {
      let uvnitrKusu = 0
      const kroky = Math.max(2, Math.ceil(g.L / 0.25))
      for (let k = 1; k < kroky; k++) {
        const pt = naSvet(g, (g.L * k) / kroky, stredW)
        if (uvnitr(pt, b) && vzdalenostOdHranice(pt, b) > g.s.tl / 2 + 0.05) uvnitrKusu++
      }
      if (uvnitrKusu * (g.L / kroky) > 0.3) varovani(`Stěna ${g.s.id ?? `[${g.s.od}]→[${g.s.do}]`} vede místností ${r.nazev} (${m2(uvnitrKusu * (g.L / kroky))} m) – posunutá souřadnice, nebo chybí dělení místnosti?`)
    }
  }

  // ── schodiště ──
  for (const s of d.schodiste ?? []) {
    const p = P.get(s.podlazi)
    if (!p) {
      chyba(`Schodiště: neznámé podlaží „${s.podlazi}“.`)
      continue
    }
    const vys = s.ramena.reduce((x, r) => x + r.stupnu * r.vyskaStupne, 0)
    const nad = [...d.podlazi].filter((q) => q.uroven > p.uroven).sort((a, b) => a.uroven - b.uroven)[0]
    if (nad && s.ramena.length === 1 && Math.abs(p.uroven + vys - nad.uroven) > 0.02) varovani(`Schodiště z ${p.nazev}: ${s.ramena[0].stupnu} × ${mm(s.ramena[0].vyskaStupne)} mm = ${m2(vys)} m, ale ${nad.nazev} je o ${m2(nad.uroven - p.uroven)} m výš.`)
    for (const r of s.ramena) {
      const krok = 2 * r.vyskaStupne + r.hloubkaStupne
      if (krok < 0.59 || krok > 0.66) info(`Schodiště z ${p.nazev}: 2h + b = ${mm(krok)} mm (pohodlné je 600–650).`)
    }
  }

  // ── nábytek ──
  for (const n of d.nabytek ?? []) {
    if (katalog && !katalog[n.typ]) chyba(`Nábytek: neznámý typ „${n.typ}“ (seznam typů je v src/nabytek/katalog.ts).`)
    if (n.podlazi !== 'venku' && !P.has(n.podlazi)) chyba(`Nábytek ${n.typ}: neznámé podlaží „${n.podlazi}“.`)
    if (n.podlazi !== 'venku' && mistnosti.length && !(podle.get(n.podlazi) ?? []).some(({ b }) => uvnitr([n.x, n.z], b))) varovani(`Nábytek ${katalog?.[n.typ]?.nazev ?? n.typ} [${m2(n.x)}, ${m2(n.z)}] stojí mimo všechny místnosti ${n.podlazi}.`)
  }

  if (!d.mistnosti?.length) info('Zatím nejsou zadané místnosti – bez nich nejsou vidět popisky a kontrola ploch.')
  if (!d.poloha) info('Chybí poloha domu (lat/lon) – slunce se počítá pro střed ČR.')
  return out
}
