// Skutečné okolí domu: terén, sousední domy, stromy a krajina do 14 km. Data generuje nastroje/okoli.ts z dat ČÚZK do public/okoli/.
// Tři soustředné pásy terénu se zvětšujícím se krokem; čtverec ±120 m kolem domu kreslí terén domu (stavba.ts) s texturou zem.jpg.
import * as THREE from 'three'
import type { Bod, Dum, StavbaOkoli } from './typy'
import type { Vyska } from './teren'

interface Pas { nazev: string; pul: number; krok: number; dira: number; n: number }
/** Obrys, zem, typ střechy (0 plochá, 1 sedlová podél u, 2 podél v, 3 valbová, 4 pultová), koeficienty výšky, [střed x, z, úhel u, půl délky, půl šířky], barva, obytný. */
type DataStavby = [number[][], number, number, number[], number[], string, number]
interface Data { zdroj: string; stred: Bod; azimut: number; pasy: Pas[]; stromu: number; domy: DataStavby[] }

export interface Okoli {
  /** Vzdálené pásy, domy a stromy (bez terénu ±pul0 kolem domu). */
  group: THREE.Group
  zdroj: string
  stred: Bod
  pul0: number
  /** Azimut osy −z, se kterým se okolí vygenerovalo. */
  azimut: number
  textura: THREE.Texture
  vyska: Vyska
  /** Postaví domy a stromy na výsledný terén (na pozemku platí výšky z dum.ts). */
  osad: (teren: Vyska) => void
}

/** Zapuštění okrajů pásů – zakryje spáry mezi sítěmi s různým krokem (m). */
const LEM: Record<string, number> = { a: 3, b: 25, c: 60 }
const url = (s: string) => `${import.meta.env.BASE_URL}okoli/${s}`

/** Načte vygenerované okolí; null = projekt ho nemá. */
export async function nactiOkoli(): Promise<Okoli | null> {
  if (!import.meta.env.DEV && !__OKOLI__) return null
  const r = await fetch(url('okoli.json')).catch(() => null)
  if (!r?.ok || !r.headers.get('content-type')?.includes('json')) return null // vývojový server vrací místo chybějícího souboru index.html
  const data = (await r.json()) as Data
  const cisla = new Int16Array(await (await fetch(url('okoli.bin'))).arrayBuffer())
  const [SX, SZ] = data.stred
  let od = 0
  const site = data.pasy.map((p) => ({ ...p, h: cisla.subarray(od, (od += p.n * p.n)) }))
  const stromy = cisla.subarray(od, od + data.stromu * 4)
  const vyska: Vyska = (x, z) => {
    const d = Math.max(Math.abs(x - SX), Math.abs(z - SZ))
    const p = site.find((q) => d <= q.pul) ?? site[site.length - 1], m = p.n - 1.001
    const u = Math.min(m, Math.max(0, (x - SX + p.pul) / p.krok)), v = Math.min(m, Math.max(0, (z - SZ + p.pul) / p.krok))
    const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = j * p.n + i
    return ((p.h[k] * (1 - f) + p.h[k + 1] * f) * (1 - g) + (p.h[k + p.n] * (1 - f) + p.h[k + p.n + 1] * f) * g) / 20
  }
  const loader = new THREE.TextureLoader()
  const textura = (s: string) => {
    const t = loader.load(url(s))
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
  const group = new THREE.Group(), stavby = new THREE.Group()
  group.add(stavby)
  for (const p of site) if (p.dira) group.add(pas(p, p.h, SX, SZ, textura(`krajina-${p.nazev}.jpg`)))

  const osad = (teren: Vyska) => {
    uvolni(stavby)
    // domy po čtvercích 250 m: mimo záběr se nekreslí a kolize při chůzi jsou rychlé
    const davky = new Map<string, Davka>()
    data.domy.forEach((d, i) => {
      const [sx, sz] = d[4], blizko = Math.hypot(sx - SX, sz - SZ) < 220, klic = blizko ? 'blizko' : `${Math.floor(sx / 250)}:${Math.floor(sz / 250)}`
      if (!davky.has(klic)) davky.set(klic, new Davka())
      const zed = d[6] ? FASADY[(i * 5 + 1) % FASADY.length] : '#c9c3b6'
      stavba(d, zed, teren, davky.get(klic)!, d[6] && blizko ? { podlazi: 99, vyskaPodlazi: 2.8, roztec: 2.9, sirka: 1.2, vyska: 1.35, parapet: 1.25 } : null, d[6] ? 0.45 : 0.2)
    })
    for (const [k, d] of davky) stavby.add(...d.meshe(k === 'blizko'))
    const listnate = new Map<string, number[][]>(), jehlicnate = new Map<string, number[][]>()
    for (let i = 0; i < stromy.length; i += 4) {
      const x = stromy[i] / 20 + SX, z = stromy[i + 1] / 20 + SZ, r = stromy[i + 3] / 20
      const m = r < 0 ? jehlicnate : listnate, klic = `${Math.floor(x / 500)}:${Math.floor(z / 500)}`
      if (!m.has(klic)) m.set(klic, [])
      m.get(klic)!.push([x, z, stromy[i + 2] / 20, Math.abs(r)])
    }
    for (const k of listnate.values()) stavby.add(postavStromy(k, false, teren))
    for (const k of jehlicnate.values()) stavby.add(postavStromy(k, true, teren))
  }
  return { group, zdroj: data.zdroj, stred: data.stred, pul0: site[0].pul, azimut: data.azimut, textura: textura('zem.jpg'), vyska, osad }
}

export function uvolni(g: THREE.Group) {
  g.traverse((o) => {
    ;(o as THREE.Mesh).geometry?.dispose()
    if (o instanceof THREE.InstancedMesh) o.dispose()
  })
  g.clear()
}

function pas({ n, krok, pul, dira, nazev }: Pas, h: Int16Array, SX: number, SZ: number, map: THREE.Texture) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  const bod = (i: number, j: number, dolu = 0) => {
    pos.push(SX - pul + i * krok, h[j * n + i] / 20 - dolu, SZ - pul + j * krok)
    uv.push(i / (n - 1), 1 - j / (n - 1))
    return pos.length / 3 - 1
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) bod(i, j)
  const a = (pul - dira) / krok, b = (pul + dira) / krok
  for (let j = 1; j < n; j++)
    for (let i = 1; i < n; i++) {
      if (i > a && i <= b && j > a && j <= b) continue
      const k = j * n + i
      idx.push(k - n - 1, k - 1, k - n, k - n, k - 1, k)
    }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals() // jen z povrchu; svislý lem až potom, aby neztmavil okraje
  const nor = Array.from(geo.attributes.normal.array)
  for (const [o0, o1] of [[a, b], [0, n - 1]]) {
    const hrany: [number, number][] = []
    for (let i = o0; i < o1; i++) hrany.push([i, o0])
    for (let j = o0; j < o1; j++) hrany.push([o1, j])
    for (let i = o1; i > o0; i--) hrany.push([i, o1])
    for (let j = o1; j > o0; j--) hrany.push([o0, j])
    hrany.forEach(([i, j], t) => {
      const [i2, j2] = hrany[(t + 1) % hrany.length], k1 = j * n + i, k2 = j2 * n + i2
      const d1 = bod(i, j, LEM[nazev] ?? 20), d2 = bod(i2, j2, LEM[nazev] ?? 20)
      for (const k of [k1, k2]) nor.push(nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2])
      idx.push(k1, k2, d1, k2, d2, d1, k1, d1, k2, k2, d1, d2)
    })
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 1 }))
  m.userData.teren = true
  return m
}

// ─────────────── stavby ───────────────
const FASADY = ['#e9e4d8', '#e6d9bd', '#dfe0dc', '#e8cfae', '#d9d2c4', '#efe9dc', '#d8c3a5', '#cfd6cf']
const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra })
const M = {
  zdi: std('#ffffff', { vertexColors: true, side: THREE.DoubleSide }),
  strechy: std('#ffffff', { vertexColors: true, side: THREE.DoubleSide }),
  okna: std('#4d5a66', { roughness: 0.25, metalness: 0.1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  ramy: std('#f1efea', { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
  listi: std('#ffffff', { flatShading: true }),
}
type B3 = [number, number, number]
class Sit {
  pos: number[] = []
  bar: number[] = []
  tri(a: B3, b: B3, c: B3, f?: THREE.Color) {
    this.pos.push(...a, ...b, ...c)
    if (f) for (let i = 0; i < 3; i++) this.bar.push(f.r, f.g, f.b)
  }
  ctyr(a: B3, b: B3, c: B3, d: B3, f?: THREE.Color) {
    this.tri(a, b, c, f)
    this.tri(a, c, d, f)
  }
  mesh(mat: THREE.Material, stin: boolean) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    if (this.bar.length) geo.setAttribute('color', new THREE.Float32BufferAttribute(this.bar, 3))
    geo.computeVertexNormals()
    const m = new THREE.Mesh(geo, mat)
    m.castShadow = m.receiveShadow = stin
    return m
  }
}
class Davka {
  zdi = new Sit()
  strechy = new Sit()
  okna = new Sit()
  ramy = new Sit()
  meshe(stin: boolean) {
    const out = [this.zdi.mesh(M.zdi, stin), this.strechy.mesh(M.strechy, stin)]
    for (const [s, m] of [[this.ramy, M.ramy], [this.okna, M.okna]] as const) if (s.pos.length) {
      const o = s.mesh(m, false)
      o.userData.pruchozi = true // leží na zdi, do kolizí stačí zeď
      out.push(o)
    }
    return out
  }
}

const lerp = (a: Bod, b: Bod, t: number): Bod => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
function strechaVyska([, , typ, [k0, k1, k2], [sx, sz, uh, a, b]]: DataStavby, x: number, z: number) {
  const c = Math.cos(uh), s = Math.sin(uh), u = (x - sx) * c + (z - sz) * s, v = -(x - sx) * s + (z - sz) * c
  switch (typ) {
    case 1: return k0 + k1 * (b - Math.abs(v))
    case 2: return k0 + k1 * (a - Math.abs(u))
    case 3: return k0 + k1 * Math.min(a - Math.abs(u), b - Math.abs(v))
    case 4: return k0 + k1 * u + k2 * v
    default: return k0
  }
}
type Primka = [number, number, number]
/** Přímky zlomu střechy (hřeben, nároží) n·p = q, které obrys dělí na rovinné části. */
function zlomy([, , typ, , [sx, sz, uh, a, b]]: DataStavby): Primka[] {
  const c = Math.cos(uh), s = Math.sin(uh)
  const p = (nu: number, nv: number, q: number): Primka => {
    const nx = nu * c - nv * s, nz = nu * s + nv * c
    return [nx, nz, q + nx * sx + nz * sz]
  }
  if (typ === 1) return [p(0, 1, 0)]
  if (typ === 2) return [p(1, 0, 0)]
  if (typ === 3) return [p(0, 1, 0), p(1, 0, 0), p(1, -1, a - b), p(1, 1, a - b), p(-1, 1, a - b), p(-1, -1, a - b)]
  return []
}
function rozdel(tri: Bod[][], [nx, nz, q]: Primka): Bod[][] {
  const out: Bod[][] = []
  for (const t of tri) {
    const h = t.map(([x, z]) => nx * x + nz * z - q)
    if (h.every((v) => v > -1e-6) || h.every((v) => v < 1e-6)) {
      out.push(t)
      continue
    }
    for (const zn of [1, -1]) {
      const p: Bod[] = []
      for (let i = 0; i < 3; i++) {
        const j = (i + 1) % 3
        if (h[i] * zn >= 0) p.push(t[i])
        if (h[i] * h[j] < 0) p.push(lerp(t[i], t[j], h[i] / (h[i] - h[j])))
      }
      for (let i = 2; i < p.length; i++) out.push([p[0], p[i - 1], p[i]])
    }
  }
  return out
}
/** Obrys odsazený ven o `o` (přesah střechy); čeká kladnou orientaci. */
const odsad = (R: Bod[], o: number): Bod[] =>
  R.map((p, i) => {
    const a = R[(i + R.length - 1) % R.length], b = R[(i + 1) % R.length]
    const e1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, e2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1
    const m = [(p[1] - a[1]) / e1 + (b[1] - p[1]) / e2, -(p[0] - a[0]) / e1 - (b[0] - p[0]) / e2]
    const k = o / Math.max(0.5, (m[0] * m[0] + m[1] * m[1]) / 2)
    return [p[0] + m[0] * k, p[1] + m[1] * k]
  })
const kladny = (R: Bod[]) => (R.reduce((s, p, i) => s + p[0] * R[(i + 1) % R.length][1] - R[(i + 1) % R.length][0] * p[1], 0) < 0 ? [...R].reverse() : R)

type Okna = Required<NonNullable<StavbaOkoli['okna']>>
function stavba(d: DataStavby, zed: string, teren: Vyska, D: Davka, okna: Okna | null, presah: number) {
  const R = kladny(d[0] as Bod[]), fasada = new THREE.Color(zed), kryt = new THREE.Color(d[5]), L = zlomy(d)
  const pata = Math.min(d[1], ...R.map(([x, z]) => teren(x, z))) - 0.3
  /** Úseky hrany mezi zlomy střechy (kvůli štítům). */
  const useky = (a: Bod, b: Bod) => {
    const t = [0, 1]
    for (const [nx, nz, q] of L) {
      const h0 = nx * a[0] + nz * a[1] - q, h1 = nx * b[0] + nz * b[1] - q
      if (h0 * h1 < 0) t.push(h0 / (h0 - h1))
    }
    t.sort((p, q) => p - q)
    return t.slice(1).map((q, j): [Bod, Bod] => [lerp(a, b, t[j]), lerp(a, b, q)])
  }
  R.forEach((a, k) => {
    const b = R[(k + 1) % R.length]
    for (const [p, r] of useky(a, b)) D.zdi.ctyr([p[0], pata, p[1]], [p[0], strechaVyska(d, ...p), p[1]], [r[0], strechaVyska(d, ...r), r[1]], [r[0], pata, r[1]], fasada)
    if (!okna) return
    const delka = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor((delka - 0.8) / okna.roztec)
    const ux = (b[0] - a[0]) / delka, uz = (b[1] - a[1]) / delka
    for (let o = 0; o < n; o++) {
      const s = (delka * (o + 0.5)) / n, mx = a[0] + ux * s, mz = a[1] + uz * s, w = okna.sirka / 2
      const strop = Math.min(strechaVyska(d, mx - ux * w, mz - uz * w), strechaVyska(d, mx + ux * w, mz + uz * w))
      for (let q = 0, y = d[1] + okna.parapet; q < okna.podlazi && y + okna.vyska + 0.25 < strop; q++, y += okna.vyskaPodlazi) {
        // okno zapuštěné pod svahem terénu se nekreslí
        if (y < teren(mx, mz) + 0.2) continue
        const obd = (cil: Sit, w: number, y0: number, y1: number) => cil.ctyr([mx - ux * w, y0, mz - uz * w], [mx - ux * w, y1, mz - uz * w], [mx + ux * w, y1, mz + uz * w], [mx + ux * w, y0, mz + uz * w])
        obd(D.ramy, w + 0.08, y - 0.08, y + okna.vyska + 0.08)
        obd(D.okna, w, y, y + okna.vyska)
      }
    }
  })
  const S = odsad(R, presah)
  let tri: Bod[][] = THREE.ShapeUtils.triangulateShape(S.map(([x, z]) => new THREE.Vector2(x, z)), []).map((f) => f.map((q) => S[q]))
  for (const l of L) tri = rozdel(tri, l)
  const bod = ([x, z]: Bod, o = 0): B3 => [x, strechaVyska(d, x, z) + 0.14 + o, z]
  for (const [a, b, c] of tri) {
    if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0) D.strechy.tri(bod(a), bod(b), bod(c), kryt)
    else D.strechy.tri(bod(a), bod(c), bod(b), kryt)
  }
  const celo = kryt.clone().multiplyScalar(0.75)
  S.forEach((a, k) => {
    for (const [p, r] of useky(a, S[(k + 1) % S.length])) D.strechy.ctyr(bod(p, -0.18), bod(p), bod(r), bod(r, -0.18), celo)
  })
}

/** Ručně vymodelované stavby z dum.ts (`okoli.stavby`). */
export function postavStavbyOkoli(d: Dum, teren: Vyska): THREE.Group {
  const g = new THREE.Group()
  for (const s of d.okoli?.stavby ?? []) {
    let L = 0, uh = 0
    s.obrys.forEach((a, i) => {
      const b = s.obrys[(i + 1) % s.obrys.length], l = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (l > L) (L = l), (uh = Math.atan2(b[1] - a[1], b[0] - a[0]))
    })
    const c = Math.cos(uh), n = Math.sin(uh), U = s.obrys.map(([x, z]) => x * c + z * n), V = s.obrys.map(([x, z]) => -x * n + z * c)
    const [u0, u1, v0, v1] = [Math.min(...U), Math.max(...U), Math.min(...V), Math.max(...V)], su = (u0 + u1) / 2, sv = (v0 + v1) / 2
    const stred: Bod = [su * c - sv * n, su * n + sv * c], pata = s.pata ?? teren(...stred)
    const typ = { plocha: 0, sedlova: 1, valbova: 3 }[s.strecha ?? 'plocha']
    const D = new Davka()
    stavba([s.obrys, pata, typ, [pata + s.vyska, typ ? Math.tan(((s.sklon ?? 35) * Math.PI) / 180) : 0, 0], [...stred, uh, (u1 - u0) / 2, (v1 - v0) / 2], s.barvaStrechy ?? (typ ? '#8a4b38' : '#77787a'), 1], s.barva ?? '#e9e4d8', teren, D,
      s.okna ? { vyskaPodlazi: 3.2, roztec: 3, sirka: 1.4, vyska: 1.6, parapet: 0.9, ...s.okna } : null, typ ? 0.45 : 0.1)
    for (const m of D.meshe(true)) {
      m.userData.info = s.popis ?? 'Stavba v okolí'
      g.add(m)
    }
  }
  return g
}

// ─────────────── stromy ───────────────
const SEDOZELENA = new THREE.Color('#93a07c')
const ZELENE = ['#4e7d3a', '#5f8f45', '#3f6b35', '#6d9a4f']
function postavStromy(kusy: number[][], jehlicnate: boolean, teren: Vyska) {
  const im = new THREE.InstancedMesh(jehlicnate ? new THREE.ConeGeometry(1, 2, 6) : new THREE.IcosahedronGeometry(1, 1), M.listi, kusy.length)
  const o = new THREE.Object3D(), barva = new THREE.Color()
  kusy.forEach(([x, z, h, r], i) => {
    const dole = h * (jehlicnate ? 0.08 : 0.12)
    o.position.set(x, teren(x, z) + (h + dole) / 2, z)
    o.rotation.set(0, (i * 2.4) % 6.28, 0)
    o.scale.set(r, (h - dole) / 2, r)
    o.updateMatrix()
    im.setMatrixAt(i, o.matrix)
    im.setColorAt(i, barva.set(jehlicnate ? '#5f7a58' : ZELENE[i % 4]).lerp(SEDOZELENA, 0.3).multiplyScalar(0.88 + ((i * 7) % 10) / 35))
  })
  im.computeBoundingSphere()
  im.userData.pruchozi = true
  return im
}
