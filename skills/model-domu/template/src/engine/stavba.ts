// Sestavení celého modelu z dat domu. Výsledek je rozdělený do skupin podle podlaží ('1NP'…), 'strecha' a 'venku',
// aby šlo zobrazit jen některá patra. Řez (rez) seřízne stěny zobrazeného podlaží ve výšce 1,2 m nad podlahou.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Bod, Dum, Podlazi, Strecha, StrechaSikma, Smer } from './typy'
import { mat, nastavBarvy, uvSvet } from './materialy'
import { deskaVRovine, hranol, kvadr, naBody, nastavStin, plocha, plochaSeZnamenkem, teziste, tyc, uvnitr, odecti } from './geometrie'
import { postavStenu, pripravSteny } from './steny'
import { terenSOkolim } from './teren'
import type { Okoli } from './okoli'
import { zivaStena } from '../nabytek/stromy'

export const VYSKA_REZU = 1.2

export interface Volby {
  /** 'cely' nebo id podlaží, které se má ukázat (vyšší patra a střecha se skryjí). */
  rezim: string
  /** seříznout stěny zobrazeného podlaží (pohled do půdorysu) */
  rez: boolean
  teren: boolean
  /** skutečné okolí z dat ČÚZK (když ho projekt má) */
  okoli: boolean
}

export interface Popisek {
  text: string
  podtext?: string
  pozice: THREE.Vector3
  skupina: string
}

export interface Model {
  skupiny: Map<string, THREE.Group>
  popisky: Popisek[]
  terenY: (x: number, z: number) => number
  /** obálka domu v půdorysu (pro kameru) */
  obalka: THREE.Box3
}

/** Střed podlaží v půdorysu (pro určení vnější strany stěn). */
function stredyPodlazi(d: Dum): Map<string, Bod> {
  const m = new Map<string, Bod>()
  for (const p of d.podlazi) {
    if (p.obrys && p.obrys.length >= 3) m.set(p.id, teziste(p.obrys))
    else {
      const st = d.steny.filter((s) => s.podlazi === p.id)
      if (st.length) m.set(p.id, [st.reduce((s, x) => s + x.od[0] + x.do[0], 0) / (2 * st.length), st.reduce((s, x) => s + x.od[1] + x.do[1], 0) / (2 * st.length)])
    }
  }
  return m
}

export function postavModel(d: Dum, v: Volby, okoli: Okoli | null = null): Model {
  nastavBarvy(d.barvy)
  const skupiny = new Map<string, THREE.Group>()
  const sk = (id: string) => {
    let g = skupiny.get(id)
    if (!g) {
      g = new THREE.Group()
      g.name = id
      skupiny.set(id, g)
    }
    return g
  }
  const popisky: Popisek[] = []
  const terenY = terenSOkolim(d, okoli?.vyska ?? null)
  const P = new Map(d.podlazi.map((p) => [p.id, p]))
  const zobrazene = v.rezim === 'cely' ? null : P.get(v.rezim) ?? null
  /** horní hranice kreslení pro podlaží (řez) */
  const topPro = (p: Podlazi) => (v.rez && zobrazene && p.id === zobrazene.id ? p.uroven + VYSKA_REZU : Infinity)
  const serazena = [...d.podlazi].sort((a, b) => a.uroven - b.uroven)

  // ── stěny ──
  for (const g of pripravSteny(d.steny, d.podlazi, terenY, stredyPodlazi(d))) {
    const mm = Math.round(g.s.tl * 1000)
    const popis = `${g.s.popis ?? 'Stěna'}${g.s.id ? ` ${g.s.id}` : ''} – tl. ${mm} mm, délka ${g.L.toFixed(2).replace('.', ',')} m (${g.P.nazev})`
    postavStenu(g, topPro(g.P), sk(g.P.id), popis)
  }

  // ── podlahové desky a stropy ──
  serazena.forEach((p, i) => {
    if (!p.obrys || p.obrys.length < 3) return
    const pod = serazena[i - 1]
    const tl = pod ? pod.strop ?? 0.3 : 0.3
    const m = hranol(p.obrys, p.uroven - tl, p.uroven - 0.02, mat(pod ? 'malba' : 'beton'), p.otvoryVPodlaze ?? [])
    if (m) sk(p.id).add(info(m, `Strop / podlaha ${p.nazev}`))
    // strop nad nejvyšším podlažím patří ke střeše
    const nad = serazena[i + 1]
    if (!nad && !p.bezStropu) {
      const y = p.uroven + p.vyska
      const s = hranol(p.obrys, y - (p.strop ?? 0.3), y, mat('malba'))
      if (s) sk('strecha').add(info(s, `Strop nad ${p.nazev}`))
    }
  })

  // ── místnosti: nášlapná vrstva + popisek ──
  for (const r of d.mistnosti ?? []) {
    const p = P.get(r.podlazi)
    if (!p) continue
    const body = naBody(r.obrys)
    const pl = plocha(body)
    for (const dil of odecti(body, p.otvoryVPodlaze)) {
      const m = hranol(dil, p.uroven - 0.02, p.uroven + 0.003, mat(r.podlaha, 'drevo'), [], false)
      if (m) sk(p.id).add(info(m, `${r.cislo ? r.cislo + ' ' : ''}${r.nazev} – ${pl.toFixed(1).replace('.', ',')} m²${r.plocha ? ` (výkres ${String(r.plocha).replace('.', ',')} m²)` : ''}`))
    }
    const [cx, cz] = teziste(body)
    popisky.push({ text: `${r.cislo ? r.cislo + ' ' : ''}${r.nazev}`, podtext: `${pl.toFixed(1).replace('.', ',')} m²`, pozice: new THREE.Vector3(cx, p.uroven + 0.05, cz), skupina: p.id })
  }

  // ── další desky ──
  for (const ds of d.desky ?? []) {
    const tl = ds.tl ?? 0.25
    const m = hranol(naBody(ds.obrys), ds.y - tl, ds.y, mat(ds.material, 'beton'), ds.otvory ?? [])
    if (m) sk(ds.skupina ?? 'venku').add(info(m, ds.popis ?? 'Deska'))
  }

  // ── střechy ──
  if (!zobrazene) for (const s of d.strechy ?? []) postavStrechu(s, sk('strecha'))

  // ── schodiště ──
  for (const s of d.schodiste ?? []) {
    const p = P.get(s.podlazi)
    if (!p) continue
    const g = sk(p.id)
    const max = topPro(p) + 0.35
    const MAT = mat(s.material, 'drevo')
    const PLNE = mat('malba'), HRANA = mat({ barva: '#2b2622' })
    for (const r of s.ramena) {
      const [dx, dz] = smerVektor(r.smer)
      const [px, pz] = [-dz, dx] // kolmo
      const n = r.posledniStupen ? r.stupnu : r.stupnu - 1
      const y0 = p.uroven + (r.y0 ?? 0)
      for (let i = 0; i < n; i++) {
        const yt = y0 + (i + 1) * r.vyskaStupne
        if (yt > max) break
        const s1 = i * r.hloubkaStupne, s2 = (i + 1) * r.hloubkaStupne
        const roh = (s: number, w: number): Bod => [r.od[0] + dx * s + px * w, r.od[1] + dz * s + pz * w]
        const [ax, az] = roh(s1, -r.sirka / 2), [bx, bz] = roh(s2, r.sirka / 2)
        const t = kvadr(Math.min(ax, bx), yt - 0.04, Math.min(az, bz), Math.max(ax, bx), yt, Math.max(az, bz), MAT)
        if (t) g.add(info(t, `Schodiště ${r.stupnu} × ${Math.round(r.vyskaStupne * 1000)}/${Math.round(r.hloubkaStupne * 1000)} mm`))
        // tmavá hrana stupně: v půdorysu i zblízka je poznat, kde schod začíná
        const [hx, hz] = roh(s1 + 0.03, r.sirka / 2)
        const hrana = kvadr(Math.min(ax, hx), yt - 0.041, Math.min(az, hz), Math.max(ax, hx), yt + 0.002, Math.max(az, hz), HRANA, false)
        if (hrana) g.add(hrana)
        if ((s.konstrukce ?? 'deska') === 'deska') {
          const yb = Math.max(y0, yt - r.vyskaStupne - 0.17)
          const b = kvadr(Math.min(ax, bx), yb, Math.min(az, bz), Math.max(ax, bx), yt - 0.04, Math.max(az, bz), PLNE)
          if (b) g.add(b)
        }
      }
      if (s.konstrukce === 'stupne') {
        const L = n * r.hloubkaStupne
        for (const w of [-r.sirka / 2 + 0.02, r.sirka / 2 - 0.02]) {
          const a = new THREE.Vector3(r.od[0] + px * w, y0 - 0.1, r.od[1] + pz * w)
          const b = new THREE.Vector3(r.od[0] + dx * L + px * w, y0 + n * r.vyskaStupne - 0.1, r.od[1] + dz * L + pz * w)
          g.add(tyc(a, b, 0.03, 0.2, mat('ocel')))
        }
      }
    }
    for (const pd of s.podesty ?? []) {
      const [x1, z1, x2, z2] = pd.obrys
      const y = p.uroven + pd.y
      if (y > max) continue
      const m = kvadr(Math.min(x1, x2), y - 0.2, Math.min(z1, z2), Math.max(x1, x2), y, Math.max(z1, z2), MAT)
      if (m) g.add(info(m, 'Podesta'))
    }
  }

  // ── zábradlí ──
  for (const z of d.zabradli ?? []) {
    const p = P.get(z.podlazi)
    if (!p) continue
    const g = sk(p.id)
    const vys = z.vyska ?? 1.0
    const body = z.body.map((b) => new THREE.Vector3(b[0], p.uroven + (b[2] ?? 0), b[1]))
    for (let i = 0; i < body.length - 1; i++) {
      const a = body[i], b = body[i + 1]
      const druh = z.druh ?? 'tyce'
      if (druh === 'tyce') {
        const L = Math.hypot(b.x - a.x, b.z - a.z)
        const n = Math.max(1, Math.round(L / 0.12))
        const geos: THREE.BufferGeometry[] = []
        for (let k = 0; k <= n; k++) {
          const t = k / n
          const x = a.x + (b.x - a.x) * t, z0 = a.z + (b.z - a.z) * t, y = a.y + (b.y - a.y) * t
          geos.push(new THREE.BoxGeometry(0.02, vys, 0.02).translate(x, y + vys / 2, z0))
        }
        const m = new THREE.Mesh(mergeGeometries(geos), mat('ocel'))
        g.add(nastavStin(info(m, 'Zábradlí')))
      } else {
        const pl = deskaVRovine([a, b, b.clone().setY(b.y + vys), a.clone().setY(a.y + vys)], 0.015, mat(druh === 'sklo' ? 'skloZabradli' : 'ocel'))
        if (pl) g.add(info(pl, 'Zábradlí'))
      }
      g.add(tyc(a.clone().setY(a.y + vys), b.clone().setY(b.y + vys), 0.05, 0.05, mat(druh === 'sklo' ? 'nerez' : 'ocel')))
    }
  }

  // ── terén, pozemek, plochy, ploty, kvádry ──
  if (v.teren) postavTeren(d, terenY, sk('venku'), okoli)
  for (const pl of d.plochy ?? []) {
    const body = naBody(pl.obrys)
    const material = mat(pl.material)
    if (pl.y !== undefined) {
      const m = hranol(body, pl.y - (pl.tl ?? 0.15), pl.y, material)
      if (m) sk('venku').add(info(m, pl.popis ?? 'Plocha'))
    } else {
      // plocha přimknutá k terénu
      const tvar = new THREE.Shape(body.map(([x, z]) => new THREE.Vector2(x, -z)))
      const geo = new THREE.ShapeGeometry(tvar)
      geo.rotateX(-Math.PI / 2) // (x, −z) → (x, 0, z), normála nahoru
      const pos = geo.attributes.position
      for (let i = 0; i < pos.count; i++) pos.setY(i, terenY(pos.getX(i), pos.getZ(i)) + 0.04)
      geo.computeVertexNormals()
      uvSvet(geo)
      const m = new THREE.Mesh(geo, material)
      m.receiveShadow = true
      sk('venku').add(info(m, pl.popis ?? 'Plocha'))
    }
  }
  if (v.teren) for (const u of d.ulice ?? []) postavUlici(u, terenY, sk('venku'))
  for (const pl of d.ploty ?? []) postavPlot(pl, terenY, sk('venku'))
  for (const k of d.kvadry ?? []) {
    const m = kvadr(Math.min(k.od[0], k.do[0]), Math.min(k.od[1], k.do[1]), Math.min(k.od[2], k.do[2]), Math.max(k.od[0], k.do[0]), Math.max(k.od[1], k.do[1]), Math.max(k.od[2], k.do[2]), mat(k.material))
    if (m) sk(k.skupina ?? 'venku').add(info(m, k.popis ?? 'Prvek'))
  }

  // viditelnost skupin podle režimu
  for (const [id, g] of skupiny) {
    const p = P.get(id)
    g.visible = !zobrazene || id === 'venku' || (p ? p.uroven <= zobrazene.uroven + 1e-6 : false)
  }

  const obalka = new THREE.Box3()
  for (const s of d.steny) for (const [x, z] of [s.od, s.do]) obalka.expandByPoint(new THREE.Vector3(x, P.get(s.podlazi)?.uroven ?? 0, z))
  if (obalka.isEmpty()) obalka.set(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 3, 5))
  const hore = Math.max(...d.podlazi.map((p) => p.uroven + p.vyska))
  obalka.max.y = Math.max(obalka.max.y, hore)
  return { skupiny, popisky, terenY, obalka }
}

const info = <T extends THREE.Object3D>(o: T, text: string) => {
  o.userData.info = text
  return o
}
const smerVektor = (s: Smer): [number, number] => ({ 'x+': [1, 0], 'x-': [-1, 0], 'z+': [0, 1], 'z-': [0, -1] })[s] as [number, number]

// ─────────────────────────── střechy ───────────────────────────
function postavStrechu(s: Strecha, g: THREE.Group) {
  const tl = s.tl ?? 0.3
  if (s.typ === 'plocha') {
    const body = naBody(s.obrys)
    const m = hranol(body, s.y - tl, s.y, mat(s.material, 'strechaPlocha'))
    if (m) g.add(info(m, s.popis ?? 'Plochá střecha'))
    const at = s.atika ?? 0.3
    if (at > 0) {
      const atl = s.atikaTl ?? 0.3
      const cw = plochaSeZnamenkem(body) > 0 // po směru hodin → vnitřek vpravo
      for (let i = 0; i < body.length; i++) {
        const [x1, z1] = body[i], [x2, z2] = body[(i + 1) % body.length]
        const L = Math.hypot(x2 - x1, z2 - z1)
        if (L < 1e-3) continue
        // normála dovnitř
        let nx = (z2 - z1) / L, nz = -(x2 - x1) / L
        if (cw) [nx, nz] = [-nx, -nz]
        const quad: Bod[] = [[x1, z1], [x2, z2], [x2 + nx * atl, z2 + nz * atl], [x1 + nx * atl, z1 + nz * atl]]
        const a = hranol(quad, s.y - tl, s.y + at, mat(s.atikaMaterial, 'omitka'))
        if (a) g.add(info(a, 'Atika'))
        const k = hranol([[x1 - nx * 0.04, z1 - nz * 0.04], [x2 - nx * 0.04, z2 - nz * 0.04], [x2 + nx * (atl + 0.02), z2 + nz * (atl + 0.02)], [x1 + nx * (atl + 0.02), z1 + nz * (atl + 0.02)]], s.y + at, s.y + at + 0.03, mat('ocel'))
        if (k) g.add(k)
      }
    }
    return
  }
  sikmaStrecha(s, g, tl)
}

function sikmaStrecha(s: StrechaSikma, g: THREE.Group, tl: number) {
  const [X1, Z1, X2, Z2] = [Math.min(s.obdelnik[0], s.obdelnik[2]), Math.min(s.obdelnik[1], s.obdelnik[3]), Math.max(s.obdelnik[0], s.obdelnik[2]), Math.max(s.obdelnik[1], s.obdelnik[3])]
  const tan = Math.tan((s.sklon * Math.PI) / 180)
  const cos = Math.cos((s.sklon * Math.PI) / 180)
  const p = s.presah ?? 0.5
  const ps = s.presahStit ?? 0.3
  const M = mat(s.material, 'taska')
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const popis = s.popis ?? `${{ sedlova: 'Sedlová', valbova: 'Valbová', pultova: 'Pultová' }[s.typ]} střecha, sklon ${s.sklon}°`
  // vše počítáme pro hřeben (nebo spád) podél osy x; pro osu z prohodíme souřadnice x ↔ z
  const podelX = s.typ === 'pultova' ? s.spad === 'z+' || s.spad === 'z-' || !s.spad : (s.hreben ?? (X2 - X1 >= Z2 - Z1 ? 'x' : 'z')) === 'x'
  const [a1, a2, b1, b2] = podelX ? [X1, X2, Z1, Z2] : [Z1, Z2, X1, X2] // a = podél hřebene, b = napříč
  const P3 = (a: number, y: number, b: number) => (podelX ? V(a, y, b) : V(b, y, a))
  const deska = (body: THREE.Vector3[], otoc = false) => {
    const m = deskaVRovine(body, tl, M, undefined, podelX ? otoc : !otoc)
    if (m) g.add(info(m, popis))
  }
  const W = b2 - b1
  const ye = s.okap - p * tan // výška hrany přesahu
  const dol = tl / cos // svislá tloušťka střechy
  const stity = s.stity === false ? null : { m: mat(s.stity?.material, 'omitka'), tl: s.stity?.tl ?? 0.3 }
  const zaklad = s.okap - dol - 0.5 // štíty a nadezdívky začínají pod střechou a překrývají horní část stěn
  /** svislá deska ve stěně: body ve 3D leží ve vnějším líci (o vlas před stěnou patra pod ní), tloušťka jde dovnitř */
  const stit = (body: THREE.Vector3[], smerVen: THREE.Vector3) => {
    if (!stity) return
    const m = deskaVRovine(body.map((p) => p.clone().addScaledVector(smerVen, 0.004)), stity.tl, stity.m, smerVen)
    if (m) g.add(info(m, 'Štít / nadezdívka'))
  }
  const ven = (da: number, db: number) => (podelX ? V(da, 0, db) : V(db, 0, da))

  if (s.typ === 'sedlova' || s.typ === 'valbova') {
    const bm = (b1 + b2) / 2
    const yr = s.okap + (W / 2) * tan
    if (s.typ === 'sedlova') {
      deska([P3(a1 - ps, ye, b1 - p), P3(a2 + ps, ye, b1 - p), P3(a2 + ps, yr, bm), P3(a1 - ps, yr, bm)])
      deska([P3(a1 - ps, ye, b2 + p), P3(a2 + ps, ye, b2 + p), P3(a2 + ps, yr, bm), P3(a1 - ps, yr, bm)])
      // štíty na koncích hřebene (pětiúhelník pod spodní plochou střechy)
      for (const [a, sm] of [[a1, -1], [a2, 1]] as [number, number][])
        stit([P3(a, zaklad, b1), P3(a, zaklad, b2), P3(a, s.okap - dol, b2), P3(a, yr - dol, bm), P3(a, s.okap - dol, b1)], ven(sm, 0))
    } else {
      const pul = W / 2
      let r1 = a1 + pul, r2 = a2 - pul
      if (r2 < r1) r1 = r2 = (a1 + a2) / 2 // stanová
      deska([P3(a1 - p, ye, b1 - p), P3(a2 + p, ye, b1 - p), P3(r2, yr, bm), P3(r1, yr, bm)])
      deska([P3(a1 - p, ye, b2 + p), P3(a2 + p, ye, b2 + p), P3(r2, yr, bm), P3(r1, yr, bm)])
      deska([P3(a1 - p, ye, b1 - p), P3(a1 - p, ye, b2 + p), P3(r1, yr, bm)], true)
      deska([P3(a2 + p, ye, b1 - p), P3(a2 + p, ye, b2 + p), P3(r2, yr, bm)], true)
      for (const [a, sm] of [[a1, -1], [a2, 1]] as [number, number][]) stit([P3(a, zaklad, b1), P3(a, zaklad, b2), P3(a, s.okap - dol, b2), P3(a, s.okap - dol, b1)], ven(sm, 0))
    }
    // nadezdívky pod okapy
    for (const [b, sm] of [[b1, -1], [b2, 1]] as [number, number][]) stit([P3(a1, zaklad, b), P3(a2, zaklad, b), P3(a2, s.okap - dol, b), P3(a1, s.okap - dol, b)], ven(0, sm))
    // hřebenáč
    if (s.typ === 'sedlova') g.add(tyc(P3(a1 - ps, yr + 0.05, bm), P3(a2 + ps, yr + 0.05, bm), 0.25, 0.12, M))
    return
  }
  // pultová: spád k vyššímu b (z+ / x+) nebo nižšímu
  const kVyssimu = s.spad === 'z+' || s.spad === 'x+'
  const [bNiz, bVys, sm] = kVyssimu ? [b2, b1, 1] : [b1, b2, -1]
  const yVys = s.okap + W * tan
  deska([P3(a1 - ps, ye, bNiz + sm * p), P3(a2 + ps, ye, bNiz + sm * p), P3(a2 + ps, yVys + p * tan, bVys - sm * p), P3(a1 - ps, yVys + p * tan, bVys - sm * p)])
  for (const [a, sa] of [[a1, -1], [a2, 1]] as [number, number][]) stit([P3(a, zaklad, bNiz), P3(a, zaklad, bVys), P3(a, yVys - dol, bVys), P3(a, s.okap - dol, bNiz)], ven(sa, 0))
  stit([P3(a1, zaklad, bVys), P3(a2, zaklad, bVys), P3(a2, yVys - dol, bVys), P3(a1, yVys - dol, bVys)], ven(0, -sm))
  stit([P3(a1, zaklad, bNiz), P3(a2, zaklad, bNiz), P3(a2, s.okap - dol, bNiz), P3(a1, s.okap - dol, bNiz)], ven(0, sm))
}

// ─────────────────────────── terén a ploty ───────────────────────────
/** Osa sítě terénu: u domu po 0,5 m, dál od něj čím dál řidší. */
function osaSite(od: number, do_: number, a: number, b: number) {
  const o = [od]
  for (let x = od; x < do_ - 1e-6; ) {
    const d = Math.max(0, a - x, x - b)
    x = Math.min(do_, x + Math.min(4, 0.5 + Math.max(0, d - 2) * 0.12))
    o.push(x)
  }
  return o
}
function sitTerenu(xs: number[], zs: number[]) {
  const pos: number[] = [], idx: number[] = [], n = xs.length
  for (const z of zs) for (const x of xs) pos.push(x, 0, z)
  for (let j = 1; j < zs.length; j++) for (let i = 1; i < n; i++) idx.push((j - 1) * n + i - 1, j * n + i - 1, (j - 1) * n + i, (j - 1) * n + i, j * n + i - 1, j * n + i)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  return geo
}

let travnik: THREE.MeshStandardMaterial | null = null
function postavTeren(d: Dum, terenY: (x: number, z: number) => number, g: THREE.Group, okoli: Okoli | null) {
  const okraj = d.teren?.okraj ?? 110
  const b = new THREE.Box3()
  for (const s of d.steny) for (const [x, z] of [s.od, s.do]) b.expandByPoint(new THREE.Vector3(x, 0, z))
  for (const [x, z] of d.teren?.pozemek ?? []) b.expandByPoint(new THREE.Vector3(x, 0, z))
  if (b.isEmpty()) b.set(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 0, 5))
  const [x0, x1, z0, z1] = okoli
    ? [okoli.stred[0] - okoli.pul0, okoli.stred[0] + okoli.pul0, okoli.stred[1] - okoli.pul0, okoli.stred[1] + okoli.pul0]
    : [b.min.x - okraj, b.max.x + okraj, b.min.z - okraj, b.max.z + okraj]
  const geo = sitTerenu(osaSite(x0, x1, b.min.x, b.max.x), osaSite(z0, z1, b.min.z, b.max.z))
  // pod domem terén stáhneme pod nejnižší podlahu, ať neprorůstá do místností
  const nejnizsi = [...d.podlazi].sort((a, c) => a.uroven - c.uroven)[0]
  const pudorysy = d.podlazi.filter((p) => p.obrys && p.obrys.length >= 3).map((p) => ({ o: p.obrys!, y: p.uroven }))
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i)
    let y = terenY(x, z)
    for (const pd of pudorysy) if (uvnitr([x, z], pd.o)) y = Math.min(y, (nejnizsi?.uroven ?? pd.y) - 0.35)
    pos.setY(i, y)
  }
  geo.computeVertexNormals()
  if (okoli) {
    // ortofoto kolem domu
    const uv: number[] = []
    for (let i = 0; i < pos.count; i++) uv.push((pos.getX(i) - x0) / (x1 - x0), 1 - (pos.getZ(i) - z0) / (z1 - z0))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  } else {
    uvSvet(geo)
    // trávník není všude stejně zelený: jemné světlejší a tmavší plochy
    const barvy: number[] = []
    const vlna = (x: number, z: number) => Math.sin(x * 0.31 + 1.7 * Math.sin(z * 0.23)) * Math.sin(z * 0.27 + 1.3 * Math.sin(x * 0.19)) + 0.5 * Math.sin(x * 0.9 + z * 0.7) * Math.sin(z * 1.1 - x * 0.4)
    for (let i = 0; i < pos.count; i++) {
      const v = vlna(pos.getX(i), pos.getZ(i))
      barvy.push(1 + v * 0.07, 1 + v * 0.035, 1 + v * 0.05)
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(barvy, 3))
    travnik ??= Object.assign((mat('teren') as THREE.MeshStandardMaterial).clone(), { vertexColors: true })
  }
  const m = new THREE.Mesh(geo, okoli ? new THREE.MeshStandardMaterial({ map: okoli.textura, roughness: 0.95 }) : travnik!)
  m.receiveShadow = true
  m.userData.teren = true
  g.add(info(m, 'Terén'))
  // hranice pozemku
  const poz = d.teren?.pozemek
  if (poz && poz.length > 1) {
    const body: THREE.Vector3[] = []
    for (let i = 0; i <= poz.length; i++) {
      const [ax, az] = poz[i % poz.length], [bx, bz] = poz[(i + 1) % poz.length]
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 1))
      if (i < poz.length) for (let k = 0; k < n; k++) {
        const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n
        body.push(new THREE.Vector3(x, terenY(x, z) + 0.03, z))
      }
    }
    body.push(body[0].clone())
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(body), new THREE.LineBasicMaterial({ color: '#c0392b' })))
  }
}

let pletivo: THREE.MeshStandardMaterial | null = null
/** Drátěné pletivo: řídká mřížka 5 × 10 cm s průhlednými oky. */
function matPletivo() {
  if (pletivo) return pletivo
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')!
  x.fillStyle = '#4a5550'
  for (let i = 0; i < 4; i++) x.fillRect(i * 32, 0, 4, 128)
  for (let i = 0; i < 2; i++) x.fillRect(0, i * 64, 128, 5)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(5, 5)
  t.anisotropy = 8
  t.colorSpace = THREE.SRGBColorSpace
  pletivo = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, side: THREE.DoubleSide, depthWrite: false })
  pletivo.userData.texturovany = true
  return pletivo
}

/** Vozovka a chodníky podél osy ulice, přimknuté k terénu. */
function postavUlici(u: NonNullable<Dum['ulice']>[number], terenY: (x: number, z: number) => number, g: THREE.Group) {
  const pul = (u.sirka ?? 5.5) / 2, ch = u.chodnik ?? 1.5
  const pas = (w1: number, w2: number, nad: number, m: THREE.Material, popis: string) => {
    const pos: number[] = [], idx: number[] = []
    let n = 0
    for (let i = 1; i < u.body.length; i++) {
      const [a, b] = [u.body[i - 1], u.body[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), kroku = Math.max(1, Math.ceil(L / 2)), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L
      for (let k = 0; k <= kroku; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / kroku, z = a[1] + ((b[1] - a[1]) * k) / kroku, y = terenY(x, z) + nad
        pos.push(x + nx * w1, y, z + nz * w1, x + nx * w2, y, z + nz * w2)
        if (k) idx.push(n - 2, n, n - 1, n - 1, n, n + 1)
        n += 2
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    if (geo.attributes.normal.getY(0) < 0) {
      geo.setIndex(idx.reverse())
      geo.computeVertexNormals()
    }
    uvSvet(geo)
    const me = new THREE.Mesh(geo, m)
    me.receiveShadow = true
    g.add(info(me, popis))
  }
  pas(-pul, pul, 0.06, mat('asfalt'), u.popis ?? 'Ulice')
  if (ch) {
    pas(pul, pul + ch, 0.14, mat('dlazbaVenku'), 'Chodník')
    pas(-pul - ch, -pul, 0.14, mat('dlazbaVenku'), 'Chodník')
  }
}

function postavPlot(p: NonNullable<Dum['ploty']>[number], terenY: (x: number, z: number) => number, g: THREE.Group) {
  const vys = p.vyska ?? 1.5
  const druh = p.druh ?? 'pletivo'
  const pod = p.podezdivka ?? 0
  const M = mat(p.material, druh === 'zivy' ? 'trava' : druh === 'pletivo' ? 'ocel' : druh === 'latky' ? 'obklad' : 'omitka')
  const sit = matPletivo()
  for (let i = 0; i < p.body.length - 1; i++) {
    const [ax, az] = p.body[i], [bx, bz] = p.body[i + 1]
    const L = Math.hypot(bx - ax, bz - az)
    const n = Math.max(1, Math.ceil(L / 2.5))
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n
      const A = new THREE.Vector3(ax + (bx - ax) * t0, 0, az + (bz - az) * t0)
      const B = new THREE.Vector3(ax + (bx - ax) * t1, 0, az + (bz - az) * t1)
      const y = Math.min(terenY(A.x, A.z), terenY(B.x, B.z))
      A.y = B.y = y
      const svisle = (y0: number, y1: number, tl: number, m: THREE.Material) => {
        const d = deskaVRovine([A.clone().setY(y0), B.clone().setY(y0), B.clone().setY(y1), A.clone().setY(y1)], tl, m)
        if (d) g.add(info(d, 'Plot'))
      }
      if (pod > 0) svisle(y - 0.3, y + pod, 0.2, mat('beton'))
      if (druh === 'zivy') {
        const z = new THREE.Group()
        zivaStena(z, A.distanceTo(B), 0.6, vys, i * 31 + k, k === 0 || k === n - 1)
        z.position.set((A.x + B.x) / 2, y, (A.z + B.z) / 2)
        z.rotation.y = Math.atan2(-(B.z - A.z), B.x - A.x)
        g.add(info(z, 'Živý plot'))
      }
      else if (druh === 'plny') svisle(y + pod, y + vys, 0.06, M)
      else if (druh === 'pletivo') {
        svisle(y + pod, y + vys, 0.005, sit)
        g.add(tyc(A.clone().setY(y - 0.2), A.clone().setY(y + vys), 0.05, 0.05, M))
      } else {
        // latě: vodorovné lamely s mezerou
        for (let yy = y + pod + 0.05; yy < y + vys - 0.05; yy += 0.14) svisle(yy, yy + 0.1, 0.025, M)
        g.add(tyc(A.clone().setY(y - 0.2), A.clone().setY(y + vys), 0.06, 0.06, mat('ocel')))
      }
    }
  }
}
