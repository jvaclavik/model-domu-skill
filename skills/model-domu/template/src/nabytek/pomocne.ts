// Společné stavební kameny katalogu nábytku: materiály, kvádr/válec/kužel, měkký polštář, generátor náhody.
// Všechny rozměry v metrech, položky stavíme vycentrované v počátku, y = 0 je podlaha, „předek“ míří do +z.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { DLAZDICE, texDrevo, texKoberec, texLatka, texSterka, uvMetry, vMetrech } from '../engine/textury'

export const m = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra })
/** Dřevo (dub olejovaný): žíhání v mapě barvy, drsnost se mění se žíháním. */
export const drevoM = (color: string, roughness = 0.85) => {
  const t = texDrevo()
  return new THREE.MeshStandardMaterial({ color, map: vMetrech(t.map, DLAZDICE.drevo), roughnessMap: vMetrech(t.rough!, DLAZDICE.drevo), roughness })
}
/** Čalounění: tkaná struktura (bump) a „sametový“ lesk do stran (sheen). */
export const latkaM = (color: string, sheen = 0.6) => {
  const t = texLatka()
  return new THREE.MeshPhysicalMaterial({
    color, map: vMetrech(t.map, DLAZDICE.latka), bumpMap: vMetrech(t.bump!, DLAZDICE.latka), bumpScale: 0.8,
    roughness: 0.92, sheen, sheenRoughness: 0.65, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.35),
  })
}
/** Betonová stěrka (hrubá textura na krbu). */
const sterkaM = (color: string) => {
  const t = texSterka()
  return new THREE.MeshStandardMaterial({ color, map: vMetrech(t.map, DLAZDICE.sterka), roughnessMap: vMetrech(t.rough!, DLAZDICE.sterka), roughness: 1 })
}

/** Materiály katalogu. Barvy si můžete ladit podle svého interiéru. */
export const C = {
  latka: latkaM('#7d8a7a'),
  latkaSv: latkaM('#bdb6a9'),
  drevo: drevoM('#b98f60'),
  drevoSv: drevoM('#e0c49a'),
  bila: m('#f2f1ec', { roughness: 0.32 }), // lakovaná dvířka – jemný odlesk
  kuchyn: m('#66736a', { roughness: 0.55 }), // matná šalvějová dvířka kuchyně
  platno: latkaM('#efe8da', 0.2),
  seda: m('#8c8f92', { roughness: 0.5 }),
  tmava: m('#3a3c3f', { roughness: 0.45 }),
  cerna: m('#1c1d1f', { roughness: 0.35 }),
  kov: m('#c4c8cc', { metalness: 1, roughness: 0.28 }),
  povleceni: latkaM('#ece7dd', 0.3),
  deka: latkaM('#8fa3b5'),
  sklo: new THREE.MeshPhysicalMaterial({ color: '#dcecf1', transparent: true, opacity: 0.22, roughness: 0.03, metalness: 0, depthWrite: false }),
  cervena: m('#b5372c', { roughness: 0.5 }),
  zluta: m('#d8b43a'),
  beton: m('#a3a29d'),
  koberec: (() => {
    const t = texKoberec()
    return new THREE.MeshStandardMaterial({ color: '#b3a48d', map: vMetrech(t.map, DLAZDICE.koberec), bumpMap: vMetrech(t.bump!, DLAZDICE.koberec), bumpScale: 2, roughness: 1 })
  })(),
  dub: drevoM('#d4a66f'),
  dubTmavy: drevoM('#b08250'),
  stěrka: sterkaM('#bcbab5'),
  stěrkaTm: sterkaM('#a19f9a'),
  latkaZelena: latkaM('#8b9b80'),
  latkaBezova: latkaM('#e6dfd1', 0.4),
  latkaSeda: latkaM('#d8d5ce', 0.45),
  zaves: latkaM('#6f7f5f', 0.8),
  plamen: m('#ff8a2a', { emissive: '#ff6a00', emissiveIntensity: 1.2 }),
  svitidlo: m('#fff6e4', { emissive: '#fff1d0', emissiveIntensity: 0.6, roughness: 0.3 }),
  tabule: m('#232624', { roughness: 0.9 }),
  plakat: m('#ebe6dc', { roughness: 0.9 }),
  porcelan: m('#f7f6f2', { roughness: 0.12 }), // umyvadla, vana, WC
  keramika: m('#e9e4da', { roughness: 0.5 }),
  nerez: m('#d4d7da', { metalness: 1, roughness: 0.38 }),
  list: new THREE.MeshStandardMaterial({ color: '#4d7a36', roughness: 0.6, side: THREE.DoubleSide }),
  listTm: new THREE.MeshStandardMaterial({ color: '#3a6328', roughness: 0.6, side: THREE.DoubleSide }),
  zemina: m('#3b2f25', { roughness: 1 }),
  terakota: m('#b5643f', { roughness: 0.85 }),
  mosaz: m('#c9a25f', { metalness: 1, roughness: 0.32 }),
  zarovka: m('#fff0cf', { emissive: '#ffb45a', emissiveIntensity: 1.6, roughness: 0.2 }),
  stinidlo: m('#efe6d4', { roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffcf8a', emissiveIntensity: 0.35 }),
  kniha: [m('#8a3b2e'), m('#2f4a5e'), m('#d9cfb8'), m('#4f6b45'), m('#c49a4a'), m('#3a3633'), m('#a9a49b'), m('#6d2f3f')],
}

C.platno.side = THREE.DoubleSide

/** Neviditelný objem – pohovky a postele jsou pro procházení pevný blok. */
export const KOLIZE = new THREE.MeshBasicMaterial({ visible: false })
/** Čalounění a lůžkoviny – výrazně zaoblené hrany. */
export const MEKKE = new Set<THREE.Material>([C.latka, C.latkaSv, C.povleceni, C.deka, C.latkaZelena, C.latkaBezova, C.latkaSeda])

/** Jednoduchý deterministický generátor náhody 0–1 podle seedu (stejný seed = stejný tvar). */
export const nahoda = (seed: number) => {
  let x = (Math.floor(Math.abs(seed)) % 2147483646) + 1
  return () => ((x = (x * 16807) % 2147483647) - 1) / 2147483646
}

/** Kvádr se zkosenými/zaoblenými hranami – hrany chytají světlo a nábytek přestane vypadat jako z papíru. */
function kvadr(w: number, h: number, d: number, r?: number, seg?: number) {
  const min = Math.min(w, h, d)
  const rr = Math.min(r ?? Math.min(0.004, min * 0.2), min / 2 - 1e-4)
  const geo = min < 0.012 || rr < 0.0012 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, seg ?? (rr > 0.015 ? 3 : 1), rr)
  return uvMetry(geo)
}

/** Kvádr w × h × d se spodní hranou v y a středem v (x, z). */
export function b(g: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, r?: number) {
  const mekke = MEKKE.has(mat)
  const mesh = new THREE.Mesh(kvadr(w, h, d, r ?? (mekke ? Math.min(0.05, Math.min(w, h, d) * 0.32) : undefined)), mat)
  mesh.position.set(x, y + h / 2, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  g.add(mesh)
  return mesh
}
export function cyl(g: THREE.Object3D, r: number, h: number, x: number, y: number, z: number, mat: THREE.Material, seg = 24) {
  const mesh = new THREE.Mesh(uvMetry(new THREE.CylinderGeometry(r, r, h, seg)), mat)
  mesh.position.set(x, y + h / 2, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  g.add(mesh)
  return mesh
}
export function kuzel(g: THREE.Object3D, rTop: number, rBot: number, h: number, x: number, y: number, z: number, mat: THREE.Material, seg = 16) {
  const mesh = new THREE.Mesh(uvMetry(new THREE.CylinderGeometry(rTop, rBot, h, seg)), mat)
  mesh.position.set(x, y + h / 2, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  g.add(mesh)
  return mesh
}
/** Čtyři nohy v rozích obdélníku w × d. */
export function nohy(g: THREE.Object3D, w: number, d: number, h: number, mat: THREE.Material, t = 0.04) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b(g, t, h, t, sx * (w / 2 - t), 0, sz * (d / 2 - t), mat)
}

/** Měkký polštář: kvádr s velkým zaoblením, plochy kolmé k nejtenčímu rozměru jsou vyboulené. */
export function mekky(g: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, r = Math.min(w, h, d) * 0.42, boule = 0.16) {
  const min = Math.min(w, h, d)
  let geo: THREE.BufferGeometry = new RoundedBoxGeometry(w, h, d, 4, Math.min(r, min / 2 - 1e-4))
  geo.deleteAttribute('uv')
  geo.deleteAttribute('normal')
  geo = mergeVertices(geo, 1e-5)
  const pos = geo.attributes.position
  const osa = h <= w && h <= d ? 1 : d <= w ? 2 : 0 // nejtenčí rozměr – směr vyboulení
  const roz = [w / 2, h / 2, d / 2]
  for (let i = 0; i < pos.count; i++) {
    const p = [pos.getX(i), pos.getY(i), pos.getZ(i)]
    const [a, bb] = [0, 1, 2].filter((k) => k !== osa)
    const f = Math.max(0, 1 - (p[a] / roz[a]) ** 2) * Math.max(0, 1 - (p[bb] / roz[bb]) ** 2)
    p[osa] += Math.sign(p[osa]) * roz[osa] * 2 * boule * f
    pos.setXYZ(i, p[0], p[1], p[2])
  }
  geo.computeVertexNormals()
  const mesh = new THREE.Mesh(uvMetry(geo), mat)
  mesh.position.set(x, y + h / 2, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  g.add(mesh)
  return mesh
}
