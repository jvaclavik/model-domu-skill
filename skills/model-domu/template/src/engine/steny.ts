// Stěny s otvory (okna, dveře) a jejich výplně. Stěna = úsečka od→do s tloušťkou; rohy, kde se potkají
// právě dvě stěny stejného podlaží, se samy dořeší pokosem. Otvory se z kusu stěny „vykousnou“ a doplní rámem.
import * as THREE from 'three'
import type { Bod, Otvor, Podlazi, Stena } from './typy'
import { mat } from './materialy'
import { hranol, orizni } from './geometrie'

const EPS = 0.01 // body blíž než 1 cm jsou stejné

/** Stěna připravená ke stavbě: lokální soustava (s podél stěny, w kolmo – kladně doleva od směru od→do). */
export interface StenaG {
  s: Stena
  P: Podlazi
  a: THREE.Vector2 // od
  u: THREE.Vector2 // jednotkový směr
  n: THREE.Vector2 // normála doleva (na výkrese, z dolů): (uz, −ux)
  L: number
  wMin: number
  wMax: number
  /** strana venku: +1 = vlevo (kladné w), −1 = vpravo, 0 = vnitřní stěna */
  venku: 1 | -1 | 0
  /** pokos: s konce stěny jako lineární funkce w (s = k0 + k1·w) na začátku a na konci */
  zacatek: [number, number]
  konec: [number, number]
  y0: number
  y1: number
}

export const naSvet = (g: StenaG, s: number, w: number): Bod => [g.a.x + s * g.u.x + w * g.n.x, g.a.y + s * g.u.y + w * g.n.y]

/** Připraví stěny: lokální soustavy, strana venku, výšky a pokosy rohů. */
export function pripravSteny(steny: Stena[], podlazi: Podlazi[], terenY: (x: number, z: number) => number, stredy: Map<string, Bod>): StenaG[] {
  const P = new Map(podlazi.map((p) => [p.id, p]))
  const nejnizsi = Math.min(...podlazi.map((p) => p.uroven))
  const out: StenaG[] = []
  for (const s of steny) {
    const p = P.get(s.podlazi)
    if (!p) continue
    const a = new THREE.Vector2(...s.od), b = new THREE.Vector2(...s.do)
    const L = a.distanceTo(b)
    if (L < EPS || s.tl <= 0) continue
    const u = b.clone().sub(a).divideScalar(L)
    const n = new THREE.Vector2(u.y, -u.x)
    const strana = s.strana ?? 'osa'
    const [wMin, wMax] = strana === 'vlevo' ? [0, s.tl] : strana === 'vpravo' ? [-s.tl, 0] : [-s.tl / 2, s.tl / 2]
    // venku: zadané, jinak strana dál od středu podlaží (jen u stěn s fasádou nebo s okny/vstupem)
    let venku: 1 | -1 | 0 = 0
    if (s.venku) venku = s.venku === 'vlevo' ? 1 : -1
    else if (s.fasada || (s.otvory ?? []).some((o) => o.druh !== 'dvere' && o.druh !== 'pruchod')) {
      const c = stredy.get(s.podlazi)
      if (c) {
        const mid = a.clone().add(b).multiplyScalar(0.5)
        venku = (c[0] - mid.x) * n.x + (c[1] - mid.y) * n.y > 0 ? -1 : 1
      }
    }
    let y0 = p.uroven + (s.odY ?? 0)
    const y1 = p.uroven + (s.vyska ?? p.vyska)
    // obvodové stěny nejnižšího podlaží sahají až k terénu (na svahu jinak „visí ve vzduchu“)
    if (venku !== 0 && p.uroven === nejnizsi && s.odY === undefined) {
      const t = Math.min(...[0, 0.5, 1].map((k) => terenY(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k)))
      y0 = Math.min(y0, t - 0.1)
    }
    out.push({ s, P: p, a, u, n, L, wMin, wMax, venku, zacatek: [0, 0], konec: [L, 0], y0, y1 })
  }
  // pokosy: v bodě se potkávají právě dvě stěny stejného podlaží
  const klic = (v: THREE.Vector2, pid: string) => `${pid}:${Math.round(v.x / EPS)}:${Math.round(v.y / EPS)}`
  const uzly = new Map<string, { g: StenaG; konec: boolean }[]>()
  for (const g of out)
    for (const konec of [false, true]) {
      const v = konec ? g.a.clone().addScaledVector(g.u, g.L) : g.a
      const k = klic(v, g.s.podlazi)
      if (!uzly.has(k)) uzly.set(k, [])
      uzly.get(k)!.push({ g, konec })
    }
  for (const u of uzly.values()) {
    if (u.length !== 2) continue
    const [A, B] = u
    pokos(A.g, A.konec, B.g, B.konec)
    pokos(B.g, B.konec, A.g, A.konec)
  }
  return out
}

/** Nastaví pokos stěny W na jejím konci/začátku podle sousední stěny V (ve stejném bodě). */
function pokos(W: StenaG, wKonec: boolean, V: StenaG, vKonec: boolean) {
  // směr W „do uzlu“ a V „z uzlu“; když V do uzlu přichází, její levá strana je pravou stranou pokračování
  const uW = wKonec ? W.u : W.u.clone().negate()
  const nW = new THREE.Vector2(uW.y, -uW.x)
  const P = wKonec ? W.a.clone().addScaledVector(W.u, W.L) : W.a.clone()
  const uV = vKonec ? V.u.clone().negate() : V.u
  const nV = new THREE.Vector2(uV.y, -uV.x)
  if (Math.abs(uW.x * uV.y - uW.y * uV.x) < 0.02) return // rovnoběžné – bez pokosu
  // líce W v jeho vlastní soustavě: w ∈ {wMin, wMax}; při obráceném směru se strany prohodí
  const lW = (w: number) => (wKonec ? w : -w)
  const lV = (w: number) => (vKonec ? -w : w)
  const vLice = [V.wMin, V.wMax].map(lV)
  const wLice = [W.wMin, W.wMax].map(lW)
  const presah = 2 * Math.max(W.s.tl, V.s.tl)
  const res: number[] = []
  for (const lw of wLice) {
    // levý líc W (větší offset ve směru nW) navazuje na levý líc V, pravý na pravý
    const lv = lw === Math.max(...wLice) ? Math.max(...vLice) : Math.min(...vLice)
    // průsečík přímek P + lw·nW + t·uW a P + lv·nV + r·uV
    const p0 = P.clone().addScaledVector(nW, lw)
    const q0 = P.clone().addScaledVector(nV, lv)
    const det = uW.x * -uV.y - uW.y * -uV.x
    const d = q0.clone().sub(p0)
    const t = (d.x * -uV.y - d.y * -uV.x) / det
    if (Math.abs(t) > presah) return
    res.push(t)
  }
  // t = posun konce podél směru do uzlu; převést na s ve vlastní soustavě W
  if (wKonec) W.konec = lin(W.wMin, W.L + res[0], W.wMax, W.L + res[1])
  else W.zacatek = lin(W.wMin, -res[0], W.wMax, -res[1])
}
const lin = (w0: number, s0: number, w1: number, s1: number): [number, number] => {
  const k1 = (s1 - s0) / (w1 - w0 || 1)
  return [s0 - k1 * w0, k1]
}

/** Půdorys kusu stěny pro s ∈ [s1, s2], w ∈ [w1, w2] s pokosy na koncích (ve světových souřadnicích). */
function pudorysKusu(g: StenaG, s1: number, s2: number, w1: number, w2: number): Bod[] {
  const sz = (w: number) => g.zacatek[0] + g.zacatek[1] * w
  const sk = (w: number) => g.konec[0] + g.konec[1] * w
  let q: Bod[] = [[sz(w1), w1], [sk(w1), w1], [sk(w2), w2], [sz(w2), w2]]
  q = orizni(q, ([s]) => s - s1)
  q = orizni(q, ([s]) => s2 - s)
  return q.map(([s, w]) => naSvet(g, s, w))
}

export interface OtvorG extends Otvor {
  a: number
  b: number
  ys: number // spodek (absolutně)
  yh: number // vršek
}

/** Postaví stěnu do skupiny. top = oříznutí shora (řez půdorysem). */
export function postavStenu(g: StenaG, top: number, cil: THREE.Group, popis: string) {
  const vrch = Math.min(g.y1, top)
  if (vrch <= g.y0 + 1e-3) return
  const otvory: OtvorG[] = (g.s.otvory ?? [])
    .map((o) => {
      const ys = g.P.uroven + (o.parapet ?? 0)
      return { ...o, a: o.od, b: o.od + o.sirka, ys, yh: ys + o.vyska }
    })
    .filter((o) => o.b > 0 && o.a < g.L && o.yh > g.y0 && o.ys < vrch)
    .sort((p, q) => p.a - q.a)

  // vrstvy: jádro a fasáda na vnější straně
  const f = g.s.fasada
  const vrstvy: { w1: number; w2: number; m: THREE.Material; y0: number }[] = []
  if (f && g.venku !== 0) {
    const [w1, w2] = g.venku > 0 ? [g.wMax - f.tl, g.wMax] : [g.wMin, g.wMin + f.tl]
    vrstvy.push({ w1: g.venku > 0 ? g.wMin : w2, w2: g.venku > 0 ? w1 : g.wMax, m: mat(g.s.material), y0: g.y0 })
    vrstvy.push({ w1, w2, m: mat(f.material), y0: f.odY !== undefined ? g.P.uroven + f.odY : g.y0 })
  } else vrstvy.push({ w1: g.wMin, w2: g.wMax, m: mat(g.s.material), y0: g.y0 })

  const kus = (s1: number, s2: number, ya: number, yb: number) => {
    for (const v of vrstvy) {
      const y0 = Math.max(ya, v.y0)
      if (yb - y0 < 1e-3) continue
      const m = hranol(pudorysKusu(g, s1, s2, v.w1, v.w2), y0, yb, v.m)
      if (m) {
        m.userData.info = popis
        cil.add(m)
      }
    }
  }
  // stěnu rozdělíme podél osy na intervaly mezi hranami otvorů; v každém odečteme svislé rozsahy otvorů
  const DALEKO = 1e3
  const hranyS = [...new Set([-DALEKO, DALEKO, ...otvory.flatMap((o) => [o.a, o.b])])].sort((p, q) => p - q)
  for (let i = 0; i < hranyS.length - 1; i++) {
    const p = hranyS[i], q = hranyS[i + 1]
    if (q - p < 1e-4) continue
    const m = (Math.max(p, -1) + Math.min(q, g.L + 1)) / 2
    const kryti = otvory.filter((o) => o.a <= m && o.b >= m).sort((x, y) => x.ys - y.ys)
    let y = g.y0
    for (const o of kryti) {
      if (o.ys > y) kus(p, q, y, Math.min(o.ys, vrch))
      y = Math.max(y, o.yh)
    }
    if (y < vrch) kus(p, q, y, vrch)
  }
  for (const o of otvory) vyplnOtvoru(g, o, vrch, cil)
}

// ─────────────────────────── výplně otvorů ───────────────────────────
/** Skupina v lokální soustavě stěny: x = s (podél), z = −w (lokální z míří doprava od směru stěny), y = výška. */
function lokalni(g: StenaG) {
  const s = new THREE.Group()
  s.position.set(g.a.x, 0, g.a.y)
  s.rotation.y = Math.atan2(-g.u.y, g.u.x)
  return s
}
function kv(cil: THREE.Object3D, s1: number, s2: number, y1: number, y2: number, w1: number, w2: number, m: THREE.Material, info?: string) {
  const ds = Math.abs(s2 - s1), dy = Math.abs(y2 - y1), dw = Math.abs(w2 - w1)
  if (ds < 1e-4 || dy < 1e-4 || dw < 1e-4) return null
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(ds, dy, dw), m)
  mesh.position.set((s1 + s2) / 2, (y1 + y2) / 2, -(w1 + w2) / 2)
  mesh.castShadow = !(m as THREE.MeshStandardMaterial).transparent
  mesh.receiveShadow = true
  if (info) mesh.userData.info = info
  cil.add(mesh)
  return mesh
}

export const UHEL_DVERI = Math.PI / 2 - 0.12
/** Natočí / odsune křídlo podle míry otevření e (0 zavřeno … 1 otevřeno). */
export function pozujKridlo(p: THREE.Object3D, e: number) {
  const u = p.userData
  if (u.posuv) p.position.set(u.zakladX + u.posuv * e, p.position.y, p.position.z)
  else p.rotation.y = u.smer * e * UHEL_DVERI
}
let pocitadloDveri = 0

const mm = (m: number) => Math.round(m * 1000)
export function popisOtvoru(o: Otvor) {
  const druh = { okno: 'Okno', dvere: 'Dveře', vstupni: 'Vstupní dveře', balkonove: 'Balkonové dveře', posuvne: 'Posuvná stěna', pruchod: 'Průchod', garazova: 'Garážová vrata' }[o.druh]
  return `${druh} ${mm(o.sirka)} × ${mm(o.vyska)}${o.parapet ? `, parapet ${mm(o.parapet)}` : ''}${o.popis ? ` – ${o.popis}` : ''}`
}

function vyplnOtvoru(g: StenaG, o: OtvorG, top: number, cil: THREE.Group) {
  if (o.druh === 'pruchod') return
  const vrch = Math.min(o.yh, top)
  if (vrch <= o.ys + 0.05) return
  const L = lokalni(g)
  cil.add(L)
  const info = popisOtvoru(o)
  const a = Math.max(o.a, 0), b = Math.min(o.b, g.L)
  const R = mat('ram'), SKLO = mat('sklo')
  // rovina rámu: 10 cm od vnějšího líce jádra (bez fasády), u vnitřních stěn v ose
  const fTl = g.s.fasada && g.venku !== 0 ? g.s.fasada.tl : 0
  const vnejsiJadro = g.venku > 0 ? g.wMax - fTl : g.wMin + fTl
  const wR = g.venku === 0 ? (g.wMin + g.wMax) / 2 : vnejsiJadro - g.venku * 0.1
  const vnejsiLic = g.venku > 0 ? g.wMax : g.wMin
  const vnitrniLic = g.venku > 0 ? g.wMin : g.wMax
  const zavreno = o.yh <= top + 1e-3 // horní rám je vidět (není uříznutý řezem)
  const r = (s1: number, s2: number, y1: number, y2: number, tl: number, m: THREE.Material, c = wR) => kv(L, s1, s2, y1, y2, c - tl / 2, c + tl / 2, m, info)

  if (o.druh === 'dvere') {
    // obložková zárubeň přes celou tloušťku stěny (přesah 15 mm) + křídlo
    const w1 = g.wMin - 0.015, w2 = g.wMax + 0.015
    const Z = mat('parapet')
    kv(L, a, a + 0.05, o.ys, Math.min(o.yh + 0.05, top), w1, w2, Z, info)
    kv(L, b - 0.05, b, o.ys, Math.min(o.yh + 0.05, top), w1, w2, Z, info)
    if (zavreno) kv(L, a, b, o.yh, Math.min(o.yh + 0.05, top), w1, w2, Z, info)
    const smer = (o.otevira ?? 'vlevo') === 'vlevo' ? 1 : -1
    kridlo(L, o, a + 0.05, b - 0.05, o.ys + 0.01, vrch - 0.005, (g.wMin + g.wMax) / 2, 0.04, mat('dvere'), smer, info, 'plne')
    return
  }
  if (o.druh === 'garazova') {
    const ram = 0.06
    r(a, a + ram, o.ys, vrch, 0.1, R)
    r(b - ram, b, o.ys, vrch, 0.1, R)
    if (zavreno) r(a, b, vrch - ram, vrch, 0.1, R)
    for (let y = o.ys; y < vrch - ram - 0.01; y += 0.5) r(a + ram, b - ram, y + 0.005, Math.min(y + 0.495, vrch - ram), 0.045, mat('garaz'))
    return
  }
  // dovnitř = opačně než venku; u vnitřních stěn vlevo
  const dovnitr = (g.venku === 0 ? 1 : -g.venku) as 1 | -1
  if (o.druh === 'vstupni' || o.druh === 'balkonove') {
    const RAM = o.druh === 'vstupni' ? 0.1 : 0.08
    r(a, a + RAM, o.ys, vrch, 0.1, R)
    r(b - RAM, b, o.ys, vrch, 0.1, R)
    if (zavreno) r(a, b, vrch - RAM, vrch, 0.1, R)
    const smer = o.otevira ? (o.otevira === 'vlevo' ? 1 : -1) : dovnitr
    kridlo(L, o, a + RAM, b - RAM, o.ys + 0.01, vrch - (zavreno ? RAM : 0), wR, 0.06, o.druh === 'vstupni' ? mat('vstupniDvere') : R, smer, info, o.druh === 'vstupni' ? 'plne' : 'ramSklo')
    return
  }
  if (o.druh === 'posuvne') {
    hsPortal(L, o, a, b, vrch, zavreno, wR, dovnitr, info)
    return
  }
  // okno: rám, sloupky, příčka, sklo, parapety
  const RAM = 0.08, SLOUPEK = 0.1, HL = 0.085
  r(a, a + RAM, o.ys, vrch, HL, R)
  r(b - RAM, b, o.ys, vrch, HL, R)
  r(a, b, o.ys, o.ys + RAM, HL, R)
  if (zavreno) r(a, b, vrch - RAM, vrch, HL, R)
  const sirka = b - a
  const pomery = o.kridla ?? Array(sirka > 2.4 ? 3 : sirka > 1.0 ? 2 : 1).fill(1)
  const soucet = pomery.reduce((x, y) => x + y, 0)
  let x = a
  pomery.forEach((p, i) => {
    const x2 = x + (sirka * p) / soucet
    if (i < pomery.length - 1) r(x2 - SLOUPEK / 2, x2 + SLOUPEK / 2, o.ys, vrch, HL, R)
    x = x2
  })
  if (o.pricka && o.ys + o.pricka < vrch) r(a, b, o.ys + o.pricka - 0.05, o.ys + o.pricka + 0.05, HL, R)
  r(a, b, o.ys, vrch, 0.02, SKLO)
  if (g.venku !== 0) {
    // venkovní plechový parapet přes fasádu, vnitřní deska
    const ven = vnejsiLic + g.venku * 0.04
    kv(L, a - 0.03, b + 0.03, o.ys - 0.04, o.ys - 0.01, Math.min(ven, wR), Math.max(ven, wR), mat('ocel'), info)
    const dov = vnitrniLic - g.venku * 0.03
    kv(L, a - 0.04, b + 0.04, o.ys - 0.03, o.ys, Math.min(dov, wR), Math.max(dov, wR), mat('parapet'), info)
  }
}

/** Otevíravé křídlo: pant u konce a (nebo b), křídlo podél stěny; smer +1 = otevírá se doleva (+w). */
function kridlo(L: THREE.Group, o: OtvorG, a: number, b: number, ya: number, yb: number, w: number, tl: number, m: THREE.Material, smer: 1 | -1, info: string, druh: 'plne' | 'ramSklo') {
  const sirka = b - a
  if (sirka < 0.2 || yb - ya < 0.3) return
  const pantB = o.pant === 'do'
  const pant = new THREE.Group()
  pant.position.set(pantB ? b : a, 0, -w)
  // otočení o +φ kolem y posune lokální +x do −z, tj. do +w (doleva)
  pant.userData = { dvereId: `d${++pocitadloDveri}`, smer: smer * (pantB ? -1 : 1), k: 0 }
  const x1 = pantB ? -sirka : 0, x2 = pantB ? 0 : sirka
  const dil = (s1: number, s2: number, y1: number, y2: number, t: number, mm: THREE.Material) => {
    const d = kv(pant, s1, s2, y1, y2, -t / 2, t / 2, mm, info)
    if (d) d.userData.dvereId = pant.userData.dvereId
  }
  if (druh === 'ramSklo') {
    const P = 0.09
    dil(x1 + 0.005, x1 + 0.005 + P, ya, yb, tl, m)
    dil(x2 - 0.005 - P, x2 - 0.005, ya, yb, tl, m)
    dil(x1 + 0.005 + P, x2 - 0.005 - P, ya, ya + 0.12, tl, m)
    dil(x1 + 0.005 + P, x2 - 0.005 - P, yb - P, yb, tl, m)
    dil(x1 + 0.005 + P, x2 - 0.005 - P, ya + 0.12, yb - P, 0.02, mat('sklo'))
  } else dil(x1 + 0.005, x2 - 0.005, ya, yb, tl, m)
  // klika z obou stran u volné hrany
  const k = pantB ? x1 + 0.05 : x2 - 0.15
  if (yb - ya > 1.2) dil(k, k + 0.1, ya + 1.02, ya + 1.05, 0.14, mat('nerez'))
  L.add(pant)
}

/** Zdvižně-posuvná stěna: pevné křídlo venku, posuvné uvnitř – odjede přes pevné. */
function hsPortal(L: THREE.Group, o: OtvorG, a: number, b: number, vrch: number, zavreno: boolean, w: number, dovnitr: 1 | -1, info: string) {
  const R = mat('ram'), RAM = 0.08
  const r = (s1: number, s2: number, y1: number, y2: number, tl: number, m: THREE.Material, c: number, cil: THREE.Object3D = L) => kv(cil, s1, s2, y1, y2, c - tl / 2, c + tl / 2, m, info)
  r(a, a + RAM, o.ys, vrch, 0.16, R, w)
  r(b - RAM, b, o.ys, vrch, 0.16, R, w)
  if (zavreno) r(a, b, vrch - RAM, vrch, 0.16, R, w)
  r(a, b, o.ys, o.ys + 0.02, 0.16, R, w)
  const a1 = a + RAM, b1 = b - RAM, mid = (a1 + b1) / 2
  const ya = o.ys + 0.02, yb = vrch - (zavreno ? RAM : 0)
  const P = 0.09
  const kridloHS = (pa: number, pb: number, c: number, cil: THREE.Object3D) => {
    r(pa, pa + P, ya, yb, 0.07, R, c, cil)
    r(pb - P, pb, ya, yb, 0.07, R, c, cil)
    r(pa, pb, ya, ya + 0.11, 0.07, R, c, cil)
    r(pa, pb, yb - P, yb, 0.07, R, c, cil)
    r(pa + P, pb - P, ya + 0.11, yb - P, 0.02, mat('sklo'), c, cil)
  }
  kridloHS(mid - 0.04, b1, w - dovnitr * 0.04, L)
  const posuvne = new THREE.Group()
  posuvne.userData = { dvereId: `d${++pocitadloDveri}`, posuv: mid - a1 - 0.06, zakladX: 0, k: 0 }
  kridloHS(a1, mid + 0.04, w + dovnitr * 0.04, posuvne)
  r(a1 + 0.03, a1 + 0.055, ya + 0.85, ya + 1.35, 0.025, mat('nerez'), w + dovnitr * 0.1, posuvne)
  posuvne.traverse((x) => (x.userData.dvereId = posuvne.userData.dvereId))
  L.add(posuvne)
}

/** Všechny otvory stěny s polohou ve světě (pro kontrolu a popisky). */
export function stredOtvoru(g: StenaG, o: Otvor): Bod {
  return naSvet(g, o.od + o.sirka / 2, (g.wMin + g.wMax) / 2)
}
