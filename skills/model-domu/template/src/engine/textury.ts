// Procedurální textury interiéru (dřevo, látka, stěrka, koberec) a mapování UV v metrech.
// Textury jsou světlé (≈ bílá) a násobí se barvou materiálu – jedna textura tak poslouží více odstínům.
import * as THREE from 'three'

function nahoda(seed: number) {
  let x = seed
  return () => ((x = (x * 16807) % 2147483647) - 1) / 2147483646
}

/** Hladký šum 1D/2D (hodnotový, kosinová interpolace) – pro žíhání a mraky. */
function sumMrizka(n: number, r: () => number) {
  const v = Array.from({ length: n * n }, () => r())
  return (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y)
    const fx = x - xi, fy = y - yi
    const sx = (1 - Math.cos(fx * Math.PI)) / 2, sy = (1 - Math.cos(fy * Math.PI)) / 2
    const at = (i: number, j: number) => v[(((j % n) + n) % n) * n + (((i % n) + n) % n)]
    const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx
    const b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx
    return a + (b - a) * sy
  }
}

function platno(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function textura(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Zapsat pole jasů 0..1 (případně RGB) do plátna. */
function zapis(c: HTMLCanvasElement, f: (x: number, y: number) => number | [number, number, number]) {
  const g = c.getContext('2d')!
  const img = g.createImageData(c.width, c.height)
  const d = img.data
  if (!(d instanceof Uint8ClampedArray)) return c // mimo prohlížeč (testy v Node) – bez textury
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const v = f(x, y)
      const [r, gg, b] = typeof v === 'number' ? [v, v, v] : v
      const k = (y * c.width + x) * 4
      d[k] = Math.max(0, Math.min(255, r * 255))
      d[k + 1] = Math.max(0, Math.min(255, gg * 255))
      d[k + 2] = Math.max(0, Math.min(255, b * 255))
      d[k + 3] = 255
    }
  g.putImageData(img, 0, 0)
  return c
}

// Dlaždice textur v metrech (u × v) – musí odpovídat uvMetry().
export const DLAZDICE = { drevo: [1.2, 0.3], latka: [0.12, 0.12], sterka: [1.6, 1.6], koberec: [0.4, 0.4] } as const

const cache = new Map<string, { map: THREE.Texture; bump?: THREE.Texture; rough?: THREE.Texture }>()

/** Dub: žíhání podél u, jemné póry, občas „katedrála“ z tangenciálního řezu. */
export function texDrevo() {
  let t = cache.get('drevo')
  if (t) return t
  const W = 1024, H = 256
  const r = nahoda(11)
  const n = sumMrizka(64, r)
  const p = sumMrizka(256, r)
  // jas a drsnost: žíhání je o něco tmavší a lesklejší
  const jas = new Float32Array(W * H)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const u = x / W, v = y / H
      // letokruhy: vlnité pruhy podél u; mírně se vlní a místy tvoří oblouky
      const vlna = n(u * 6, v * 2) * 1.6 + n(u * 1.5 + 7, v * 0.7) * 3
      const kruhy = Math.sin((v * 30 + vlna + n(u * 0.7 + 40, v * 5) * 9) * Math.PI)
      const ostre = Math.pow(Math.abs(kruhy), 6)
      const por = p(x / 2.5, y * 1.4) // protáhlé póry
      const skvrny = n(u * 3 + 20, v * 3)
      jas[y * W + x] = 0.95 - ostre * 0.1 - (por > 0.84 ? (por - 0.84) * 0.7 : 0) - skvrny * 0.05
    }
  const c = zapis(platno(W, H), (x, y) => {
    const j = jas[y * W + x]
    return [j, j * 0.985, j * 0.965]
  })
  const cr = zapis(platno(W, H), (x, y) => 0.55 + (0.95 - jas[y * W + x]) * 1.4)
  t = { map: textura(c), rough: textura(cr, false) }
  cache.set('drevo', t)
  return t
}

/** Tkanina: plátnová vazba s nepravidelnou přízí a jemným melírem. */
export function texLatka() {
  let t = cache.get('latka')
  if (t) return t
  const S = 256 // 12 cm → ~0,5 mm/px, vazba 1,4 mm
  const r = nahoda(5)
  const n = sumMrizka(32, r)
  const nn = sumMrizka(128, r)
  const vyska = new Float32Array(S * S)
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const osnova = Math.sin((x / 3) * Math.PI) ** 2
      const utek = Math.sin((y / 3) * Math.PI) ** 2
      const nahoreOsnova = (Math.floor(x / 3) + Math.floor(y / 3)) % 2 === 0
      const v = nahoreOsnova ? osnova * 0.8 + utek * 0.2 : utek * 0.8 + osnova * 0.2
      vyska[y * S + x] = v * (0.75 + nn(x / 2, y / 8) * 0.5)
    }
  const c = zapis(platno(S, S), (x, y) => {
    const v = vyska[y * S + x]
    const mel = n(x / 8, y / 8)
    const j = 0.86 + v * 0.1 + mel * 0.06
    return j
  })
  const b = zapis(platno(S, S), (x, y) => vyska[y * S + x])
  t = { map: textura(c), bump: textura(b, false) }
  cache.set('latka', t)
  return t
}

/** Koberec: hustý vlas s jemnou smyčkou a měkkým mrakováním. */
export function texKoberec() {
  let t = cache.get('koberec')
  if (t) return t
  const S = 256
  const r = nahoda(9)
  const n = sumMrizka(16, r)
  const f = sumMrizka(256, r)
  const c = zapis(platno(S, S), (x, y) => 0.8 + f(x, y) * 0.18 + n(x / 16, y / 16) * 0.06 - (Math.sin(y * 0.9) > 0.92 ? 0.05 : 0))
  const b = zapis(platno(S, S), (x, y) => f(x * 1.3, y * 1.3))
  t = { map: textura(c), bump: textura(b, false) }
  cache.set('koberec', t)
  return t
}

/** Betonová stěrka: měkké mraky po hladítku, drobné póry. */
export function texSterka() {
  let t = cache.get('sterka')
  if (t) return t
  const S = 512
  const r = nahoda(21)
  const n = sumMrizka(8, r)
  const m = sumMrizka(32, r)
  const p = sumMrizka(512, r)
  const c = zapis(platno(S, S), (x, y) => {
    const mr = n(x / 64, y / 64) * 0.6 + m(x / 16, y / 16) * 0.4
    const por = p(x, y) > 0.93 ? 0.08 : 0
    return 0.84 + mr * 0.16 - por
  })
  const cr = zapis(platno(S, S), (x, y) => 0.75 + m(x / 16 + 3, y / 16) * 0.2)
  t = { map: textura(c), rough: textura(cr, false) }
  cache.set('sterka', t)
  return t
}

/**
 * UV v metrech promítnuté podle převažující osy normály (krabicové mapování),
 * osa u vždy podél delšího rozměru plochy – žíhání dřeva tak běží podél prkna i nohy.
 */
export function uvMetry(geo: THREE.BufferGeometry) {
  geo.computeBoundingBox()
  const bb = geo.boundingBox!
  const sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y, sz = bb.max.z - bb.min.z
  const pos = geo.attributes.position, nor = geo.attributes.normal
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i))
    let u: number, v: number
    if (ay >= ax && ay >= az) [u, v] = sx >= sz ? [x, z] : [z, x]
    else if (ax >= az) [u, v] = sz >= sy ? [z, y] : [y, z]
    else [u, v] = sx >= sy ? [x, y] : [y, x]
    uv[i * 2] = u
    uv[i * 2 + 1] = v
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return geo
}

/** Nastaví opakování textury tak, aby 1 jednotka UV = 1 m. */
export function vMetrech(t: THREE.Texture, [du, dv]: readonly [number, number]) {
  const k = t.clone()
  k.repeat.set(1 / du, 1 / dv)
  k.needsUpdate = true
  return k
}
