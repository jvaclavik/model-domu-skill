// Rozbory domu z jeho dat: teplota a světlo v místnostech, průchodnost, soukromí a hluk na pozemku.
// Vše jsou orientační odhady pro porovnání variant (kam dát okno, stůl nebo keř), ne projekt vytápění ani hluková studie.
import type { Bod, Dum, Mistnost, Polozka } from './typy'
import { KATALOG } from '../nabytek/katalog'
import { naBody, plocha, teziste, uvnitr, odecti } from './geometrie'
import { obrysDomu, type Vyska } from './teren'
import { naSvet, pripravSteny } from './steny'
import type { PolohaSlunce } from './slunce'

export type StavMistnosti = 'ok' | 'hranice' | 'malo'
export interface Zona {
  m: Mistnost
  id: string
  jmeno: string
  body: Bod[]
  /** Podlaha bez otvorů (schodiště), po dílech. */
  dily: Bod[][]
  plocha: number
  y: number
  vyska: number // světlá výška
  okna: { stred: Bod; ven: Bod; sirka: number; y0: number; y1: number }[]
  /** délka venkovních stěn a stěn k sousedním místnostem (m) */
  venkuM: number
  sousede: Map<number, number>
  /** podíl podlahy na terénu a stropu pod střechou */
  naZemi: number
  podStrechou: number
}
export const nazevMistnosti = (m: Mistnost) => `${m.cislo ? m.cislo + ' ' : ''}${m.nazev}`

const stenyDomu = (d: Dum, teren: Vyska) => pripravSteny(d.steny, d.podlazi, teren, new Map(d.podlazi.filter((p) => p.obrys && p.obrys.length > 2).map((p) => [p.id, teziste(p.obrys!)])))
const PROSKLENE = new Set(['okno', 'balkonove', 'posuvne'])

/** Místnosti s okny, sousedy a stykem se zemí a střechou. */
export function zonyDomu(d: Dum, teren: Vyska): Zona[] {
  const P = new Map(d.podlazi.map((p) => [p.id, p])), poradi = [...d.podlazi].sort((a, b) => a.uroven - b.uroven)
  const zony: Zona[] = (d.mistnosti ?? []).filter((m) => P.has(m.podlazi)).map((m, i) => {
    const p = P.get(m.podlazi)!, body = naBody(m.obrys)
    return { m, id: `${m.podlazi}:${m.cislo ?? m.nazev}:${i}`, jmeno: nazevMistnosti(m), body, dily: odecti(body, p.otvoryVPodlaze), plocha: plocha(body), y: p.uroven, vyska: p.vyska - (p.strop ?? 0.3), okna: [], venkuM: 0, sousede: new Map(), naZemi: 0, podStrechou: 0 }
  })
  const vPodlazi = (id: string) => zony.map((z, i) => ({ z, i })).filter((x) => x.z.m.podlazi === id)
  for (const g of stenyDomu(d, teren)) {
    if (!g.venku) continue
    for (const o of g.s.otvory ?? []) {
      if (!PROSKLENE.has(o.druh)) continue
      const s = o.od + o.sirka / 2, lic = g.venku > 0 ? g.wMin : g.wMax, z = vPodlazi(g.s.podlazi).find(({ z }) => uvnitr(naSvet(g, s, lic - g.venku * 0.3), z.body))?.z
      const y0 = g.P.uroven + (o.parapet ?? 0)
      z?.okna.push({ stred: naSvet(g, s, lic), ven: [g.n.x * g.venku, g.n.y * g.venku], sirka: o.sirka, y0, y1: y0 + o.vyska })
    }
  }
  zony.forEach((z, i) => {
    const okolo = vPodlazi(z.m.podlazi)
    z.body.forEach((a, k) => {
      const b = z.body[(k + 1) % z.body.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 0.25))
      let nx = (b[1] - a[1]) / (L || 1), nz = -(b[0] - a[0]) / (L || 1)
      if (uvnitr([(a[0] + b[0]) / 2 + nx * 0.05, (a[1] + b[1]) / 2 + nz * 0.05], z.body)) (nx = -nx), (nz = -nz)
      for (let s = 0; s < n; s++) {
        const t = (s + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, zz = a[1] + (b[1] - a[1]) * t
        let j = -1
        for (let v = 0.1; v < 0.75 && j < 0; v += 0.1) j = okolo.find((o) => o.i !== i && uvnitr([x + nx * v, zz + nz * v], o.z.body))?.i ?? -1
        if (j >= 0) z.sousede.set(j, (z.sousede.get(j) ?? 0) + L / n)
        else z.venkuM += L / n
      }
    })
    const kde = poradi.findIndex((p) => p.id === z.m.podlazi), nad = poradi[kde + 1], pod = poradi[kde - 1]
    z.podStrechou = nad && zony.some((q) => q.m.podlazi === nad.id && uvnitr(teziste(z.body), q.body)) ? 0 : nad ? 0.3 : 1
    z.naZemi = pod ? 0 : 1
  })
  return zony
}

// ─────────────────────────── teplo ───────────────────────────
export interface NastaveniTepla { topeni: 'auto' | 'zap' | 'vyp'; pocasi: 'jasno' | 'zatazeno' }
export interface VysledekTepla {
  mistnosti: { zona: Zona; teplota: number; cil: number; topeni: number; slunce: number; stav: StavMistnosti }[]
  venku: number
  prumer: number
  topiSe: boolean
  vykon: number
  ztrata: number // W při −12 °C
}
/** Barvy mapy tepla (°C → barva). */
export const STUPNICE_TEPLA: [number, string][] = [[14, '#3b6fd4'], [17, '#4fa7d9'], [20, '#58b368'], [23, '#c3cf4a'], [26, '#f0a53a'], [30, '#d9442f']]
const MESICNI = [-1.5, -0.3, 3.8, 9, 13.7, 17, 18.8, 18.4, 13.8, 8.6, 3.7, -0.2] // průměry pro nížiny a pahorkatiny ČR
const cilova = (n: string) => (/koupel|wc/i.test(n) ? 23 : /zádveř|chodb|hala|schodi|sklad|techn|gar/i.test(n) ? 18 : 21)

export function teplo(zony: Zona[], datum: Date, slunce: (d: Date) => { p: PolohaSlunce; smer: [number, number, number] }, N: NastaveniTepla): VysledekTepla {
  const U = { stena: 0.2, okno: 0.85, strecha: 0.15, zem: 0.25, pricka: 1.4 }
  const den = datum.getMonth() + (datum.getDate() - 15) / 30, m0 = Math.floor(den), f = den - m0
  const prumer = MESICNI[(m0 + 12) % 12] * (1 - f) + MESICNI[(m0 + 13) % 12] * f, h = datum.getHours() + datum.getMinutes() / 60
  const vykyv = N.pocasi === 'jasno' ? 5 : 2, venku = prumer + vykyv * Math.cos(((h - 15) / 12) * Math.PI)
  // zisk oknem teď a v průměru za den: dům teplo drží, proto se skutečný vliv slunce míchá z obou
  const ozareni = (kdy: Date, ven: Bod) => {
    const s = slunce(kdy)
    if (s.p.vyska <= 0) return 0
    const mrak = N.pocasi === 'jasno' ? 1 : 0.12, sila = 850 * Math.min(1, s.p.vyska / 18)
    return sila * mrak * Math.max(0, s.smer[0] * ven[0] + s.smer[2] * ven[1]) + 90 * Math.min(1, s.p.vyska / 30)
  }
  const hodiny = Array.from({ length: 12 }, (_, i) => new Date(datum.getFullYear(), datum.getMonth(), datum.getDate(), i * 2 + 1))
  const stineni = prumer > 15 ? 0.55 : 1 // v létě se přes den zatahují závěsy a žaluzie
  const zisky = zony.map((z) => z.okna.reduce((q, o) => {
    const A = o.sirka * (o.y1 - o.y0) * 0.75 * 0.5 * stineni
    return q + A * (0.35 * ozareni(datum, o.ven) + (0.65 / hodiny.length) * hodiny.reduce((s, k) => s + ozareni(k, o.ven), 0))
  }, 0))
  const vodive = zony.map((z) => {
    const okna = z.okna.reduce((s, o) => s + o.sirka * (o.y1 - o.y0), 0)
    const vetrani = 0.33 * 0.35 * z.plocha * z.vyska
    return { ven: 1.1 * (okna * U.okno + Math.max(0, z.venkuM * (z.vyska + 0.3) - okna) * U.stena + z.podStrechou * z.plocha * U.strecha) + vetrani, zem: z.naZemi * z.plocha * U.zem }
  })
  const vazby: [number, number, number][] = []
  zony.forEach((z, i) => {
    for (const [j, L] of z.sousede) if (j > i) vazby.push([i, j, L * z.vyska * U.pricka + 6])
    zony.forEach((q, j) => {
      if (j > i && q.m.podlazi !== z.m.podlazi && Math.abs(q.y - z.y) < 4 && uvnitr(teziste(q.body), z.body)) vazby.push([i, j, Math.min(q.plocha, z.plocha) * 0.6])
    })
  })
  const topiSe = N.topeni === 'zap' || (N.topeni === 'auto' && prumer < 13)
  const bilance = (tv: number, slun: boolean) => {
    const T = zony.map(() => 20), Q = zony.map(() => 0)
    for (let k = 0; k < 400; k++)
      zony.forEach((z, i) => {
        const v = vodive[i]
        let a = v.ven + v.zem, q = v.ven * tv + v.zem * 9 + (slun ? zisky[i] : 0) + (slun ? 3.5 : 0) * z.plocha
        for (const [x, y, w] of vazby) if (x === i || y === i) (a += w), (q += w * T[x === i ? y : x])
        const bez = q / a, cil = cilova(z.m.nazev)
        Q[i] = topiSe && bez < cil ? Math.min(75 * z.plocha, (cil - bez) * a) : 0
        // když je doma horko a venku chladněji, okna se otevřou (až 3 výměny vzduchu za hodinu)
        const vetrat = !topiSe && bez > 24 && tv < bez ? Math.min(1, (T[i] - 23.5) / 2) * 0.33 * 3 * z.plocha * z.vyska : 0
        const cista = vetrat > 0 ? (q + vetrat * tv) / (a + vetrat) : bez + Q[i] / a
        T[i] += (cista - T[i]) * 0.6
      })
    return { T, Q }
  }
  const { T, Q } = bilance(prumer + (venku - prumer) * 0.25, true)
  const ztrata = zony.reduce((s, z, i) => s + vodive[i].ven * (cilova(z.m.nazev) + 12) + vodive[i].zem * 12, 0)
  return {
    mistnosti: zony.map((zona, i) => {
      const cil = cilova(zona.m.nazev), t = T[i]
      return { zona, teplota: t, cil, topeni: Q[i], slunce: zisky[i], stav: t > 27.5 || t < cil - 3 ? 'malo' : t > 25.5 || t < cil - 1 ? 'hranice' : 'ok' }
    }),
    venku, prumer, topiSe, vykon: Q.reduce((a, b) => a + b, 0), ztrata,
  }
}

// ─────────────────────────── světlo ───────────────────────────
export type ZdrojSvetla = 'svetla' | 'denni' | 'obe'
export interface VysledekSvetla {
  mistnosti: { zona: Zona; lx: number; cil: number; stav: StavMistnosti; mrizka: { x0: number; z0: number; nx: number; nz: number; krok: number; lx: Float32Array } }[]
}
/** Barvy mapy světla (lx → barva). */
export const STUPNICE_SVETLA: [number, string][] = [[0, '#1b2140'], [50, '#4a4a8f'], [100, '#a05aa0'], [200, '#e08a4a'], [500, '#f7cf4f'], [1000, '#fff6c8']]
const cilSvetla = (n: string) => (/pracov|kuchy|dílna/i.test(n) ? 200 : /koupel|obýv|jídel/i.test(n) ? 150 : /ložn|pokoj|wc/i.test(n) ? 100 : 60)
const ROVINA = 0.85 // výška, ve které se světlo hodnotí (deska stolu)

export function svetlo(zony: Zona[], d: Dum, nabytek: Polozka[], sviti: (p: Polozka) => boolean, zdroj: ZdrojSvetla, vyskaSlunce: number, zatazeno: boolean): VysledekSvetla {
  const s = Math.max(0, Math.sin((Math.max(0, vyskaSlunce + 2) * Math.PI) / 180))
  const venku = zdroj === 'svetla' ? 0 : zatazeno ? 9000 * s : 3500 * Math.min(1, s * 6) + 14000 * s
  const P = new Map(d.podlazi.map((p) => [p.id, p]))
  return {
    mistnosti: zony.map((zona) => {
      const xs = zona.body.map((b) => b[0]), zs = zona.body.map((b) => b[1]), krok = Math.max(0.2, Math.sqrt(zona.plocha) / 22)
      const x0 = Math.min(...xs), z0 = Math.min(...zs), nx = Math.ceil((Math.max(...xs) - x0) / krok), nz = Math.ceil((Math.max(...zs) - z0) / krok), lx = new Float32Array(nx * nz).fill(-1)
      const povrch = 2 * zona.plocha + (zona.venkuM + [...zona.sousede.values()].reduce((a, b) => a + b, 0)) * zona.vyska
      const lampy = zdroj === 'denni' ? [] : nabytek.flatMap((p) => {
        const t = KATALOG[p.typ]
        if (!t?.svetlo || p.podlazi !== zona.m.podlazi || !uvnitr([p.x, p.z], zona.body) || !sviti(p)) return []
        const q = P.get(p.podlazi)!, a = (-(p.rot ?? 0) * Math.PI) / 180, [bx, by, bz] = t.svetlo.bod
        return [{ x: p.x + Math.cos(a) * bx + Math.sin(a) * bz, z: p.z - Math.sin(a) * bx + Math.cos(a) * bz, y: (t.naStrop ? q.vyska - (q.strop ?? 0.3) : 0) + (p.y ?? 0) + by, lm: t.svetlo.lm }]
      })
      // odražené světlo: co do místnosti přijde, se rozptýlí po stěnách (odrazivost ~0,55)
      const tokOken = zona.okna.reduce((q, o) => q + o.sirka * (o.y1 - o.y0) * 0.55 * venku * 0.42, 0)
      const odraz = ((tokOken + lampy.reduce((q, l) => q + l.lm, 0) * 0.8) * 0.55) / (povrch * 0.45) * 0.8
      let soucet = 0, n = 0
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const x = x0 + (i + 0.5) * krok, z = z0 + (j + 0.5) * krok
        if (!uvnitr([x, z], zona.body)) continue
        let E = odraz
        if (venku) for (const o of zona.okna) {
          // okno jako svítící plocha rozdělená na díly; obloha má jas venku/π
          const dy = Math.max(o.y0, zona.y + ROVINA)
          if (o.y1 <= dy) continue
          for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) {
            const t = ((a + 0.5) / 4 - 0.5) * o.sirka, ox = o.stred[0] - o.ven[1] * t - x, oz = o.stred[1] + o.ven[0] * t - z, oy = dy + ((b + 0.5) / 3) * (o.y1 - dy) - zona.y - ROVINA
            const r2 = ox * ox + oz * oz + oy * oy + 0.05, r = Math.sqrt(r2), kOknu = (ox * o.ven[0] + oz * o.ven[1]) / r
            if (kOknu > 0) E += ((venku / Math.PI) * 0.55 * kOknu * (oy / r) * ((o.sirka * (o.y1 - dy)) / 12)) / r2
          }
        }
        for (const l of lampy) {
          const v = l.y - ROVINA, r2 = (l.x - x) ** 2 + (l.z - z) ** 2 + v * v
          if (v > 0) E += ((l.lm / (4 * Math.PI)) * 1.3 * v) / Math.pow(Math.max(0.15, r2), 1.5)
        }
        lx[j * nx + i] = E
        soucet += E
        n++
      }
      const prumer = n ? soucet / n : 0, cil = cilSvetla(zona.m.nazev)
      return { zona, lx: prumer, cil, stav: prumer >= cil ? 'ok' : prumer >= cil * 0.55 ? 'hranice' : 'malo', mrizka: { x0, z0, nx, nz, krok, lx } }
    }),
  }
}

// ─────────────────────────── průchodnost ───────────────────────────
export interface VysledekPohybu {
  podlazi: { id: string; y: number; x0: number; z0: number; nx: number; nz: number; krok: number; provoz: Float32Array }[]
  hrdla: { podlazi: string; x: number; z: number; sirka: number; provoz: number }[]
  /** místa, kam se kvůli nábytku nedá dojít */
  nedostupne: string[]
  metru: number
  cest: number
}
interface Cil { podlazi: string; x: number; z: number; vaha: number; jmeno: string }
const NEPREKAZI = /^(koberec|obrazy|zaves|deskaNaradi|svetlo|potosZavesny|lampaKoule|lampaStolni|lustr)/
const KROK = 0.1

export function pruchodnost(d: Dum, zony: Zona[], nabytek: Polozka[], teren: Vyska, osob: number, leto: boolean): VysledekPohybu {
  const steny = stenyDomu(d, teren), serazena = [...d.podlazi].sort((a, b) => a.uroven - b.uroven)
  const cile: Cil[] = [], loznic = Math.max(1, zony.filter((z) => /ložn|pokoj|dětsk/i.test(z.m.nazev) && !/obýv/i.test(z.m.nazev)).length)
  const kde = (p: Polozka) => zony.find((z) => z.m.podlazi === p.podlazi && uvnitr([p.x, p.z], z.body))
  /** kolikrát denně se ke které věci chodí (celá domácnost) */
  const NAVSTEVY: [RegExp, number][] = [[/^(kuchynLinka|linka$|linkaPodOknem)/, 7 * osob], [/^(ostruvek)/, 3 * osob], [/^stul/, 3 * osob], [/^(pohovka|rohova|lenoska|relax)/, 3 * osob], [/^wc/, 5 * osob], [/umyvadlo/, 5 * osob], [/^(vana|sprcha)/, osob], [/^postel/, (4 * osob) / loznic], [/^(satniSkrin|skrin$)/, (2 * osob) / loznic], [/^psaciStul/, 2 * osob], [/^(pracka|susicka)/, 1], [/^krb/, 1]]
  const pocty = new Map<string, number>()
  for (const p of nabytek) pocty.set(p.typ, (pocty.get(p.typ) ?? 0) + 1)
  for (const p of nabytek) {
    const n = NAVSTEVY.find(([r]) => r.test(p.typ)), z = n && kde(p)
    if (n && z) cile.push({ podlazi: p.podlazi, x: p.x, z: p.z, vaha: n[1] / (/^(postel|satni|skrin|psaci)/.test(p.typ) ? 1 : pocty.get(p.typ)!), jmeno: `${KATALOG[p.typ].nazev} (${z.jmeno})` })
  }
  for (const z of zony) if (!cile.some((c) => c.podlazi === z.m.podlazi && uvnitr([c.x, c.z], z.body)) && !/chodb|hala|zádveř|schodi/i.test(z.m.nazev)) cile.push({ podlazi: z.m.podlazi, x: teziste(z.body)[0], z: teziste(z.body)[1], vaha: 2 * osob, jmeno: z.jmeno })
  for (const g of steny) for (const o of g.s.otvory ?? []) {
    if (!g.venku || (o.druh !== 'vstupni' && o.druh !== 'posuvne' && o.druh !== 'balkonove')) continue
    if (g.P.uroven > teren(...naSvet(g, o.od, 0)) + 1.2) continue // balkon v patře není cesta ven
    const [x, z] = naSvet(g, o.od + o.sirka / 2, g.venku > 0 ? g.wMin - 0.3 : g.wMax + 0.3)
    cile.push({ podlazi: g.s.podlazi, x, z, vaha: o.druh === 'vstupni' ? 4 * osob : (leto ? 5 : 0.5) * osob, jmeno: o.druh === 'vstupni' ? 'Vchod' : 'Dveře na zahradu' })
  }
  // schodiště: dolní konec prvního a horní konec posledního ramene
  const schody = (d.schodiste ?? []).map((s) => {
    const r0 = s.ramena[0], r1 = s.ramena[s.ramena.length - 1], S = { 'x+': [1, 0], 'x-': [-1, 0], 'z+': [0, 1], 'z-': [0, -1] } as const
    const a = S[r0.smer], b = S[r1.smer], L = r1.stupnu * r1.hloubkaStupne
    const i = serazena.findIndex((p) => p.id === s.podlazi)
    return { dole: s.podlazi, nahore: serazena[i + 1]?.id, d: [r0.od[0] - a[0] * 0.4, r0.od[1] - a[1] * 0.4] as Bod, n: [r1.od[0] + b[0] * (L + 0.3), r1.od[1] + b[1] * (L + 0.3)] as Bod, ramena: s.ramena.map((r) => { const v = S[r.smer], l = (r.stupnu - 1) * r.hloubkaStupne; return [r.od[0], r.od[1], r.od[0] + v[0] * l, r.od[1] + v[1] * l, r.sirka / 2] as const }) }
  })
  const vysl: VysledekPohybu = { podlazi: [], hrdla: [], nedostupne: [], metru: 0, cest: 0 }
  const celkem = cile.reduce((s, c) => s + c.vaha, 0) || 1
  for (const p of serazena) {
    const zde = zony.filter((z) => z.m.podlazi === p.id)
    if (!zde.length) continue
    const vse = zde.flatMap((z) => z.body), x0 = Math.min(...vse.map((b) => b[0])) - 0.5, z0 = Math.min(...vse.map((b) => b[1])) - 0.5
    const nx = Math.ceil((Math.max(...vse.map((b) => b[0])) + 0.5 - x0) / KROK), nz = Math.ceil((Math.max(...vse.map((b) => b[1])) + 0.5 - z0) / KROK)
    const volno = new Uint8Array(nx * nz), dvere = new Uint8Array(nx * nz)
    const kresli = (obd: Bod[], v: number, D?: Uint8Array) => {
      const i0 = Math.max(0, Math.floor((Math.min(...obd.map((b) => b[0])) - x0) / KROK)), i1 = Math.min(nx - 1, Math.ceil((Math.max(...obd.map((b) => b[0])) - x0) / KROK))
      const j0 = Math.max(0, Math.floor((Math.min(...obd.map((b) => b[1])) - z0) / KROK)), j1 = Math.min(nz - 1, Math.ceil((Math.max(...obd.map((b) => b[1])) - z0) / KROK))
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (uvnitr([x0 + (i + 0.5) * KROK, z0 + (j + 0.5) * KROK], obd)) (volno[j * nx + i] = v), D && (D[j * nx + i] = 1)
    }
    for (const z of zde) kresli(z.body, 1)
    for (const g of steny) if (g.s.podlazi === p.id) for (const o of g.s.otvory ?? [])
      if ((o.parapet ?? 0) < 0.05 && !g.venku) kresli([naSvet(g, o.od + 0.02, g.wMin - 0.12), naSvet(g, o.od + o.sirka - 0.02, g.wMin - 0.12), naSvet(g, o.od + o.sirka - 0.02, g.wMax + 0.12), naSvet(g, o.od + 0.02, g.wMax + 0.12)], 1, dvere)
    for (const n of nabytek) {
      const t = KATALOG[n.typ]
      if (n.podlazi !== p.id || !t || t.naStrop || NEPREKAZI.test(n.typ) || (n.y ?? 0) > 1.2) continue
      // stůl jde obejít těsně a židle se zasunou, proto se půdorys o kousek zmenší
      const a = ((n.rot ?? 0) * Math.PI) / 180, zm = /zidle/i.test(n.typ) ? 0.6 : 0.96, w = (t.w * zm) / 2, h = (t.d * zm) / 2
      kresli(([[-w, -h], [w, -h], [w, h], [-w, h]] as Bod[]).map(([x, z]) => [n.x + x * Math.cos(a) - z * Math.sin(a), n.z + x * Math.sin(a) + z * Math.cos(a)]), 0)
    }
    for (const o of p.otvoryVPodlaze ?? []) kresli(o, 0)
    const S = schody.filter((s) => s.dole === p.id || s.nahore === p.id)
    for (const s of S) for (const [ax, az, bx, bz, w] of s.ramena) kresli(ax === bx ? [[ax - w, Math.min(az, bz)], [ax + w, Math.min(az, bz)], [ax + w, Math.max(az, bz)], [ax - w, Math.max(az, bz)]] : [[Math.min(ax, bx), az - w], [Math.max(ax, bx), az - w], [Math.max(ax, bx), az + w], [Math.min(ax, bx), az + w]], 0)
    // vzdálenost k nejbližší překážce (dvouprůchodová)
    const vzd = new Float32Array(nx * nz)
    const V = (i: number, j: number) => (i < 0 || j < 0 || i >= nx || j >= nz ? 0 : vzd[j * nx + i])
    for (let k = 0; k < vzd.length; k++) vzd[k] = volno[k] ? 99 : 0
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) vzd[j * nx + i] = Math.min(vzd[j * nx + i], V(i - 1, j) + 1, V(i, j - 1) + 1, V(i - 1, j - 1) + 1.414, V(i + 1, j - 1) + 1.414)
    for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) vzd[j * nx + i] = Math.min(vzd[j * nx + i], V(i + 1, j) + 1, V(i, j + 1) + 1, V(i + 1, j + 1) + 1.414, V(i - 1, j + 1) + 1.414)
    const ceny = Float64Array.from(vzd, (v) => (v < 1.5 ? 0 : v < 3 ? 3 : v < 4.5 ? 1.5 : 1)), cena = (k: number) => ceny[k]
    // souvislé oblasti, kudy se dá chodit; největší = zbytek domu (malé kapsy za nábytkem cílem být nemůžou)
    const oblast = new Int32Array(nx * nz).fill(-1), velikosti: number[] = []
    for (let k0 = 0; k0 < oblast.length; k0++) {
      if (oblast[k0] >= 0 || !cena(k0)) continue
      const c = velikosti.length, zasobnik = [k0]
      oblast[k0] = c
      let n = 0
      for (let k = zasobnik.pop(); k !== undefined; k = zasobnik.pop()) {
        n++
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const i = (k % nx) + di, j = ((k / nx) | 0) + dj, q = j * nx + i
          if (i >= 0 && j >= 0 && i < nx && j < nz && oblast[q] < 0 && cena(q)) (oblast[q] = c), zasobnik.push(q)
        }
      }
      velikosti.push(n)
    }
    const hlavni = velikosti.indexOf(Math.max(...velikosti))
    // nejbližší volné místo u předmětu, ve stejné místnosti a dostupné ze zbytku domu
    const blizko = ([x, z]: Bod) => {
      const tady = zde.find((q) => uvnitr([x, z], q.body))
      const ci = Math.floor((x - x0) / KROK), cj = Math.floor((z - z0) / KROK), R = 16
      let nej = -1, dd = Infinity
      for (let j = Math.max(0, cj - R); j <= Math.min(nz - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(nx - 1, ci + R); i++) {
        const q = Math.hypot(i - ci, j - cj)
        if (q < dd && oblast[j * nx + i] === hlavni && (!tady || uvnitr([x0 + (i + 0.5) * KROK, z0 + (j + 0.5) * KROK], tady.body))) (dd = q), (nej = j * nx + i)
      }
      return nej
    }
    const uzly = cile.filter((c) => c.podlazi === p.id).map((c) => ({ k: blizko([c.x, c.z]), vaha: c.vaha, jmeno: c.jmeno }))
    vysl.nedostupne.push(...uzly.filter((u) => u.k < 0).map((u) => u.jmeno))
    const jinde = cile.filter((c) => c.podlazi !== p.id).reduce((s, c) => s + c.vaha, 0)
    for (const s of S) uzly.push({ k: blizko(s.dole === p.id ? s.d : s.n), vaha: jinde / S.length, jmeno: 'Schodiště' })
    const provoz = new Float32Array(nx * nz)
    uzly.forEach((u, a) => {
      if (u.k < 0) return
      // Float64: ve Float32 by se zaokrouhlené vzdálenosti nerovnaly těm v haldě a místa by se počítala znovu a znovu
      const D = new Float64Array(nx * nz).fill(Infinity), z = new Int32Array(nx * nz).fill(-1), halda = new Halda()
      D[u.k] = 0
      halda.pridej(u.k, 0)
      for (let q = halda.vyber(); q; q = halda.vyber()) {
        const [k, dk] = q
        if (dk > D[k]) continue
        const i = k % nx, j = (k / nx) | 0
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          if ((!di && !dj) || i + di < 0 || j + dj < 0 || i + di >= nx || j + dj >= nz) continue
          const n = k + dj * nx + di, c = cena(n)
          if (!c) continue
          const nd = dk + c * (di && dj ? 1.414 : 1)
          if (nd < D[n]) (D[n] = nd), (z[n] = k), halda.pridej(n, nd)
        }
      }
      uzly.forEach((w, b) => {
        if (b <= a || w.k < 0) return
        if (D[w.k] === Infinity) return
        const n = (2 * u.vaha * w.vaha) / celkem
        vysl.cest += n
        for (let k = w.k; k !== u.k && k >= 0; k = z[k]) {
          provoz[k] += n
          vysl.metru += n * KROK * 1.1
        }
      })
    })
    // hrdla: uličky užší než 70 cm mimo dveře, kudy se často chodí
    const nalezena: { k: number; s: number; n: number }[] = []
    /** Šířka uličky v bodě = nejkratší volná příčka ve čtyřech směrech (chůze těsně podél zdi ve volném prostoru úzké místo není). */
    const pricka = (k: number) => {
      const i0 = k % nx, j0 = (k / nx) | 0
      const kolik = (di: number, dj: number) => {
        let q = 0
        for (let i = i0 + di, j = j0 + dj; q < 12 && i >= 0 && j >= 0 && i < nx && j < nz && volno[j * nx + i]; i += di, j += dj) q++
        return q
      }
      return Math.min(...[[1, 0], [0, 1], [1, 1], [1, -1]].map(([x, z]) => (1 + kolik(x, z) + kolik(-x, -z)) * Math.hypot(x, z))) * KROK
    }
    const uCile = (k: number) => uzly.some((u) => u.k >= 0 && Math.hypot((u.k % nx) - (k % nx), ((u.k / nx) | 0) - ((k / nx) | 0)) < 6) // k věci se jde až těsně
    for (let k = 0; k < provoz.length; k++) if (provoz[k] > 1.5 * osob && !dvere[k] && vzd[k] < 3.5 && !uCile(k)) {
      const sirka = pricka(k)
      if (sirka < 0.65) nalezena.push({ k, s: sirka, n: provoz[k] })
    }
    for (const h of nalezena.sort((a, b) => a.s - b.s || b.n - a.n)) {
      const x = x0 + ((h.k % nx) + 0.5) * KROK, z = z0 + (((h.k / nx) | 0) + 0.5) * KROK
      if (vysl.hrdla.length < 12 && !vysl.hrdla.some((q) => q.podlazi === p.id && Math.hypot(q.x - x, q.z - z) < 1.3)) vysl.hrdla.push({ podlazi: p.id, x, z, sirka: h.s, provoz: h.n })
    }
    // rozprostřít stopu na šířku chůze
    const rozmazane = new Float32Array(nx * nz)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (!volno[j * nx + i]) continue
      let s = 0, w = 0
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) if (i + di >= 0 && j + dj >= 0 && i + di < nx && j + dj < nz) { const q = Math.exp(-(di * di + dj * dj) / 3); (s += q * provoz[(j + dj) * nx + i + di]), (w += q) }
      rozmazane[j * nx + i] = s / w
    }
    vysl.podlazi.push({ id: p.id, y: p.uroven, x0, z0, nx, nz, krok: KROK, provoz: rozmazane })
  }
  return vysl
}
class Halda {
  private h: [number, number][] = []
  pridej(k: number, d: number) {
    const h = this.h
    let i = h.push([k, d]) - 1
    for (; i > 0; ) { const r = (i - 1) >> 1; if (h[r][1] <= h[i][1]) break; [h[r], h[i]] = [h[i], h[r]]; i = r }
  }
  vyber(): [number, number] | null {
    const h = this.h
    if (!h.length) return null
    const v = h[0], p = h.pop()!
    if (h.length) {
      h[0] = p
      for (let i = 0; ; ) {
        const l = 2 * i + 1, r = l + 1
        let m = i
        if (l < h.length && h[l][1] < h[m][1]) m = l
        if (r < h.length && h[r][1] < h[m][1]) m = r
        if (m === i) break
        ;[h[m], h[i]] = [h[i], h[m]]
        i = m
      }
    }
    return v
  }
}

// ─────────────────────────── soukromí a hluk na pozemku ───────────────────────────
export interface NastaveniPozemku { soukromi: boolean; hluk: boolean; stojim: boolean; zUlice: boolean; odSousedu: boolean }
export interface VysledekPozemku {
  x0: number; z0: number; nx: number; nz: number; krok: number
  /** 0 = špatné (na očích / hluk) … 1 = dobré; −1 = mimo pozemek nebo pod domem */
  skore: Float32Array
  soukrome?: number
  naOcich?: number
  klidne?: number
  dbMin?: number
  dbMax?: number
}
/** Má dům data, ze kterých se dá soukromí a hluk počítat? */
export const maOkoliProRozbor = (d: Dum) => !!d.ulice?.length || !!d.okoli?.stavby?.length

interface Prekazka { a: Bod; b: Bod; vrch: number; utlum: number; propust: number }
export function pozemek(d: Dum, nabytek: Polozka[], teren: Vyska, N: NastaveniPozemku): VysledekPozemku | null {
  const poz = d.teren?.pozemek
  if (!poz || poz.length < 3 || !maOkoliProRozbor(d)) return null
  const dum = obrysDomu(d), prekazky: Prekazka[] = [], koruny: { x: number; z: number; r: number; y0: number; y1: number; propust: number }[] = []
  const hrana = (o: Bod[], vrch: number, utlum: number, propust: number) => o.forEach((a, i) => prekazky.push({ a, b: o[(i + 1) % o.length], vrch, utlum, propust }))
  hrana(dum, Math.max(...d.podlazi.map((p) => p.uroven + p.vyska)) + 2, 14, 0)
  for (const s of d.okoli?.stavby ?? []) hrana(s.obrys, teren(...teziste(s.obrys)) + s.vyska + 2, 12, 0)
  for (const p of d.ploty ?? []) {
    const v = p.vyska ?? 1.5, [u, q] = p.druh === 'plny' ? [6, 0] : p.druh === 'zivy' ? [2, 0.05] : p.druh === 'latky' ? [3, 0.3] : [0, 1]
    for (let i = 1; i < p.body.length; i++) prekazky.push({ a: p.body[i - 1], b: p.body[i], vrch: teren(...p.body[i]) + v, utlum: u, propust: q })
  }
  for (const n of nabytek) {
    const t = KATALOG[n.typ]
    if (n.podlazi !== 'venku' || !t || !(t.strom || /^(jehlicnan|tuje|zivyPlot|altan)/.test(n.typ))) continue
    const nizky = /zivyPlot|ker|rybiz|tavol/i.test(n.typ), y = teren(n.x, n.z), r = Math.max(t.w, t.d) / 2
    koruny.push({ x: n.x, z: n.z, r, y0: y + (nizky || /jehlic|tuje|serik|rakyt/.test(n.typ) ? 0 : 1.6), y1: y + (nizky ? 1.6 : r * 2 + 2), propust: 0.35 })
  }
  // odkud se kouká a odkud jde hluk: body podél ulice, okna sousedů
  const oci: { x: number; z: number; y: number }[] = [], zdroje: { x: number; z: number; e: number }[] = []
  for (const u of d.ulice ?? []) for (let i = 1; i < u.body.length; i++) {
    const [a, b] = [u.body[i - 1], u.body[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2.5))
    for (let k = 0; k < n; k++) {
      const x = a[0] + ((b[0] - a[0]) * (k + 0.5)) / n, z = a[1] + ((b[1] - a[1]) * (k + 0.5)) / n
      if (N.zUlice) oci.push({ x, z, y: teren(x, z) + 1.65 })
      zdroje.push({ x, z, e: ((L / n) * 10 * Math.pow(10, (u.hluk ?? 58) / 10)) / Math.PI })
    }
  }
  if (N.odSousedu) for (const s of d.okoli?.stavby ?? []) {
    const c = teziste(s.obrys)
    s.obrys.forEach((a, i) => {
      const b = s.obrys[(i + 1) % s.obrys.length], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, l = Math.hypot(x - c[0], z - c[1]) || 1
      for (const h of s.vyska > 4.5 ? [1.6, 4.4] : [1.6]) oci.push({ x: x + ((x - c[0]) / l) * 0.3, z: z + ((z - c[1]) / l) * 0.3, y: teren(x, z) + h })
    })
  }
  const xs = poz.map((b) => b[0]), zs = poz.map((b) => b[1]), krok = Math.max(0.5, Math.sqrt(plocha(poz)) / 55)
  const x0 = Math.min(...xs), z0 = Math.min(...zs), nx = Math.ceil((Math.max(...xs) - x0) / krok) + 1, nz = Math.ceil((Math.max(...zs) - z0) / krok) + 1
  const skore = new Float32Array(nx * nz).fill(-1)
  /** Kde úsečka p→q protne překážku (podíl délky), jinak −1. */
  const protne = (px: number, pz: number, qx: number, qz: number, h: Prekazka) => {
    const rx = qx - px, rz = qz - pz, sx = h.b[0] - h.a[0], sz = h.b[1] - h.a[1], det = rx * sz - rz * sx
    if (Math.abs(det) < 1e-9) return -1
    const t = ((h.a[0] - px) * sz - (h.a[1] - pz) * sx) / det, u = ((h.a[0] - px) * rz - (h.a[1] - pz) * rx) / det
    return t > 0.001 && t < 0.999 && u >= 0 && u <= 1 ? t : -1
  }
  let n = 0, soukrome = 0, naOcich = 0, klidne = 0, dbMin = Infinity, dbMax = -Infinity
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * krok, z = z0 + j * krok
    if (!uvnitr([x, z], poz) || uvnitr([x, z], dum)) continue
    n++
    const y = teren(x, z)
    let s = 1
    if (N.soukromi) {
      const oko = y + (N.stojim ? 1.6 : 1.15)
      let videt = 0
      for (const o of oci) {
        let p = 1
        for (const h of prekazky) {
          const t = protne(x, z, o.x, o.z, h)
          if (t >= 0 && oko + (o.y - oko) * t < h.vrch) p *= h.propust
          if (p < 0.02) break
        }
        if (p < 0.02) continue
        for (const k of koruny) {
          const L = Math.hypot(o.x - x, o.z - z) || 1, t = ((k.x - x) * (o.x - x) + (k.z - z) * (o.z - z)) / (L * L)
          if (t <= 0 || t >= 1) continue
          const yy = oko + (o.y - oko) * t
          if (Math.hypot(x + (o.x - x) * t - k.x, z + (o.z - z) * t - k.z) < k.r && yy > k.y0 && yy < k.y1) p *= k.propust
        }
        videt += p / (1 + ((o.x - x) ** 2 + (o.z - z) ** 2) / 220)
      }
      s = Math.exp(-videt * 0.55)
      if (s > 0.6) soukrome++
      if (s < 0.3) naOcich++
    }
    if (N.hluk) {
      let e = 0
      for (const q of zdroje) {
        let u = 0
        for (const h of prekazky) if (h.utlum && protne(x, z, q.x, q.z, h) >= 0) u = Math.max(u, h.utlum)
        e += (q.e * Math.pow(10, -u / 10)) / ((q.x - x) ** 2 + (q.z - z) ** 2 + 1)
      }
      const db = 10 * Math.log10(e + 1000)
      dbMin = Math.min(dbMin, db)
      dbMax = Math.max(dbMax, db)
      if (db < 50) klidne++
      s = Math.min(s, Math.max(0, Math.min(1, (62 - db) / 20)))
    }
    skore[j * nx + i] = s
  }
  return { x0, z0, nx, nz, krok, skore, ...(N.soukromi && { soukrome: soukrome / (n || 1), naOcich: naOcich / (n || 1) }), ...(N.hluk && { klidne: klidne / (n || 1), dbMin, dbMax }) }
}
/** Barva na škále špatné → dobré (soukromí, klid). */
export const SKALA_POZEMKU = ['#d9442f', '#f0a53a', '#e8d95a', '#58b368']
