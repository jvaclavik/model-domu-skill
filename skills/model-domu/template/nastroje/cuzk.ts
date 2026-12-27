// Společné pro nastroje/okoli.ts: stahování otevřených dat ČÚZK (CC BY 4.0), zobrazení ETRS89 / UTM 33N a práce s rastry.
import fs from 'node:fs'
import path from 'node:path'
import { createCanvas, loadImage } from '@napi-rs/canvas'

export type Bod = [number, number]
const AGS = 'https://ags.cuzk.cz/'

// ─────────────── zeměpisné souřadnice ↔ mapa (EPSG:25833, metry na východ a na sever) ───────────────
export function naMapu(lat: number, lon: number): Bod {
  const rad = Math.PI / 180, a = 6378137, f = 1 / 298.257222101, n = f / (2 - f), k0 = 0.9996
  const A = (a / (1 + n)) * (1 + n ** 2 / 4 + n ** 4 / 64)
  const al = [n / 2 - (2 / 3) * n ** 2 + (5 / 16) * n ** 3, (13 / 48) * n ** 2 - (3 / 5) * n ** 3, (61 / 240) * n ** 3]
  const e = (2 * Math.sqrt(n)) / (1 + n), s = Math.sin(lat * rad), l = (lon - 15) * rad
  const t = Math.sinh(Math.atanh(s) - e * Math.atanh(e * s))
  const xi = Math.atan2(t, Math.cos(l)), eta = Math.atanh(Math.sin(l) / Math.sqrt(1 + t * t))
  let E = eta, N = xi
  al.forEach((q, j) => {
    const m = 2 * (j + 1)
    E += q * Math.cos(m * xi) * Math.sinh(m * eta)
    N += q * Math.sin(m * xi) * Math.cosh(m * eta)
  })
  return [500000 + k0 * A * E, k0 * A * N]
}
/** O kolik stupňů (po směru hodin) se skutečný sever odklání od svislice mapové sítě. */
export function severSite(lat: number, lon: number) {
  const a = naMapu(lat, lon), b = naMapu(lat + 0.001, lon)
  return (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI
}

// ─────────────── stahování (nejvýš 4 dotazy najednou, výsledky v mezipaměti) ───────────────
let bezi = 0
const fronta: (() => void)[] = []
async function vRade<T>(f: () => Promise<T>): Promise<T> {
  if (bezi >= 4) await new Promise<void>((r) => fronta.push(r))
  bezi++
  try {
    return await f()
  } finally {
    bezi--
    fronta.shift()?.()
  }
}

export class Cuzk {
  constructor(private slozka: string) {
    fs.mkdirSync(slozka, { recursive: true })
  }
  private async stahni(soubor: string, sluzba: string, par: Record<string, string | number>, platny: (b: Buffer) => boolean): Promise<Buffer> {
    const cil = path.join(this.slozka, soubor)
    if (fs.existsSync(cil)) {
      const b = fs.readFileSync(cil)
      if (platny(b)) return b
    }
    return vRade(async () => {
      let chyba = ''
      for (let pokus = 0; pokus < 3; pokus++) {
        try {
          const u = new URLSearchParams(Object.entries(par).map(([k, v]) => [k, String(v)]))
          const r = await fetch(`${AGS}${sluzba}?${u}`, { signal: AbortSignal.timeout(90000) })
          const b = Buffer.from(await r.arrayBuffer())
          if (r.ok && platny(b)) {
            fs.writeFileSync(cil, b)
            return b
          }
          chyba = `HTTP ${r.status}, ${b.length} B: ${b.subarray(0, 120).toString('utf8').replace(/[^\x20-\x7e]+/g, ' ')}`
        } catch (e) {
          chyba = `${(e as Error).message} ${(e as { cause?: Error }).cause?.message ?? ''}`
        }
        await new Promise((r) => setTimeout(r, 1500 * (pokus + 1)))
      }
      throw new Error(`ČÚZK neodpovídá správně (${soubor}): ${chyba}`)
    })
  }
  private vyrez = (x0: number, y0: number, x1: number, y1: number) => ({ bbox: `${x0},${y0},${x1},${y1}`, bboxSR: 25833, imageSR: 25833, f: 'image' })

  /** Výškový rastr n × n bodů ve čtverci ± pol kolem středu; po dlaždicích, server velké soubory usekává. Mimo ČR NaN. */
  async vysky(sluzba: 'dmr5g' | 'dmp', st: Bod, pol: number, n: number, dil = 700): Promise<Rastr> {
    const out = new Float32Array(n * n), m = (2 * pol) / n, k = Math.ceil(n / dil)
    const ulohy: Promise<void>[] = []
    for (let i = 0; i < k; i++)
      for (let j = 0; j < k; j++)
        ulohy.push((async () => {
          const a = i * dil, b = j * dil, w = Math.min(n, a + dil) - a, h = Math.min(n, b + dil) - b
          const buf = await this.stahni(`${sluzba}_${pol}_${n}_${i}_${j}.bsq`, `arcgis2/rest/services/${sluzba}/ImageServer/exportImage`, {
            size: `${w},${h}`, format: 'bsq', pixelType: 'F32', interpolation: 'RSP_BilinearInterpolation',
            ...this.vyrez(st[0] - pol + a * m, st[1] + pol - (b + h) * m, st[0] - pol + (a + w) * m, st[1] + pol - b * m),
          }, (x) => x.length >= w * h * 4)
          for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++) {
              const v = buf.readFloatLE((y * w + x) * 4)
              out[(b + y) * n + a + x] = v > 50 && v < 1700 ? v : NaN // v ČR 115–1603 m n. m.
            }
        })())
    await Promise.all(ulohy)
    return new Rastr(out, n, 1, st, pol)
  }

  async foto(st: Bod, pol: number, n: number): Promise<Rastr> {
    const buf = await this.stahni(`orto_${pol}_${n}.jpg`, 'arcgis1/rest/services/ORTOFOTO/MapServer/export', {
      size: `${n},${n}`, format: 'jpg', ...this.vyrez(st[0] - pol, st[1] - pol, st[0] + pol, st[1] + pol),
    }, (b) => b.length > 1000 && b[0] === 0xff && b[1] === 0xd8 && b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9)
    const c = createCanvas(n, n), x = c.getContext('2d')
    x.drawImage(await loadImage(buf), 0, 0, n, n)
    const d = x.getImageData(0, 0, n, n).data, out = new Float32Array(n * n * 3)
    for (let i = 0, j = 0; i < d.length; i += 4) {
      out[j++] = d[i]
      out[j++] = d[i + 1]
      out[j++] = d[i + 2]
    }
    return new Rastr(out, n, 3, st, pol)
  }

  /** Prvky katastru RÚIAN (3 = stavební objekty, 5 = parcely) ve čtverci ± pol. */
  async ruian(vrstva: 3 | 5, st: Bod, pol: number, dil = 340, filtr?: { nazev: string; where: string; tolerance: number }): Promise<Prvek[]> {
    dil = Math.min(dil, 2 * pol)
    const k = Math.ceil((2 * pol) / dil), vse = new Map<number, Prvek>()
    const jedna = async (x: number, y: number, d: number, jm: string): Promise<Prvek[]> => {
      const j = JSON.parse((await this.stahni(`ruian${vrstva}${filtr?.nazev ?? ''}_${pol}_${jm}.json`, `arcgis/rest/services/RUIAN/MapServer/${vrstva}/query`, {
        f: 'json', geometry: `${x},${y},${x + d},${y + d}`, geometryType: 'esriGeometryEnvelope', inSR: 25833, outSR: 25833,
        spatialRel: 'esriSpatialRelIntersects', outFields: '*', returnGeometry: 'true',
        ...(filtr && { where: filtr.where, maxAllowableOffset: filtr.tolerance }),
      }, (b) => b.includes('"features"'))).toString('utf8'))
      // víc než 1000 prvků server uřízne → rozdělit na čtvrtiny
      if (!j.exceededTransferLimit) return j.features
      const p = d / 2
      return (await Promise.all([[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => jedna(x + a * p, y + b * p, p, `${jm}_${a}${b}`)))).flat()
    }
    const ulohy: Promise<Prvek[]>[] = []
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) ulohy.push(jedna(st[0] - pol + i * dil, st[1] - pol + j * dil, dil, `${i}_${j}`))
    for (const f of (await Promise.all(ulohy)).flat()) if (f.geometry?.rings?.length) vse.set(f.attributes.objectid, f)
    return [...vse.values()]
  }
  /** Vodní plochy podle katastru (druh pozemku 11, bez zamokřených ploch) větší než minM2. */
  voda = (st: Bod, pol: number, minM2: number, tolerance: number) =>
    this.ruian(5, st, pol, 2 * pol, { nazev: 'voda', where: `druhpozemkukod=11 AND vymeraparcely>${minM2} AND (zpusobyvyuzitipozemku IS NULL OR zpusobyvyuzitipozemku<>11)`, tolerance })
}
export interface Prvek { attributes: Record<string, number> & { cisloparcely?: string }; geometry: { rings: number[][][] } }
export const okruhMapy = (f: Prvek): Bod[] => f.geometry.rings[0].slice(0, -1).map((b) => [b[0], b[1]])

// ─────────────── rastry ───────────────
/** Čtvercový rastr; pokud má střed a poloměr, umí hodnotu v bodě mapy (bilineárně). */
export class Rastr {
  constructor(public d: Float32Array, public n: number, public ch = 1, public st: Bod = [0, 0], public pol = 0) {}
  get krok() {
    return (2 * this.pol) / this.n
  }
  v(E: number, N: number, c = 0) {
    const { n, ch, d } = this, m = n - 1.001
    const u = Math.min(m, Math.max(0, (E - this.st[0] + this.pol) / this.krok - 0.5)), w = Math.min(m, Math.max(0, (this.st[1] + this.pol - N) / this.krok - 0.5))
    const i = Math.floor(u), j = Math.floor(w), f = u - i, g = w - j, k = (j * n + i) * ch + c, r = n * ch
    return (d[k] * (1 - f) + d[k + ch] * f) * (1 - g) + (d[k + r] * (1 - f) + d[k + r + ch] * f) * g
  }
  mapa(f: (v: number, i: number) => number) {
    return new Rastr(this.d.map(f), this.n, this.ch, this.st, this.pol)
  }
  /** Přibližný gauss: opakovaný klouzavý průměr s poloměrem r buněk. */
  rozmaz(r: number, opak = 3) {
    return new Rastr(rozmaz(this.d, this.n, this.ch, r, opak), this.n, this.ch, this.st, this.pol)
  }
  /** Díry (za státní hranicí) dopočítá z okolí, ať krajina plynule pokračuje. */
  zaplnDiry() {
    if (!this.d.some(Number.isNaN)) return this
    if (this.d.every(Number.isNaN)) throw new Error('Pro tohle místo nemá ČÚZK výšková data – leží dům v Česku?')
    const w0 = this.d.map((v) => (Number.isNaN(v) ? 0 : 1)), h0 = this.d.map((v) => (Number.isNaN(v) ? 0 : v)), out = this.d.slice()
    for (const r of [2, 8, 30, 120, 400]) {
      if (r * 2 >= this.n) break
      const w = rozmaz(w0, this.n, 1, r, 2), h = rozmaz(h0, this.n, 1, r, 2)
      for (let i = 0; i < out.length; i++) if (Number.isNaN(out[i]) && w[i] > 0.02) out[i] = h[i] / w[i]
    }
    let s = 0, p = 0
    for (let i = 0; i < out.length; i++) if (w0[i]) (s += h0[i]), p++
    for (let i = 0; i < out.length; i++) if (Number.isNaN(out[i])) out[i] = s / p
    this.d = out
    return this
  }
}

export function rozmaz(a: ArrayLike<number>, n: number, ch: number, r: number, opak = 3): Float32Array {
  let zdroj = Float32Array.from(a), cil = new Float32Array(zdroj.length)
  const w = 2 * r + 1
  for (let o = 0; o < opak; o++)
    for (const [krok, radek] of [[ch, n * ch], [n * ch, ch]]) {
      for (let j = 0; j < n; j++)
        for (let c = 0; c < ch; c++) {
          const z = j * radek + c
          let s = 0
          for (let i = -r; i <= r; i++) s += zdroj[z + Math.min(n - 1, Math.max(0, i)) * krok]
          for (let i = 0; i < n; i++) {
            cil[z + i * krok] = s / w
            s += zdroj[z + Math.min(n - 1, i + r + 1) * krok] - zdroj[z + Math.max(0, i - r) * krok]
          }
        }
      ;[zdroj, cil] = [cil, zdroj]
    }
  return zdroj
}
/** Zvětší masku o r buněk na každou stranu. */
export const nafoukni = (m: ArrayLike<number>, n: number, r: number) => Uint8Array.from(rozmaz(m, n, 1, r, 1), (v) => (v > 1e-4 ? 1 : 0))

export function vnitrek(R: Bod[], x: number, z: number) {
  let v = false
  for (let i = 0, j = R.length - 1; i < R.length; j = i++) if (R[i][1] > z !== R[j][1] > z && x < ((R[j][0] - R[i][0]) * (z - R[i][1])) / (R[j][1] - R[i][1]) + R[i][0]) v = !v
  return v
}
export const obalkaBodu = (R: Bod[]) => [Math.min(...R.map((b) => b[0])), Math.min(...R.map((b) => b[1])), Math.max(...R.map((b) => b[0])), Math.max(...R.map((b) => b[1]))]

/** Pravidelná mřížka n × n v souřadnicích modelu; buňka [i, j] má střed lo + (i + ½)·k. */
export class Mrizka {
  constructor(public lo: Bod, public k: number, public n: number) {}
  x = (i: number) => this.lo[0] + (i + 0.5) * this.k
  z = (j: number) => this.lo[1] + (j + 0.5) * this.k
  rastr(f: (x: number, z: number) => number) {
    const o = new Float32Array(this.n * this.n)
    for (let j = 0, q = 0; j < this.n; j++) for (let i = 0; i < this.n; i++) o[q++] = f(this.x(i), this.z(j))
    return o
  }
  maska(polys: Bod[][], m = new Uint8Array(this.n * this.n)) {
    for (const R of polys) this.uvnitr(R, (q) => (m[q] = 1))
    return m
  }
  uvnitr(R: Bod[], f: (q: number, x: number, z: number) => void) {
    const [x0, z0, x1, z1] = obalkaBodu(R), i = (v: number, a: 0 | 1) => Math.min(this.n, Math.max(0, Math.floor((v - this.lo[a]) / this.k)))
    for (let b = i(z0, 1); b < Math.min(this.n, i(z1, 1) + 1); b++)
      for (let a = i(x0, 0); a < Math.min(this.n, i(x1, 0) + 1); a++) if (vnitrek(R, this.x(a), this.z(b))) f(b * this.n + a, this.x(a), this.z(b))
  }
}

export function ulozJpg(d: Float32Array, n: number, soubor: string, kvalita = 80) {
  const c = createCanvas(n, n), x = c.getContext('2d'), im = x.createImageData(n, n)
  for (let i = 0, j = 0; i < im.data.length; i += 4) {
    for (let k = 0; k < 3; k++) im.data[i + k] = Math.min(255, Math.max(0, d[j++]))
    im.data[i + 3] = 255
  }
  x.putImageData(im, 0, 0)
  fs.mkdirSync(path.dirname(soubor), { recursive: true })
  fs.writeFileSync(soubor, c.toBuffer('image/jpeg', kvalita))
}
