// Základní geometrie: kvádry, vytlačené mnohoúhelníky, výpočty v půdorysu. Bez závislosti na datech domu.
import * as THREE from 'three'
import type { Bod, Obdelnik } from './typy'
import { uvSvet } from './materialy'

/** Obdélník [x1, z1, x2, z2] → body mnohoúhelníku. */
export const obdelnik = (x1: number, z1: number, x2: number, z2: number): Bod[] => [[x1, z1], [x2, z1], [x2, z2], [x1, z2]]
/** Obrys zadaný obdélníkem nebo body → body. */
export const naBody = (o: Obdelnik | Bod[]): Bod[] => (typeof o[0] === 'number' ? obdelnik(...(o as Obdelnik)) : (o as Bod[]))

/** Plocha mnohoúhelníku se znaménkem (kladná = po směru hodin na výkrese, kde z míří dolů). */
export function plochaSeZnamenkem(b: Bod[]) {
  let s = 0
  for (let i = 0; i < b.length; i++) {
    const [x1, z1] = b[i], [x2, z2] = b[(i + 1) % b.length]
    s += x1 * z2 - x2 * z1
  }
  return s / 2
}
export const plocha = (b: Bod[]) => Math.abs(plochaSeZnamenkem(b))

export function teziste(b: Bod[]): Bod {
  const A = plochaSeZnamenkem(b)
  if (Math.abs(A) < 1e-9) return [b.reduce((s, p) => s + p[0], 0) / b.length, b.reduce((s, p) => s + p[1], 0) / b.length]
  let cx = 0, cz = 0
  for (let i = 0; i < b.length; i++) {
    const [x1, z1] = b[i], [x2, z2] = b[(i + 1) % b.length]
    const f = x1 * z2 - x2 * z1
    cx += (x1 + x2) * f
    cz += (z1 + z2) * f
  }
  return [cx / (6 * A), cz / (6 * A)]
}

export function uvnitr([x, z]: Bod, b: Bod[]) {
  let in_ = false
  for (let i = 0, j = b.length - 1; i < b.length; j = i++) {
    const [xi, zi] = b[i], [xj, zj] = b[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) in_ = !in_
  }
  return in_
}

/** Vzdálenost bodu od hranice mnohoúhelníku. */
export function vzdalenostOdHranice([x, z]: Bod, b: Bod[]) {
  let d = Infinity
  for (let i = 0; i < b.length; i++) {
    const [x1, z1] = b[i], [x2, z2] = b[(i + 1) % b.length]
    const dx = x2 - x1, dz = z2 - z1
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz || 1)))
    d = Math.min(d, Math.hypot(x - x1 - t * dx, z - z1 - t * dz))
  }
  return d
}

/** Ořízne konvexní i nekonvexní mnohoúhelník polorovinou f(p) ≥ 0 (f lineární). Sutherland–Hodgman. */
export function orizni(b: Bod[], f: (p: Bod) => number): Bod[] {
  const out: Bod[] = []
  for (let i = 0; i < b.length; i++) {
    const p = b[i], q = b[(i + 1) % b.length]
    const fp = f(p), fq = f(q)
    if (fp >= 0) out.push(p)
    if (fp >= 0 !== fq >= 0) {
      const t = fp / (fp - fq)
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
    }
  }
  return out
}

/** Mnohoúhelník bez děr, rozdělený na díly. Díry smí sahat až na okraj i přes něj (schodiště u zdi přes víc místností). */
export function odecti(body: Bod[], diry: Bod[][] = []): Bod[][] {
  let dily = [body]
  for (const dira of diry) {
    const V = dira.map(([x, z]) => new THREE.Vector2(x, z))
    for (const tri of THREE.ShapeUtils.triangulateShape(V, [])) {
      const T = tri.map((i) => dira[i]), s = Math.sign(plochaSeZnamenkem(T)) || 1
      const strany = T.map((a, i) => {
        const b = T[(i + 1) % 3]
        return ([x, z]: Bod) => s * ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]))
      })
      const nove: Bod[][] = []
      for (const d of dily) {
        let zbytek = d
        for (const f of strany) {
          nove.push(orizni(zbytek, (q) => -f(q))) // co je za touto hranou, zůstává
          zbytek = orizni(zbytek, f)
        }
      }
      dily = nove.filter((d) => d.length > 2 && plocha(d) > 1e-4)
    }
  }
  return dily
}

export function nastavStin(m: THREE.Mesh, vrha = true) {
  m.castShadow = vrha
  m.receiveShadow = true
  return m
}

/** Kvádr mezi dvěma rohy (osově rovnoběžný). Prázdný → null. */
export function kvadr(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, material: THREE.Material, stin = true) {
  const w = Math.abs(x2 - x1), h = Math.abs(y2 - y1), d = Math.abs(z2 - z1)
  if (w < 1e-4 || h < 1e-4 || d < 1e-4) return null
  const geo = new THREE.BoxGeometry(w, h, d)
  geo.translate((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2)
  if ((material as THREE.MeshStandardMaterial).userData?.texturovany) uvSvet(geo)
  return nastavStin(new THREE.Mesh(geo, material), stin && !(material as THREE.MeshStandardMaterial).transparent)
}

/** Svislý hranol: mnohoúhelník v půdorysu vytlačený od y0 do y1. Díry volitelně. */
export function hranol(body: Bod[], y0: number, y1: number, material: THREE.Material, diry: Bod[][] = [], stin = true) {
  if (body.length < 3 || y1 - y0 < 1e-4) return null
  // Shape leží v rovině XY; bod [x, z] → (x, −z), po otočení o −90° kolem X vyjde z = z a vytlačení míří nahoru.
  const tvar = new THREE.Shape(body.map(([x, z]) => new THREE.Vector2(x, -z)))
  for (const d of diry) tvar.holes.push(new THREE.Path(d.map(([x, z]) => new THREE.Vector2(x, -z))))
  const geo = new THREE.ExtrudeGeometry(tvar, { depth: y1 - y0, bevelEnabled: false })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, y0, 0)
  if ((material as THREE.MeshStandardMaterial).userData?.texturovany) uvSvet(geo)
  return nastavStin(new THREE.Mesh(geo, material), stin)
}

/**
 * Deska v obecné rovině: rovinný mnohoúhelník (3D body, horní povrch) zesílený o tl proti normále.
 * Pro šikmé střechy a štíty. Normála se bere z pořadí bodů a otočí se nahoru / ven podle `ven`.
 */
export function deskaVRovine(body: THREE.Vector3[], tl: number, material: THREE.Material, ven?: THREE.Vector3, otocitUv = false) {
  if (body.length < 3) return null
  const o = body[0]
  const e1 = body[1].clone().sub(o).normalize()
  let n = new THREE.Vector3()
  for (let i = 2; i < body.length && n.lengthSq() < 1e-8; i++) n = e1.clone().cross(body[i].clone().sub(o))
  n.normalize()
  const smer = ven ?? new THREE.Vector3(0, 1, 0)
  if (n.dot(smer) < 0) n.negate()
  const e2 = n.clone().cross(e1).normalize()
  const tvar = new THREE.Shape(body.map((p) => { const d = p.clone().sub(o); return new THREE.Vector2(d.dot(e1), d.dot(e2)) }))
  const geo = new THREE.ExtrudeGeometry(tvar, { depth: tl, bevelEnabled: false })
  // lokální z vytlačení = −n (deska roste pod horní povrch)
  geo.translate(0, 0, -tl)
  const m = new THREE.Matrix4().makeBasis(e1, e2, n).setPosition(o)
  geo.applyMatrix4(m)
  geo.computeVertexNormals()
  if ((material as THREE.MeshStandardMaterial).userData?.texturovany) uvSvet(geo, otocitUv)
  return nastavStin(new THREE.Mesh(geo, material))
}

/** Tyč (kvádr) mezi dvěma body 3D – madla, šikmé schodnice. */
export function tyc(a: THREE.Vector3, b: THREE.Vector3, sirka: number, vyska: number, material: THREE.Material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sirka, vyska, a.distanceTo(b)), material)
  m.position.copy(a).add(b).multiplyScalar(0.5)
  m.lookAt(b)
  return nastavStin(m)
}

/** Dvojice bodů po obvodu (uzavřeně). */
export function* hrany(b: Bod[]): Generator<[Bod, Bod, number]> {
  for (let i = 0; i < b.length; i++) yield [b[i], b[(i + 1) % b.length], i]
}
