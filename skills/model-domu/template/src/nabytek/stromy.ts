// Stromy a keře (skupina „Stromy“): jednoduché procedurální modely v letním olistění.
// Kmen je kužel, koruna několik protáhlých ikosaedrů s náhodou podle `seed` (každý strom vypadá jinak).
// Rozměry w/d jsou šířka koruny; y = 0 je terén.
import * as THREE from 'three'
import { nahoda } from './pomocne'
import type { TypNabytku } from './katalog'

const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra })
const S = {
  kura: mat('#6b4c33', { flatShading: false }),
  kuraBrizy: mat('#e8e6df', { flatShading: false, roughness: 0.7 }),
  kuraBrizyTm: mat('#2b2a28', { flatShading: false }),
  dub: [mat('#4f7a36'), mat('#5f8a3d'), mat('#43692f')],
  jablon: [mat('#6a9a3f'), mat('#5a8a37'), mat('#76a748')],
  briza: [mat('#8fb84e'), mat('#7aa843'), mat('#a2c45b')],
  smrk: [mat('#2f5a3a'), mat('#386647')],
  ker: [mat('#4d7d3a'), mat('#5e8e44'), mat('#3f6b32')],
  habr: [mat('#4f7f38'), mat('#5d8c3f'), mat('#456f31')],
  jablko: mat('#c8352b', { flatShading: false, roughness: 0.5 }),
  kvet: mat('#e6a0c0', { flatShading: false }),
}

/** Koule koruny (zploštělý ikosaedr) v bodě. */
function blob(g: THREE.Group, r: number, x: number, y: number, z: number, m: THREE.Material, rnd: () => number, ploch = 0.85) {
  const k = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m)
  k.position.set(x, y, z)
  k.scale.set(1, ploch, 1)
  k.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3)
  k.castShadow = true
  k.receiveShadow = true
  g.add(k)
  return k
}
/** Kmen jako komolý kužel (rDole → rNahore). */
function kmen(g: THREE.Group, rDole: number, rNahore: number, h: number, m: THREE.Material, x = 0, z = 0) {
  const k = new THREE.Mesh(new THREE.CylinderGeometry(rNahore, rDole, h, 9), m)
  k.position.set(x, h / 2, z)
  k.castShadow = true
  k.receiveShadow = true
  g.add(k)
  return k
}
/** Shluk koulí v elipsoidu (střed cy, poloosy rx, ry) – koruna listnatého stromu nebo keře. */
function koruna(g: THREE.Group, rnd: () => number, cx: number, cy: number, cz: number, rx: number, ry: number, n: number, rMin: number, rMax: number, mats: THREE.Material[]) {
  for (let i = 0; i < n; i++) {
    // první koule uprostřed, ostatní rozptýlené po elipsoidu (spíš na okraji, ať je koruna plná)
    const th = rnd() * Math.PI * 2, ph = Math.acos(2 * rnd() - 1), rr = i === 0 ? 0 : 0.55 + rnd() * 0.45
    blob(g, rMin + rnd() * (rMax - rMin), cx + Math.sin(ph) * Math.cos(th) * rx * rr, cy + Math.cos(ph) * ry * rr, cz + Math.sin(ph) * Math.sin(th) * rx * rr, mats[i % mats.length], rnd)
  }
}

function listnatyStrom(g: THREE.Group, seed: number) {
  const rnd = nahoda(seed)
  kmen(g, 0.24, 0.13, 2.8, S.kura)
  for (let i = 0; i < 3; i++) {
    // pár silných větví do koruny
    const a = (i / 3) * Math.PI * 2 + rnd()
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 1.5, 6), S.kura)
    v.position.set(Math.cos(a) * 0.5, 3.3, Math.sin(a) * 0.5)
    v.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6)
    v.castShadow = true
    g.add(v)
  }
  koruna(g, rnd, 0, 4.7, 0, 2.0, 1.6, 20, 0.9, 1.4, S.dub)
}
function ovocnyStrom(g: THREE.Group, seed: number) {
  const rnd = nahoda(seed)
  kmen(g, 0.14, 0.08, 1.5, S.kura)
  koruna(g, rnd, 0, 2.7, 0, 1.4, 1.0, 14, 0.6, 0.9, S.jablon)
  // plody na okraji koruny
  for (let i = 0; i < 16; i++) {
    const th = rnd() * Math.PI * 2, ph = Math.acos(2 * rnd() - 1)
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), S.jablko)
    p.position.set(Math.sin(ph) * Math.cos(th) * 1.7, 2.7 + Math.cos(ph) * 1.1, Math.sin(ph) * Math.sin(th) * 1.7)
    g.add(p)
  }
}
function briza(g: THREE.Group, seed: number) {
  const rnd = nahoda(seed)
  const H = 6
  const sklon = (rnd() - 0.5) * 0.06
  const k = kmen(g, 0.1, 0.04, H, S.kuraBrizy)
  k.rotation.z = sklon
  // tmavé příčné pruhy kůry
  for (let i = 0; i < 14; i++) {
    const y = 0.4 + rnd() * (H * 0.55)
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.07 + (1 - y / H) * 0.08, 0.035, 0.012), S.kuraBrizyTm)
    const r = 0.1 - (y / H) * 0.06
    const a = rnd() * Math.PI * 2
    p.position.set(Math.cos(a) * r, y, Math.sin(a) * r)
    p.rotation.y = -a + Math.PI / 2
    g.add(p)
  }
  // štíhlá koruna: shluky podél horní poloviny kmene
  for (let i = 0; i < 14; i++) {
    const t = i / 13
    const y = 3.3 + t * 3.4
    const R = 0.95 * Math.sin(Math.PI * (0.15 + 0.85 * (1 - t))) // nahoře užší
    const a = rnd() * Math.PI * 2
    blob(g, 0.4 + rnd() * 0.3, Math.cos(a) * R * 0.55, y, Math.sin(a) * R * 0.55, S.briza[i % 3], rnd, 1.05)
  }
}
function jehlicnan(g: THREE.Group, seed: number) {
  const rnd = nahoda(seed)
  kmen(g, 0.14, 0.1, 1.0, S.kura)
  // patra kuželů: spodní nejširší, každé další užší
  const patra = 5
  for (let i = 0; i < patra; i++) {
    const t = i / (patra - 1)
    const r = 1.35 * (1 - t * 0.78) * (0.95 + rnd() * 0.1)
    const h = 1.9 - t * 0.5
    const y = 0.8 + i * 1.15
    const k = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), S.smrk[i % 2])
    k.position.set(0, y + h / 2, 0)
    k.rotation.y = rnd() * 3
    k.castShadow = true
    k.receiveShadow = true
    g.add(k)
  }
}
function tuje(g: THREE.Group, seed: number) {
  const rnd = nahoda(seed)
  const k = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3.4, 8), S.smrk[1])
  k.position.y = 1.7
  k.rotation.y = rnd() * 3
  k.castShadow = true
  g.add(k)
}
function ker(g: THREE.Group, seed: number, kvety: boolean) {
  const rnd = nahoda(seed)
  koruna(g, rnd, 0, 0.5, 0, 0.45, 0.25, 8, 0.28, 0.45, S.ker)
  if (kvety) {
    for (let i = 0; i < 26; i++) {
      const th = rnd() * Math.PI * 2, ph = Math.acos(rnd() * 0.9 + 0.1)
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), S.kvet)
      p.position.set(Math.sin(ph) * Math.cos(th) * 0.62, 0.45 + Math.cos(ph) * 0.38, Math.sin(ph) * Math.sin(th) * 0.62)
      g.add(p)
    }
  }
}
/** Živý plot: blok 1 m dlouhý, 0,6 m široký, 1,6 m vysoký (více kusů vedle sebe tvoří souvislý plot). */
function zivyPlot(g: THREE.Group, seed: number) {
  const rnd = nahoda(seed)
  const L = 1, H = 1.6, D = 0.6
  const jadro = new THREE.Mesh(new THREE.BoxGeometry(L - 0.1, H - 0.12, D - 0.12), S.habr[2])
  jadro.position.y = (H - 0.12) / 2
  jadro.castShadow = jadro.receiveShadow = true
  g.add(jadro)
  for (const [y, z] of [[H - 0.15, 0], [0.55, D / 2 - 0.12], [1.1, -D / 2 + 0.12], [1.05, D / 2 - 0.1], [0.5, -D / 2 + 0.1]] as const) {
    for (let i = 0; i < 2; i++) {
      const k = blob(g, 0.22 + rnd() * 0.08, -L / 4 + i * (L / 2) + (rnd() - 0.5) * 0.15, y + (rnd() - 0.5) * 0.08, z * (0.85 + rnd() * 0.15), S.habr[(i + Math.round(y * 3)) % 3], rnd, 1)
      k.scale.set(1.2, 1, 0.75)
    }
  }
}

const strom = (nazev: string, w: number, postav: (g: THREE.Group, seed: number) => void): TypNabytku => ({
  nazev, skupina: 'Stromy', w, d: w, venku: true, postav: (g, p) => postav(g, p.seed ?? 1),
})

export const STROMY: Record<string, TypNabytku> = {
  listnatyStrom: strom('Listnatý strom (dub, lípa) – koruna ~5 m, výška ~7 m', 5, listnatyStrom),
  ovocnyStrom: strom('Ovocný strom (jabloň) – koruna ~3,6 m, výška ~4 m', 3.6, ovocnyStrom),
  briza: strom('Bříza – štíhlý strom, výška ~6 m', 2.2, briza),
  jehlicnan: strom('Jehličnan (smrk) – výška ~6 m', 2.8, jehlicnan),
  tuje: strom('Tuje – sloupovitý jehličnan, výška 3,4 m', 1, tuje),
  ker: strom('Keř (okrasný, ~1 m)', 1.2, (g, s) => ker(g, s, false)),
  kerKvetouci: strom('Keř kvetoucí (růžové květy)', 1.2, (g, s) => ker(g, s, true)),
  zivyPlot1: { nazev: 'Živý plot – blok 1 m (v. 1,6 m)', skupina: 'Stromy', w: 1, d: 0.6, venku: true, postav: (g, p) => zivyPlot(g, p.seed ?? 1) },
}
