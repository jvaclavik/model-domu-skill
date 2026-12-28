// Paleta materiálů. V datech domu se materiál zadává jménem ('omitka') nebo vlastní barvou ({ barva: '#c33' }).
// Textury jsou procedurální (kreslí se do plátna), takže projekt nepotřebuje žádné obrázky.
import * as THREE from 'three'
import type { Material } from './typy'
import { texDrevo, texKoberec, texSterka } from './textury'

type Tex = 'omitka' | 'drevo' | 'cihla' | 'sterka' | 'obklad' | 'taska' | 'dlazba' | 'dlazbaVenku' | 'strk' | 'trava' | 'plech' | 'koberec'
interface Def {
  barva: string
  drsnost?: number
  textura?: Tex
  /** velikost jednoho opakování textury v metrech [u, v] */
  dlazdice?: [number, number]
  kov?: number
  pruhledny?: number // opacity
}

/** Jména materiálů, která jdou použít v datech domu. */
export const MATERIALY: Record<string, Def> = {
  // stěny
  malba: { barva: '#f3f1ec', drsnost: 0.95 },
  zdivo: { barva: '#f3f1ec', drsnost: 0.95 },
  omitka: { barva: '#eeece6', textura: 'omitka', dlazdice: [0.8, 0.8] },
  omitkaSeda: { barva: '#a3a5a1', textura: 'omitka', dlazdice: [0.8, 0.8] },
  omitkaTmava: { barva: '#55585b', textura: 'omitka', dlazdice: [0.8, 0.8] },
  omitkaBila: { barva: '#f7f5f0', textura: 'omitka', dlazdice: [0.8, 0.8] },
  omitkaBezova: { barva: '#ddd0b8', textura: 'omitka', dlazdice: [0.8, 0.8] },
  sokl: { barva: '#6d6f70', textura: 'sterka', dlazdice: [1.6, 1.6] },
  cihla: { barva: '#b0613f', textura: 'cihla', dlazdice: [0.5, 0.5] },
  beton: { barva: '#a9a8a3', textura: 'sterka', dlazdice: [2, 2] },
  sterka: { barva: '#8c8d8a', textura: 'sterka', dlazdice: [1.6, 1.6] },
  obklad: { barva: '#9a7452', textura: 'obklad', dlazdice: [0.48, 1] },
  obkladSedy: { barva: '#a19e97', textura: 'obklad', dlazdice: [0.48, 1] },
  obkladTmavy: { barva: '#3e3b38', textura: 'obklad', dlazdice: [0.48, 1] },
  modrin: { barva: '#b98a5c', textura: 'obklad', dlazdice: [0.76, 1] },
  // podlahy
  drevo: { barva: '#cda97f', textura: 'drevo', dlazdice: [1.2, 0.3] },
  drevoTmave: { barva: '#8a6644', textura: 'drevo', dlazdice: [1.2, 0.3] },
  vinyl: { barva: '#c9b79c', textura: 'drevo', dlazdice: [1.2, 0.3] },
  dlazba: { barva: '#dcd8d0', textura: 'dlazba', dlazdice: [0.6, 0.6] },
  dlazbaTmava: { barva: '#77777a', textura: 'dlazba', dlazdice: [0.6, 0.6] },
  dlazbaVelka: { barva: '#b9b6ae', textura: 'dlazba', dlazdice: [1.2, 1.2] },
  koberec: { barva: '#b9b1a3', textura: 'koberec', dlazdice: [0.4, 0.4] },
  osb: { barva: '#c9a66b', textura: 'sterka', dlazdice: [1.2, 1.2] },
  // venku
  dlazbaVenku: { barva: '#aaa7a0', textura: 'dlazbaVenku', dlazdice: [0.8, 0.8] },
  paluby: { barva: '#9c7a58', textura: 'obklad', dlazdice: [0.48, 1] },
  strk: { barva: '#b8b3a9', textura: 'strk', dlazdice: [1, 1] },
  trava: { barva: '#7d9a58', textura: 'trava', dlazdice: [2, 2] },
  teren: { barva: '#879e5f', textura: 'trava', dlazdice: [3, 3] },
  hlina: { barva: '#5a4634', textura: 'strk', dlazdice: [1, 1] },
  asfalt: { barva: '#4b4c4e', textura: 'strk', dlazdice: [1.5, 1.5] },
  // střechy
  taska: { barva: '#9a4632', textura: 'taska', dlazdice: [0.3, 0.33] },
  taskaCerna: { barva: '#34363a', textura: 'taska', dlazdice: [0.3, 0.33] },
  taskaSeda: { barva: '#6c6e70', textura: 'taska', dlazdice: [0.3, 0.33] },
  plech: { barva: '#3d4044', textura: 'plech', dlazdice: [0.5, 1], kov: 0.4, drsnost: 0.55 },
  strechaPlocha: { barva: '#7f8182', textura: 'strk', dlazdice: [1, 1] },
  zelenaStrecha: { barva: '#6d7f45', textura: 'trava', dlazdice: [1.5, 1.5] },
  // výplně a doplňky
  ram: { barva: '#3b3e42', drsnost: 0.6 },
  dvere: { barva: '#ece9e2', drsnost: 0.7 },
  vstupniDvere: { barva: '#3b3e42', drsnost: 0.6 },
  parapet: { barva: '#f4f2ee', drsnost: 0.7 },
  ocel: { barva: '#3b3e42', kov: 0.5, drsnost: 0.5 },
  nerez: { barva: '#c9ccd0', kov: 0.8, drsnost: 0.3 },
  sklo: { barva: '#a9c8d8', pruhledny: 0.25, drsnost: 0.05 },
  skloZabradli: { barva: '#cfe3ea', pruhledny: 0.18, drsnost: 0.05 },
  garaz: { barva: '#d9d8d4', drsnost: 0.6 },
}

// ─────────────── procedurální textury (světlé, násobí se barvou materiálu) ───────────────
function nahoda(seed: number) {
  let x = seed
  return () => ((x = (x * 16807) % 2147483647) - 1) / 2147483646
}
function platno(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
function naTexturu(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
const sum = (g: CanvasRenderingContext2D, w: number, h: number, n: number, r: () => number, alfa: number, svetly = false) => {
  for (let i = 0; i < n; i++) {
    const v = svetly ? 255 : 0
    g.fillStyle = `rgba(${v},${v},${v},${alfa * r()})`
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2)
  }
}

const kresli: Record<Exclude<Tex, 'drevo' | 'sterka' | 'koberec'>, () => HTMLCanvasElement> = {
  // jemně točená omítka: drobné zrno, žádné skvrny
  omitka: () => {
    const c = platno(256, 256), g = c.getContext('2d')!, r = nahoda(29)
    g.fillStyle = '#fbfbfa'
    g.fillRect(0, 0, 256, 256)
    sum(g, 256, 256, 9000, r, 0.07)
    sum(g, 256, 256, 5000, r, 0.5, true)
    return c
  },
  // cihly 250 × 65 mm, spára 10 mm – dlaždice textury 0,5 × 0,5 m = 2 cihly × ~6,7 řad
  cihla: () => {
    const c = platno(256, 256), g = c.getContext('2d')!, r = nahoda(3)
    g.fillStyle = '#d8d4cc'
    g.fillRect(0, 0, 256, 256)
    const rad = 256 / 7
    for (let i = 0; i < 7; i++) {
      const off = i % 2 ? 64 : 0
      for (let j = -1; j < 3; j++) {
        const t = 0.82 + r() * 0.22
        g.fillStyle = `rgb(${255 * t},${245 * t},${235 * t})`
        g.fillRect(off + j * 128 + 3, i * rad + 3, 122, rad - 6)
      }
    }
    sum(g, 256, 256, 2500, r, 0.12)
    return c
  },
  // svislé lamely obkladu 48 mm s tmavou mezerou
  obklad: () => {
    const c = platno(256, 128), g = c.getContext('2d')!, r = nahoda(7)
    for (let i = 0; i < 8; i++) {
      const t = 0.88 + r() * 0.16
      g.fillStyle = `rgb(${255 * t},${255 * t},${255 * t})`
      g.fillRect(i * 32, 0, 26, 128)
      for (let k = 0; k < 5; k++) {
        g.fillStyle = `rgba(60,40,20,${0.05 + r() * 0.06})`
        g.fillRect(i * 32 + 2 + r() * 22, 0, 1 + r() * 1.5, 128)
      }
      g.fillStyle = '#3a332c'
      g.fillRect(i * 32 + 26, 0, 6, 128)
    }
    return c
  },
  // řady tašek: světlá plocha, tmavší spodní hrana každé řady a svislé spáry
  taska: () => {
    const c = platno(128, 128), g = c.getContext('2d')!, r = nahoda(11)
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 128, 128)
    const grad = g.createLinearGradient(0, 0, 0, 128)
    grad.addColorStop(0, 'rgba(0,0,0,0)')
    grad.addColorStop(0.8, 'rgba(0,0,0,0.12)')
    grad.addColorStop(1, 'rgba(0,0,0,0.45)')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
    g.fillStyle = 'rgba(0,0,0,0.35)'
    g.fillRect(0, 0, 2, 128)
    g.fillRect(64, 0, 2, 64)
    sum(g, 128, 128, 600, r, 0.1)
    return c
  },
  dlazba: () => {
    const c = platno(256, 256), g = c.getContext('2d')!, r = nahoda(5)
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 256, 256)
    sum(g, 256, 256, 3000, r, 0.05)
    g.fillStyle = 'rgba(0,0,0,0.28)'
    g.fillRect(0, 0, 256, 2)
    g.fillRect(0, 0, 2, 256)
    return c
  },
  // betonová dlažba 20 × 20 / 20 × 40 cm ve vazbě
  dlazbaVenku: () => {
    const c = platno(256, 256), g = c.getContext('2d')!, r = nahoda(13)
    g.fillStyle = '#5c5a56'
    g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const t = 0.82 + r() * 0.2
        g.fillStyle = `rgb(${255 * t},${252 * t},${246 * t})`
        if ((i + j) % 2) g.fillRect(j * 64 + 2, i * 64 + 2, 60, 60)
        else {
          g.fillRect(j * 64 + 2, i * 64 + 2, 28, 60)
          g.fillRect(j * 64 + 34, i * 64 + 2, 28, 60)
        }
      }
    sum(g, 256, 256, 2500, r, 0.1)
    return c
  },
  strk: () => {
    const c = platno(256, 256), g = c.getContext('2d')!, r = nahoda(17)
    g.fillStyle = '#e8e6e0'
    g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 1800; i++) {
      const t = 0.6 + r() * 0.45
      g.fillStyle = `rgb(${255 * t},${250 * t},${242 * t})`
      g.beginPath()
      g.ellipse(r() * 256, r() * 256, 1.5 + r() * 3, 1 + r() * 2.5, r() * 3, 0, Math.PI * 2)
      g.fill()
    }
    return c
  },
  trava: () => {
    const c = platno(256, 256), g = c.getContext('2d')!, r = nahoda(19)
    g.fillStyle = '#f2f2f2'
    g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 5000; i++) {
      const t = 0.7 + r() * 0.4
      g.fillStyle = `rgba(${255 * t},${255 * t},${230 * t},0.5)`
      g.fillRect(r() * 256, r() * 256, 1, 2 + r() * 4)
    }
    return c
  },
  // falcovaný plech: svislé drážky po 50 cm
  plech: () => {
    const c = platno(128, 64), g = c.getContext('2d')!
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 128, 64)
    g.fillStyle = 'rgba(0,0,0,0.35)'
    g.fillRect(0, 0, 3, 64)
    g.fillStyle = 'rgba(255,255,255,0.6)'
    g.fillRect(3, 0, 2, 64)
    return c
  },
}

const texCache = new Map<Tex, THREE.Texture>()
function textura(t: Tex): THREE.Texture {
  let x = texCache.get(t)
  if (x) return x
  if (t === 'drevo') x = texDrevo().map
  else if (t === 'sterka') x = texSterka().map
  else if (t === 'koberec') x = texKoberec().map
  else x = naTexturu(kresli[t]())
  texCache.set(t, x)
  return x
}

const cache = new Map<string, THREE.Material>()
let barvyDomu: { ram?: string; dvere?: string; vstupniDvere?: string } = {}
/** Barvy výplní z dat domu (rámy oken, dveře). Volá se před stavbou. */
export function nastavBarvy(b: typeof barvyDomu = {}) {
  if (JSON.stringify(b) === JSON.stringify(barvyDomu)) return
  barvyDomu = b
  for (const k of ['ram', 'dvere', 'vstupniDvere']) cache.delete(k)
}

/** Vrátí THREE materiál pro materiál z dat (sdílený – neměnit). */
export function mat(m: Material | undefined, vychozi = 'malba'): THREE.Material {
  const klic = m === undefined ? vychozi : typeof m === 'string' ? m : JSON.stringify(m)
  let x = cache.get(klic)
  if (x) return x
  let d: Def
  if (typeof m === 'object') d = { barva: m.barva, drsnost: m.drsnost, textura: m.textura, dlazdice: m.textura ? MATERIALY[{ drevo: 'drevo', cihla: 'cihla', sterka: 'sterka', obklad: 'obklad', taska: 'taska', dlazba: 'dlazba' }[m.textura]].dlazdice : undefined }
  else {
    const jmeno = m ?? vychozi
    d = MATERIALY[jmeno] ?? (console.warn(`Neznámý materiál „${jmeno}“ – použita malba`), MATERIALY.malba)
    const b = barvyDomu[jmeno as keyof typeof barvyDomu]
    if (b) d = { ...d, barva: b }
  }
  const p: THREE.MeshStandardMaterialParameters = { color: d.barva, roughness: d.drsnost ?? 0.9, metalness: d.kov ?? 0 }
  if (d.pruhledny !== undefined) Object.assign(p, { transparent: true, opacity: d.pruhledny, depthWrite: false, side: THREE.DoubleSide })
  if (d.textura) {
    const t = textura(d.textura).clone()
    const [du, dv] = d.dlazdice ?? [1, 1]
    t.repeat.set(1 / du, 1 / dv)
    t.needsUpdate = true
    p.map = t
  }
  x = new THREE.MeshStandardMaterial(p)
  x.userData.texturovany = !!d.textura
  cache.set(klic, x)
  return x
}

/**
 * UV souřadnice ve světových metrech: svislé plochy u = vodorovně podél plochy, v = výška;
 * vodorovné u = x, v = z (otocit = prohodit, např. pro tašky u hřebene ve směru z).
 * Textury pak navazují mezi kusy stěn a cihly leží vždy vodorovně.
 */
export function uvSvet(geo: THREE.BufferGeometry, otocit = false) {
  const pos = geo.attributes.position, nor = geo.attributes.normal
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i))
    let u: number, v: number
    if (ny > 0.7) [u, v] = otocit ? [z, x] : [x, z]
    else if (nz >= nx) [u, v] = [x, y]
    else [u, v] = [z, y]
    uv[i * 2] = u
    uv[i * 2 + 1] = v
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return geo
}
