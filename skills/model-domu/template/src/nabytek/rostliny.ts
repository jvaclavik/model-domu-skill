// Pokojové rostliny (skupina „Rostliny“): procedurální listy sloučené do několika meshů, aby se vykreslily rychle.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { C, cyl, kuzel, nahoda } from './pomocne'

/** Obecný list (vejčitý), šířka 1, délka 1; lehce prohnutý podél žilky. */
const listGeo = (() => {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.bezierCurveTo(0.35, 0.15, 0.4, 0.65, 0, 1)
  s.bezierCurveTo(-0.4, 0.65, -0.35, 0.15, 0, 0)
  const geo = new THREE.ShapeGeometry(s, 6)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, -Math.abs(p.getX(i)) * 0.35 + Math.sin(p.getY(i) * Math.PI) * 0.06)
  geo.computeVertexNormals()
  return geo
})()

/** Listy rostliny: jeden sloučený mesh z mnoha listů rozložených kolem bodů (shluků). */
export function listy(g: THREE.Group, shluky: [number, number, number, number][], n: number, delka: [number, number], seed: number, sirka = 0.6) {
  const r = nahoda(seed)
  const geos: THREE.BufferGeometry[][] = [[], []]
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    const [cx, cy, cz, cr] = shluky[i % shluky.length]
    // bod v kouli shluku, list míří ven a mírně nahoru
    const th = r() * Math.PI * 2, ph = Math.acos(2 * r() - 1)
    const rr = cr * Math.cbrt(r())
    v.set(cx + rr * Math.sin(ph) * Math.cos(th), cy + rr * Math.cos(ph) * 0.8, cz + rr * Math.sin(ph) * Math.sin(th))
    e.set(-0.9 + r() * 1.4, th + Math.PI / 2 + (r() - 0.5) * 0.8, (r() - 0.5) * 0.6, 'YXZ')
    q.setFromEuler(e)
    const L = delka[0] + r() * (delka[1] - delka[0])
    s.set(L * sirka, L, L)
    m.compose(v, q, s)
    geos[r() < 0.4 ? 1 : 0].push(listGeo.clone().applyMatrix4(m))
  }
  geos.forEach((gs, i) => {
    if (!gs.length) return
    const mesh = new THREE.Mesh(mergeGeometries(gs), i ? C.listTm : C.list)
    mesh.castShadow = true
    g.add(mesh)
  })
}

/** Květináč (keramika) se zeminou. */
export function kvetinac(g: THREE.Group, r: number, h: number, mat: THREE.Material = C.keramika) {
  kuzel(g, r, r * 0.8, h, 0, 0, 0, mat, 28)
  kuzel(g, r * 0.93, r * 0.93, 0.01, 0, h - 0.03, 0, C.zemina, 24)
}

/** Sloučí kusy geometrie po materiálech do několika meshů (rychlé vykreslení i stovek listů). */
export function slouc(g: THREE.Group, kusy: [THREE.BufferGeometry, THREE.Material][]) {
  const podle = new Map<THREE.Material, THREE.BufferGeometry[]>()
  for (const [geo, mat] of kusy) {
    const gg = geo.index ? geo.toNonIndexed() : geo
    for (const k of Object.keys(gg.attributes)) if (k !== 'position' && k !== 'normal') gg.deleteAttribute(k)
    if (!gg.attributes.normal) gg.computeVertexNormals()
    if (!podle.has(mat)) podle.set(mat, [])
    podle.get(mat)!.push(gg)
  }
  for (const [mat, gs] of podle) {
    const mesh = new THREE.Mesh(mergeGeometries(gs), mat)
    mesh.castShadow = true
    mesh.receiveShadow = true
    g.add(mesh)
  }
}
/** Stonek (řapík) jako tenký válec mezi dvěma body. */
function stonek(a: THREE.Vector3, b: THREE.Vector3, r: number) {
  const d = new THREE.Vector3().subVectors(b, a)
  const geo = new THREE.CylinderGeometry(r * 0.8, r, Math.max(1e-3, d.length()), 5, 1, true)
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()))
  geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  return geo
}
/** List do bodu p: osa listu (lokální +y) míří směrem `smer`, líc (lokální +z) co nejvíc nahoru. */
function umistiList(geo: THREE.BufferGeometry, p: THREE.Vector3, smer: THREE.Vector3, velikost: number, natoceni = 0) {
  const y = smer.clone().normalize()
  const nahoru = new THREE.Vector3(0, 1, 0)
  let z = nahoru.clone().sub(y.clone().multiplyScalar(nahoru.dot(y)))
  if (z.lengthSq() < 1e-4) z = new THREE.Vector3(0, 0, 1)
  z.normalize()
  const x = new THREE.Vector3().crossVectors(y, z)
  const m = new THREE.Matrix4().makeBasis(x, y, z)
  m.multiply(new THREE.Matrix4().makeRotationY(natoceni))
  m.scale(new THREE.Vector3(velikost, velikost, velikost))
  m.setPosition(p)
  return geo.clone().applyMatrix4(m)
}
/** List monstery: srdčitý, s výkroji od okraje a pár otvory podél žilky; řapík v počátku. */
const monsteraGeo = (() => {
  const s = new THREE.Shape()
  const N = 180
  const vykroje = [0.5, 0.8, 1.08, 1.38, 1.7, 2.02, 2.35]
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * Math.PI * 2 // 0 = u řapíku, π = špička
    let r = 0.5 * (1 - 0.15 * Math.cos(u))
    const odRapiku = Math.min(u, Math.PI * 2 - u)
    if (odRapiku < 0.3) r *= 0.3 + odRapiku * 2.3 // srdčitý zářez u řapíku
    for (const v of vykroje)
      for (const vv of [v, Math.PI * 2 - v]) {
        const d = Math.abs(u - vv)
        if (d < 0.05) r *= 0.45 + (d / 0.05) * 0.55
      }
    const x = Math.sin(u) * r
    const y = 0.5 - Math.cos(u) * r * 1.05 - 0.3
    if (i === 0) s.moveTo(x, y)
    else s.lineTo(x, y)
  }
  for (const [hx, hy] of [[0.15, 0.3], [-0.15, 0.3], [0.19, 0.08], [-0.19, 0.08]]) {
    const h = new THREE.Path()
    h.absellipse(hx, hy, 0.022, 0.045, 0, Math.PI * 2, true, Math.sign(hx) * 0.5)
    s.holes.push(h)
  }
  const geo = new THREE.ShapeGeometry(s, 3)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, -Math.abs(p.getX(i)) * 0.28 - Math.max(0, p.getY(i) - 0.3) ** 2 * 0.25)
  geo.computeVertexNormals()
  return geo
})()
/** Mečovitý list (tchyňský jazyk), šířka 1, délka 1. */
const mecGeo = (() => {
  const s = new THREE.Shape()
  s.moveTo(-0.5, 0)
  s.quadraticCurveTo(-0.62, 0.62, 0, 1)
  s.quadraticCurveTo(0.62, 0.62, 0.5, 0)
  s.lineTo(-0.5, 0)
  const geo = new THREE.ShapeGeometry(s, 8)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, -p.getX(i) * p.getX(i) * 0.6)
  geo.computeVertexNormals()
  return geo
})()
/** Malý srdčitý list (potos). */
const srdceGeo = (() => {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.bezierCurveTo(0.6, -0.1, 0.5, 0.6, 0, 1)
  s.bezierCurveTo(-0.5, 0.6, -0.6, -0.1, 0, 0)
  const geo = new THREE.ShapeGeometry(s, 5)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, -Math.abs(p.getX(i)) * 0.3)
  geo.computeVertexNormals()
  return geo
})()
const PL = {
  monstera: new THREE.MeshStandardMaterial({ color: '#2c5f30', roughness: 0.42, side: THREE.DoubleSide }),
  monsteraSv: new THREE.MeshStandardMaterial({ color: '#3b7337', roughness: 0.42, side: THREE.DoubleSide }),
  sansevierie: new THREE.MeshStandardMaterial({ color: '#31553a', roughness: 0.38, side: THREE.DoubleSide }),
  sansevierieOkraj: new THREE.MeshStandardMaterial({ color: '#8f9a4c', roughness: 0.45, side: THREE.DoubleSide }),
  potos: new THREE.MeshStandardMaterial({ color: '#4c8636', roughness: 0.5, side: THREE.DoubleSide }),
  potosSv: new THREE.MeshStandardMaterial({ color: '#86a845', roughness: 0.5, side: THREE.DoubleSide }),
  strelicie: new THREE.MeshStandardMaterial({ color: '#3b6a44', roughness: 0.5, side: THREE.DoubleSide }),
  oliva: new THREE.MeshStandardMaterial({ color: '#7b8a62', roughness: 0.7, side: THREE.DoubleSide }),
  olivaTm: new THREE.MeshStandardMaterial({ color: '#5d6d4c', roughness: 0.7, side: THREE.DoubleSide }),
  stonek: new THREE.MeshStandardMaterial({ color: '#4a6b2e', roughness: 0.7 }),
  provaz: new THREE.MeshStandardMaterial({ color: '#d6c7a6', roughness: 1 }),
}

export function monstera(g: THREE.Group, seed: number) {
  kvetinac(g, 0.2, 0.36, C.terakota)
  const r = nahoda(seed)
  const kusy: [THREE.BufferGeometry, THREE.Material][] = []
  for (let i = 0; i < 12; i++) {
    const a = i * 2.39996 + r() * 0.4
    const h = 0.6 + r() * 0.75
    const out = 0.12 + r() * 0.32 + (h < 0.85 ? 0.15 : 0)
    const p = new THREE.Vector3(Math.cos(a) * out, h, Math.sin(a) * out)
    kusy.push([stonek(new THREE.Vector3(Math.cos(a) * 0.03, 0.33, Math.sin(a) * 0.03), p, 0.009), PL.stonek])
    const smer = new THREE.Vector3(Math.cos(a), 0.1 + r() * 0.45, Math.sin(a))
    kusy.push([umistiList(monsteraGeo, p, smer, 0.34 + r() * 0.2, (r() - 0.5) * 0.5), r() < 0.5 ? PL.monstera : PL.monsteraSv])
  }
  slouc(g, kusy)
}
export function sansevierie(g: THREE.Group, seed: number) {
  kvetinac(g, 0.15, 0.3, C.porcelan)
  const r = nahoda(seed)
  const kusy: [THREE.BufferGeometry, THREE.Material][] = []
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2
    const o = r() * 0.08
    const L = 0.45 + r() * 0.45
    const list = mecGeo.clone().applyMatrix4(new THREE.Matrix4().makeScale(0.065, L, 0.065))
    const smer = new THREE.Vector3(Math.cos(a) * (0.08 + o * 2), 1, Math.sin(a) * (0.08 + o * 2))
    kusy.push([umistiList(list, new THREE.Vector3(Math.cos(a) * o, 0.26, Math.sin(a) * o), smer, 1, r() * Math.PI), r() < 0.3 ? PL.sansevierieOkraj : PL.sansevierie])
  }
  slouc(g, kusy)
}
/**
 * Šplhavnice (potos) – úponky se srdčitými listy splývají z květináče.
 * vpred = úponky jen dopředu (+z), např. z horní police knihovny.
 */
export function potos(g: THREE.Group, seed: number, y0: number, delka: number, vpred: boolean) {
  const r = nahoda(seed)
  const kusy: [THREE.BufferGeometry, THREE.Material][] = []
  kusy.push([new THREE.CylinderGeometry(0.1, 0.08, 0.14, 20).translate(0, y0 + 0.07, 0), C.keramika])
  kusy.push([new THREE.CylinderGeometry(0.093, 0.093, 0.01, 20).translate(0, y0 + 0.125, 0), C.zemina])
  const N = 8
  for (let v = 0; v < N; v++) {
    const a = vpred ? Math.PI / 2 + (v / (N - 1) - 0.5) * Math.PI * 0.95 : (v / N) * Math.PI * 2 + r() * 0.5
    const ox = Math.cos(a), oz = Math.sin(a)
    let p = new THREE.Vector3(ox * 0.08, y0 + 0.13, oz * 0.08)
    const L = Math.max(0.15, delka * (0.35 + r() * 0.65))
    const kroku = Math.round(L / 0.055) + 3
    for (let k = 0; k < kroku; k++) {
      const ven = k < 3 ? 0.035 : 0.003
      const dalsi = p.clone().add(new THREE.Vector3(ox * ven + (r() - 0.5) * 0.012, k < 2 ? 0.005 : -0.055, oz * ven + (r() - 0.5) * 0.012))
      kusy.push([stonek(p, dalsi, 0.0028), PL.stonek])
      const strana = k % 2 ? 1 : -1
      const smer = new THREE.Vector3(Math.cos(a + strana * 1.3), 0.15, Math.sin(a + strana * 1.3))
      kusy.push([umistiList(srdceGeo, dalsi, smer, 0.055 + r() * 0.03), r() < 0.3 ? PL.potosSv : PL.potos])
      p = dalsi
    }
  }
  for (let i = 0; i < 18; i++) {
    const a = r() * Math.PI * 2
    kusy.push([umistiList(srdceGeo, new THREE.Vector3(Math.cos(a) * 0.06, y0 + 0.13, Math.sin(a) * 0.06), new THREE.Vector3(Math.cos(a), 0.5 + r(), Math.sin(a)), 0.07 + r() * 0.03), r() < 0.3 ? PL.potosSv : PL.potos])
  }
  slouc(g, kusy)
}
/** Potos v květináči zavěšeném na třech provázcích; y = 0 je strop. */
export function potosZavesny(g: THREE.Group, seed: number) {
  const y0 = -0.85
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    const s = stonek(new THREE.Vector3(0, -0.02, 0), new THREE.Vector3(Math.cos(a) * 0.1, y0 + 0.12, Math.sin(a) * 0.1), 0.003)
    g.add(new THREE.Mesh(s, PL.provaz))
  }
  cyl(g, 0.025, 0.02, 0, -0.02, 0, C.mosaz, 12)
  potos(g, seed, y0, 0.65, false)
}
export function strelicie(g: THREE.Group, seed: number) {
  kvetinac(g, 0.22, 0.42, C.keramika)
  const r = nahoda(seed)
  const kusy: [THREE.BufferGeometry, THREE.Material][] = []
  const list = listGeo.clone().applyMatrix4(new THREE.Matrix4().makeScale(0.42, 0.5, 0.42))
  for (let i = 0; i < 10; i++) {
    const a = i * 2.39996 + r() * 0.3
    const h = 0.95 + r() * 0.6
    const out = 0.06 + r() * 0.2
    const p = new THREE.Vector3(Math.cos(a) * out, h, Math.sin(a) * out)
    kusy.push([stonek(new THREE.Vector3(0, 0.4, 0), p, 0.011), PL.stonek])
    kusy.push([umistiList(list, p, new THREE.Vector3(Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55), 1 + r() * 0.25, (r() - 0.5) * 0.8), PL.strelicie])
  }
  slouc(g, kusy)
}
export function olivovnik(g: THREE.Group, seed: number) {
  kuzel(g, 0.27, 0.2, 0.5, 0, 0, 0, C.terakota, 28)
  kuzel(g, 0.25, 0.25, 0.01, 0, 0.47, 0, C.zemina, 24)
  const r = nahoda(seed)
  const kusy: [THREE.BufferGeometry, THREE.Material][] = []
  // pokroucený kmínek a pár větví
  const kmen = [new THREE.Vector3(0, 0.47, 0), new THREE.Vector3(0.04, 0.8, 0.02), new THREE.Vector3(-0.02, 1.1, 0), new THREE.Vector3(0.02, 1.32, 0.02)]
  for (let i = 0; i < kmen.length - 1; i++) kusy.push([stonek(kmen[i], kmen[i + 1], 0.035 - i * 0.007), C.dubTmavy])
  const shluky: THREE.Vector3[] = [new THREE.Vector3(0.02, 1.6, 0)]
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + r()
    const k = new THREE.Vector3(Math.cos(a) * 0.32, 1.35 + r() * 0.35, Math.sin(a) * 0.32)
    kusy.push([stonek(kmen[3], k, 0.012), C.dubTmavy])
    shluky.push(k)
  }
  const list = listGeo.clone().applyMatrix4(new THREE.Matrix4().makeScale(0.28, 1, 1))
  for (let i = 0; i < 1100; i++) {
    const c = shluky[i % shluky.length]
    const th = r() * Math.PI * 2, ph = Math.acos(2 * r() - 1), rr = 0.24 * Math.cbrt(r())
    const p = new THREE.Vector3(c.x + rr * Math.sin(ph) * Math.cos(th), c.y + rr * Math.cos(ph) * 0.75, c.z + rr * Math.sin(ph) * Math.sin(th))
    const smer = new THREE.Vector3(Math.cos(th), (r() - 0.3) * 1.2, Math.sin(th))
    kusy.push([umistiList(list, p, smer, 0.08 + r() * 0.04, (r() - 0.5) * 1.2), r() < 0.4 ? PL.olivaTm : PL.oliva])
  }
  slouc(g, kusy)
}
