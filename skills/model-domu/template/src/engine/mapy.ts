// Kreslení rozborů do modelu: barevné podlahy, mapy s mřížkou a plocha pozemku; k tomu trasy rozvodů.
import * as THREE from 'three'
import type { DruhRozvodu, Rozvod } from './typy'
import type { Vyska } from './teren'
import { SKALA_POZEMKU, STUPNICE_SVETLA, STUPNICE_TEPLA, type VysledekPohybu, type VysledekPozemku, type VysledekSvetla, type VysledekTepla } from './rozbory'

const pomoc = new THREE.Color()
/** Barva na stupnici [hodnota, barva]… s plynulými přechody. */
export function barvaNaStupnici(stupnice: [number, string][], v: number, c = new THREE.Color()) {
  if (v <= stupnice[0][0]) return c.set(stupnice[0][1])
  for (let i = 1; i < stupnice.length; i++) {
    const [b, kb] = stupnice[i], [a, ka] = stupnice[i - 1]
    if (v <= b) return c.set(ka).lerp(pomoc.set(kb), (v - a) / (b - a))
  }
  return c.set(stupnice[stupnice.length - 1][1])
}
export const gradient = (stupnice: [number, string][]) => `linear-gradient(90deg, ${stupnice.map(([, c], i) => `${c} ${Math.round((i / (stupnice.length - 1)) * 100)}%`).join(', ')})`
export const STUPNICE_POHYBU: [number, string][] = [[0, '#296bd9'], [0.35, '#2eb873'], [0.7, '#fad133'], [1, '#ed4729']]

/** Nesvícený materiál – barvy mapy se nesmí měnit se sluncem ani tónováním. */
const mapovy = (extra: THREE.MeshBasicMaterialParameters) => {
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...extra })
  return m
}
function texturaMrizky(nx: number, nz: number, f: (i: number, j: number, c: THREE.Color) => number) {
  const pole = new Uint8Array(nx * nz * 4), c = new THREE.Color()
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = f(i, j, c), k = (j * nx + i) * 4
    c.convertLinearToSRGB()
    pole.set([c.r * 255, c.g * 255, c.b * 255, a * 255], k)
  }
  const t = new THREE.DataTexture(pole, nx, nz)
  t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = t.minFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}
function podlaha(body: [number, number][], y: number, m: THREE.Material, uv?: (x: number, z: number) => [number, number]) {
  const geo = new THREE.ShapeGeometry(new THREE.Shape(body.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2)
  geo.translate(0, y, 0)
  if (uv) {
    const p = geo.attributes.position, u: number[] = []
    for (let i = 0; i < p.count; i++) u.push(...uv(p.getX(i), p.getZ(i)))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2))
  }
  const me = new THREE.Mesh(geo, m)
  me.renderOrder = 5
  me.userData.pruchozi = true
  return me
}
/** Skupina `mapa:<podlaží>` – prohlížeč ji ukazuje jen se zobrazeným podlažím. */
const vrstvaPodlazi = (cil: THREE.Group, id: string) => {
  let g = cil.children.find((c) => c.userData.podlazi === id) as THREE.Group | undefined
  if (!g) cil.add((g = Object.assign(new THREE.Group(), { userData: { podlazi: id } })))
  return g
}

export function mapaTepla(cil: THREE.Group, v: VysledekTepla) {
  for (const r of v.mistnosti) for (const dil of r.zona.dily) vrstvaPodlazi(cil, r.zona.m.podlazi).add(podlaha(dil, r.zona.y + 0.02, mapovy({ color: barvaNaStupnici(STUPNICE_TEPLA, r.teplota), opacity: 0.8 })))
}
export function mapaSvetla(cil: THREE.Group, v: VysledekSvetla) {
  for (const { zona, mrizka: q } of v.mistnosti) {
    // buňky mimo místnost převezmou hodnotu nejbližšího souseda, ať okraj nezešedne
    const lx = (i: number, j: number) => {
      for (let r = 0; r < 4; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        const a = i + di, b = j + dj
        if (a >= 0 && b >= 0 && a < q.nx && b < q.nz && q.lx[b * q.nx + a] >= 0) return q.lx[b * q.nx + a]
      }
      return 0
    }
    const map = texturaMrizky(q.nx, q.nz, (i, j, c) => (barvaNaStupnici(STUPNICE_SVETLA, lx(i, j), c), 1))
    for (const dil of zona.dily) vrstvaPodlazi(cil, zona.m.podlazi).add(podlaha(dil, zona.y + 0.02, mapovy({ map, opacity: 0.86 }), (x, z) => [(x - q.x0) / (q.nx * q.krok), (z - q.z0) / (q.nz * q.krok)]))
  }
}
export function mapaPohybu(cil: THREE.Group, v: VysledekPohybu) {
  const max = Math.max(1e-6, ...v.podlazi.map((p) => [...p.provoz].sort((a, b) => b - a)[Math.floor(p.provoz.length * 0.004)] ?? 0))
  for (const p of v.podlazi) {
    const map = texturaMrizky(p.nx, p.nz, (i, j, c) => {
      const t = Math.sqrt(Math.min(1, p.provoz[j * p.nx + i] / max))
      barvaNaStupnici(STUPNICE_POHYBU, t, c)
      return t < 0.06 ? 0 : Math.min(0.9, 0.25 + t)
    })
    const x1 = p.x0 + p.nx * p.krok, z1 = p.z0 + p.nz * p.krok
    vrstvaPodlazi(cil, p.id).add(podlaha([[p.x0, p.z0], [x1, p.z0], [x1, z1], [p.x0, z1]], p.y + 0.03, mapovy({ map }), (x, z) => [(x - p.x0) / (x1 - p.x0), (z - p.z0) / (z1 - p.z0)]))
  }
}
export function mapaPozemku(cil: THREE.Group, v: VysledekPozemku, teren: Vyska) {
  const map = texturaMrizky(v.nx, v.nz, (i, j, c) => {
    const s = v.skore[j * v.nx + i]
    barvaNaStupnici(SKALA_POZEMKU.map((b, k) => [k / (SKALA_POZEMKU.length - 1), b] as [number, string]), Math.max(0, s), c)
    return s < 0 ? 0 : 0.62
  })
  const geo = new THREE.PlaneGeometry(1, 1, v.nx - 1, v.nz - 1), p = geo.attributes.position, uv = geo.attributes.uv
  for (let j = 0, n = 0; j < v.nz; j++) for (let i = 0; i < v.nx; i++, n++) {
    const x = v.x0 + i * v.krok, z = v.z0 + j * v.krok
    p.setXYZ(n, x, teren(x, z) + 0.12, z)
    uv.setXY(n, (i + 0.5) / v.nx, (j + 0.5) / v.nz)
  }
  geo.computeBoundingSphere()
  const m = new THREE.Mesh(geo, mapovy({ map }))
  m.renderOrder = 4
  m.userData.pruchozi = true
  vrstvaPodlazi(cil, 'venku').add(m)
}

// ─────────────── rozvody ───────────────
export const ROZVODY: Record<DruhRozvodu, { nazev: string; ikona: string; barva: string; prumer: number }> = {
  topeni: { nazev: 'Topení', ikona: '♨️', barva: '#d6453e', prumer: 0.022 },
  voda: { nazev: 'Voda', ikona: '🚰', barva: '#3e7fd6', prumer: 0.028 },
  kanalizace: { nazev: 'Kanalizace', ikona: '🕳', barva: '#8a5a34', prumer: 0.11 },
  elektro: { nazev: 'Elektřina', ikona: '🔌', barva: '#e8b52e', prumer: 0.016 },
}
/** Trubky v barvě druhu; to, co je za zdí nebo pod zemí, prosvítá slaběji. */
export function postavRozvody(list: Rozvod[]) {
  const g = new THREE.Group()
  for (const r of list) {
    const d = ROZVODY[r.druh], body = r.body.map((b) => new THREE.Vector3(...b))
    if (!d || body.length < 2) continue
    const geos: THREE.BufferGeometry[] = [], pol = (r.prumer ?? d.prumer) / 2
    for (let i = 1; i < body.length; i++) {
      const L = body[i].distanceTo(body[i - 1])
      if (L < 1e-3) continue
      const v = new THREE.CylinderGeometry(pol, pol, L, 10)
      v.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), body[i].clone().sub(body[i - 1]).normalize()))
      const s = body[i].clone().add(body[i - 1]).multiplyScalar(0.5)
      geos.push(v.translate(s.x, s.y, s.z), new THREE.SphereGeometry(pol * 1.02, 10, 8).translate(...body[i].toArray()))
    }
    const barva = r.barva ?? d.barva
    for (const geo of geos) {
      const plny = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: barva, roughness: 0.5, emissive: barva, emissiveIntensity: 0.15 }))
      const skrz = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: barva, transparent: true, opacity: 0.32, depthTest: false, depthWrite: false }))
      skrz.renderOrder = 8
      for (const m of [plny, skrz]) {
        m.userData = { info: `${r.popis ?? d.nazev} – ⌀ ${Math.round(pol * 2000)} mm`, pruchozi: true, rozvod: r.druh }
        g.add(m)
      }
    }
  }
  return g
}
