// Okolí domu z otevřených dat ČÚZK (CC BY 4.0) → public/okoli/: terén, sousední domy, stromy, město a krajina do 14 km.
// Funguje pro domy v Česku. Potřebuje síť (poprvé 3–6 minut, pak z mezipaměti pracovni/cuzk/).
//
//   npm run okoli -- --usazeni --poloha 49.12345,14.12345   jen najde dům v katastru, spočte přesný azimut a nakreslí kontrolní obrázek
//   npm run okoli -- --poloha 49.12345,14.12345             celé okolí
//   … --novostavba            dům v katastru ještě není: střed domu = poloha, natočení = poloha.azimutSeveru z dum.ts
//   … --parcely               vypíše hranice parcel u domu v souřadnicích modelu (pro teren.pozemek)
//   … --vyrez x,z,r           ortofoto a výšky staveb kolem bodu modelu (pro ruční model výrazné budovy)
//
// Bez --poloha se bere poloha z dum.ts (musí být přesná na dům, tj. 5 desetinných míst). Do výstupu se poloha nezapisuje.
// Server ČÚZK dostane jen mapový výřez – žádnou adresu ani jméno.
import fs from 'node:fs'
import path from 'node:path'
import { createCanvas } from '@napi-rs/canvas'
import { DUM } from '../src/dum/dum'
import { funkceTerenu, obrysDomu } from '../src/engine/teren'
import { Cuzk, Mrizka, Rastr, nafoukni, naMapu, obalkaBodu, okruhMapy, rozmaz, severSite, ulozJpg, vnitrek, type Bod, type Prvek } from './cuzk'

const arg = process.argv.slice(2)
const ma = (n: string) => arg.includes(n)
const cisla = (n: string) => (ma(n) ? (arg[arg.indexOf(n) + 1] ?? '').split(',').map(Number) : null)
const konec = (t: string): never => {
  console.error(t)
  process.exit(1)
}
const f1 = (v: number) => v.toFixed(1)
const VYSTUP = 'public/okoli', PRACOVNI = 'pracovni'

const poloha = cisla('--poloha') ?? (DUM.poloha ? [DUM.poloha.lat, DUM.poloha.lon] : [])
if (poloha.length !== 2 || poloha.some((v) => !Number.isFinite(v))) konec('Chybí poloha domu: --poloha 49.12345,14.12345')
const [lat, lon] = poloha
if (lat < 48.5 || lat > 51.1 || lon < 12 || lon > 18.9) konec('Poloha leží mimo Česko – data ČÚZK tam nejsou.')
const uhelSeveru = severSite(lat, lon)

// ─────────────── usazení modelu na mapu ───────────────
const OBRYS = obrysDomu(DUM)
if (OBRYS.length < 3) konec('Dům v dum.ts ještě nemá obvod (stěny z helperu obvod() nebo obrys podlaží).')
const stredObalky = (R: Bod[]): Bod => {
  const [a, b, c, d] = obalkaBodu(R)
  return [(a + c) / 2, (b + d) / 2]
}
const S = stredObalky(OBRYS) // střed domu v modelu
const bodP = naMapu(lat, lon)
const cache = path.join(PRACOVNI, 'cuzk')

/** Převod mapa ↔ model: střed domu S leží v bodě c, osa −z míří na mapový azimut g (stupně). */
function usazeni(c: Bod, g: number) {
  const r = (g * Math.PI) / 180, s = Math.sin(r), k = Math.cos(r)
  return {
    c, g,
    mapa: (x: number, z: number): Bod => [c[0] + (x - S[0]) * k - (z - S[1]) * s, c[1] - (x - S[0]) * s - (z - S[1]) * k],
    model: ([E, N]: Bod): Bod => [S[0] + (E - c[0]) * k - (N - c[1]) * s, S[1] - (E - c[0]) * s - (N - c[1]) * k],
  }
}
type Usazeni = ReturnType<typeof usazeni>
const uhelHrany = (R: Bod[]) => {
  let L = 0, u = 0
  R.forEach((a, i) => {
    const b = R[(i + 1) % R.length], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l > L) (L = l), (u = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI)
  })
  return u
}
const plocha = (R: Bod[]) => Math.abs(R.reduce((s, p, i) => s + p[0] * R[(i + 1) % R.length][1] - R[(i + 1) % R.length][0] * p[1], 0) / 2)

function shoda(A: Bod[], B: Bod[]) {
  const [x0, z0, x1, z1] = obalkaBodu([...A, ...B])
  let p = 0, s = 0
  const k = Math.max(0.2, Math.max(x1 - x0, z1 - z0) / 80)
  for (let x = x0 + k / 2; x < x1; x += k)
    for (let z = z0 + k / 2; z < z1; z += k) {
      const a = vnitrek(A, x, z), b = vnitrek(B, x, z)
      if (a && b) p++
      if (a || b) s++
    }
  return p / Math.max(1, s)
}

/** Najde natočení a posun, při kterém půdorys modelu nejlépe sedí na půdorys z katastru. */
export function usadNaStavbu(R: Bod[], azimut: number | undefined) {
  // mapa má N nahoru, model z dolů → úhel hrany v modelu = −(úhel v mapě) + natočení
  const zaklad = uhelHrany(OBRYS.map(([x, z]) => [x, -z])) - uhelHrany(R)
  const kandidati = [0, 90, 180, 270].map((q) => {
    const g = (((zaklad + q) % 360) + 360) % 360
    let nej = { u: usazeni([0, 0], g), s: -1 }
    const u0 = usazeni([0, 0], g)
    // střed obálky katastrálního půdorysu v osách modelu, pak doladit posun
    const m = stredObalky(R.map((b) => u0.model([b[0] - R[0][0], b[1] - R[0][1]])))
    const c0 = u0.mapa(m[0], m[1])
    let c: Bod = [R[0][0] + c0[0], R[0][1] + c0[1]]
    for (const krok of [1, 0.25]) {
      const c1 = c
      for (let i = -4; i <= 4; i++)
        for (let j = -4; j <= 4; j++) {
          const u = usazeni([c1[0] + i * krok, c1[1] + j * krok], g), s = shoda(OBRYS, R.map(u.model))
          if (s > nej.s + 1e-6) nej = { u, s }
        }
      c = nej.u.c
    }
    const az = (((g - uhelSeveru) % 360) + 360) % 360
    return { ...nej, az, odchylka: azimut === undefined ? 0 : Math.abs(((az - azimut + 540) % 360) - 180) }
  })
  return kandidati.sort((a, b) => b.s - a.s)
}

const stred = (p: Bod): Bod => [Math.round(p[0] / 10) * 10, Math.round(p[1] / 10) * 10]
async function najdiDum(): Promise<{ u: Usazeni; stavba: Prvek | null }> {
  const azDum = DUM.poloha?.azimutSeveru
  if (ma('--novostavba')) {
    if (azDum === undefined) konec('U novostavby je potřeba poloha.azimutSeveru v dum.ts (šipka severu na situaci).')
    console.log(`Novostavba: střed domu na zadané poloze, natočení ${azDum}° z dum.ts.`)
    return { u: usazeni(bodP, azDum! + uhelSeveru), stavba: null }
  }
  const st = stred(bodP), stavby = await new Cuzk(path.join(cache, `hledani_${st.join('_')}`)).ruian(3, st, 60)
  const vzd = (R: Bod[]) => (vnitrek(R, ...bodP) ? 0 : Math.min(...R.map((b, i) => {
    const c = R[(i + 1) % R.length], l = (c[0] - b[0]) ** 2 + (c[1] - b[1]) ** 2 || 1, t = Math.min(1, Math.max(0, ((bodP[0] - b[0]) * (c[0] - b[0]) + (bodP[1] - b[1]) * (c[1] - b[1])) / l))
    return Math.hypot(b[0] + (c[0] - b[0]) * t - bodP[0], b[1] + (c[1] - b[1]) * t - bodP[1])
  })))
  const f = stavby.map((s) => ({ s, R: okruhMapy(s), d: vzd(okruhMapy(s)) })).sort((a, b) => a.d - b.d)[0]
  if (!f || f.d > 25) konec('Na zadané poloze není v katastru žádná stavba (do 25 m). Zkontroluj souřadnice, nebo přidej --novostavba.')
  const vse = usadNaStavbu(f.R, azDum)
  console.log(`Stavba v katastru ${f.d < 0.1 ? 'přímo na poloze' : `${f1(f.d)} m od polohy`}: ${plocha(f.R).toFixed(0)} m² (model ${plocha(OBRYS).toFixed(0)} m²).`)
  for (const k of vse) console.log(`  azimutSeveru ${f1(k.az).padStart(5)}° → shoda půdorysů ${(k.s * 100).toFixed(0)} %`)
  // půdorys sám nerozliší otočení o 180° – rozhoduje přibližný sever z dum.ts
  const nej = azDum === undefined ? vse[0] : [...vse].sort((a, b) => a.odchylka - b.odchylka)[0]
  if (azDum === undefined) console.log('POZOR: poloha.azimutSeveru není vyplněný, natočení je jen odhad – ověř ho podle vchodu nebo ulice.')
  else if (nej.odchylka > 25) console.log(`POZOR: natočení z katastru se od azimutSeveru v dum.ts liší o ${f1(nej.odchylka)}° – ověř šipku severu.`)
  if (nej.s < 0.8) console.log('POZOR: půdorysy se liší (přístavba, jiná stavba, chyba v obvodu?) – prohlédni kontrolní obrázek.')
  console.log(`Přesné natočení: poloha.azimutSeveru = ${f1(nej.az)}  (v dum.ts je ${azDum ?? '–'})`)
  return { u: nej.u, stavba: f.s }
}

const { u: U, stavba: VLASTNI } = await najdiDum()
const AZIMUT = (((U.g - uhelSeveru) % 360) + 360) % 360
const ST = stred(U.c)
const data = new Cuzk(path.join(cache, ST.join('_')))
const okruh = (f: Prvek) => okruhMapy(f).map(U.model)
const teren = funkceTerenu(DUM)
const POZEMEK = (DUM.teren?.pozemek ?? []) as Bod[]
const maPozemek = POZEMEK.length > 2

/** Obrázek výřezu v souřadnicích modelu s mřížkou, obrysem domu a pozemku. */
function vyrezObrazek(soubor: string, x: number, z: number, r: number, barva: (E: number, N: number) => number[], obrysy: Bod[][]) {
  const n = 1000, c = createCanvas(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), k = (2 * r) / n
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) im.data.set([...barva(...U.mapa(x - r + i * k, z - r + j * k)), 255], (j * n + i) * 4)
  g.putImageData(im, 0, 0)
  const p = ([a, b]: Bod): Bod => [(a - x + r) / k, (b - z + r) / k]
  const krok = [1, 2, 5, 10, 20, 50, 100, 200].find((q) => (2 * r) / q <= 14) ?? 500
  g.font = '15px sans-serif'
  for (let q = Math.ceil((Math.min(x, z) - r) / krok) * krok; q <= Math.max(x, z) + r; q += krok) {
    g.fillStyle = 'rgba(255,255,255,.35)'
    if (Math.abs(q - x) < r) g.fillRect(p([q, 0])[0], 0, 1, n)
    if (Math.abs(q - z) < r) g.fillRect(0, p([0, q])[1], n, 1)
    g.fillStyle = '#ffe14d'
    if (Math.abs(q - x) < r) g.fillText(`x ${q}`, p([q, 0])[0] + 3, 15)
    if (Math.abs(q - z) < r) g.fillText(`z ${q}`, 3, p([0, q])[1] - 3)
  }
  obrysy.forEach((R, i) => {
    g.beginPath()
    R.forEach((b, q) => (q ? g.lineTo(...p(b)) : g.moveTo(...p(b))))
    g.closePath()
    g.lineWidth = i ? 1.5 : 3
    g.strokeStyle = i ? '#4dd2ff' : '#ff3b30'
    g.stroke()
  })
  fs.mkdirSync(path.dirname(soubor), { recursive: true })
  fs.writeFileSync(soubor, c.toBuffer('image/png'))
  console.log(`  ${soubor}`)
}

const BLIZKO = 175 // poloměr podrobných dat (m) – čtverec ±120 m libovolně natočený
const dmr0 = (await data.vysky('dmr5g', ST, BLIZKO, 700)).zaplnDiry()
const foto0 = await data.foto(ST, BLIZKO, 2800)
// výška 0 modelu nad mořem: terén 3 m od domu má sedět s terénem v dum.ts
const kolem: number[] = []
OBRYS.forEach((a, i) => {
  const b = OBRYS[(i + 1) % OBRYS.length], L = Math.hypot(b[0] - a[0], b[1] - a[1])
  for (let q = 0.25; q < 1; q += 0.25)
    for (const s of [3, -3]) {
      const x = a[0] + (b[0] - a[0]) * q - ((b[1] - a[1]) / L) * s, z = a[1] + (b[1] - a[1]) * q + ((b[0] - a[0]) / L) * s
      if (!vnitrek(OBRYS, x, z)) kolem.push(dmr0.v(...U.mapa(x, z)) - teren(x, z))
    }
})
kolem.sort((a, b) => a - b)
const NULA = kolem[kolem.length >> 1]
console.log(`±0,000 modelu ≈ ${f1(NULA)} m n. m. (výškový systém Bpv); terén kolem domu se od dum.ts liší o ${(kolem[0] - NULA).toFixed(2)} až ${(kolem[kolem.length - 1] - NULA).toFixed(2)} m.`)

const v3 = (r: Rastr) => (E: number, N: number) => [r.v(E, N, 0), r.v(E, N, 1), r.v(E, N, 2)]
if (ma('--usazeni')) {
  console.log('Kontrolní obrázek (červeně dům z dum.ts, modře stavby z katastru):')
  vyrezObrazek(`${PRACOVNI}/okoli-usazeni.png`, S[0], S[1], 35, v3(foto0), [OBRYS, ...(await data.ruian(3, ST, BLIZKO)).map(okruh)])
}
if (ma('--parcely')) {
  for (const f of await data.ruian(5, ST, BLIZKO)) {
    const R = okruh(f)
    if (!R.some(([x, z]) => Math.hypot(x - S[0], z - S[1]) < 45) && !vnitrek(R, ...S)) continue
    console.log(`parcela ${f.attributes.cisloparcely} · ${plocha(R).toFixed(0)} m²${vnitrek(R, ...S) ? ' · leží na ní dům' : ''}\n  [${R.map((b) => `[${b.map((v) => v.toFixed(2)).join(', ')}]`).join(', ')}]`)
  }
}
const vyr = cisla('--vyrez')
if (vyr) {
  const [x, z, r] = vyr
  if (![x, z, r].every(Number.isFinite) || Math.max(Math.abs(x - S[0]), Math.abs(z - S[1])) + r > 1000) konec('Použití: --vyrez x,z,r (metry v modelu, do 1 km od domu)')
  const c = U.mapa(x, z), stC = stred(c), D = new Cuzk(path.join(cache, `vyrez_${stC.join('_')}_${r}`)), pol = Math.ceil(r * 1.5 + 10), n = Math.min(1400, pol * 4)
  const [t, p, f] = [(await D.vysky('dmr5g', stC, pol, n)).zaplnDiry(), await D.vysky('dmp', stC, pol, n), await D.foto(stC, pol, Math.min(4000, pol * 16))]
  const stavby = (await data.ruian(3, ST, 1420, 710)).map(okruh).filter((R) => R.some((b) => Math.hypot(b[0] - x, b[1] - z) < r * 1.5))
  const nad = (E: number, N: number) => p.v(E, N) - t.v(E, N)
  vyrezObrazek(`${PRACOVNI}/okoli-vyrez-foto.png`, x, z, r, v3(f), [[], ...stavby])
  // výška nad terénem: černá 0 m → bílá 30 m, po 3 m barevné pruhy
  vyrezObrazek(`${PRACOVNI}/okoli-vyrez-vysky.png`, x, z, r, (E, N) => {
    const h = Math.max(0, nad(E, N)), k = Math.min(255, h * 8.5)
    return h % 3 < 0.25 && h > 0.5 ? [255, 90, 40] : [k, k, k]
  }, [[], ...stavby])
  console.log(`Terén ve středu y = ${(t.v(...c) - NULA).toFixed(2)}; výška nad terénem po ${(r / 5).toFixed(1)} m (řádky z shora dolů, sloupce x zleva):`)
  for (let j = -5; j <= 5; j++) console.log(`  z ${f1(z + (j * r) / 5).padStart(7)}: ` + Array.from({ length: 11 }, (_, i) => f1(nad(...U.mapa(x + ((i - 5) * r) / 5, z + (j * r) / 5))).padStart(5)).join(' '))
}
if (ma('--usazeni') || ma('--parcely') || vyr) process.exit(0)

// ─────────────── celé okolí ───────────────
const PUL0 = 120
//        název, polovina strany, krok sítě, polovina díry, poloměr a body rastru, body ortofota, textura
const PASY: [string, number, number, number, number, number, number, number][] = [
  ['a', 1000, 10, PUL0, 1420, 1400, 4000, 3072],
  ['b', 4000, 40, 1000, 5700, 1400, 2800, 2048],
  ['c', 14400, 160, 4000, 20400, 1400, 2800, 2048],
]
const TRAVA = [150, 172, 116]
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const VLASTNI_STAVBY = [...(DUM.okoli?.stavby ?? []).map((s) => s.obrys), ...(DUM.okoli?.vynechat ?? [])] as Bod[][]
const stredyStaveb = VLASTNI_STAVBY.map(stredObalky)
/** Vzdálenost, podle které jsou v lese jednotlivé stromy (do 450): od domu, nebo do 230 m od ručně modelované stavby. */
const odStromu = (x: number, z: number) => Math.min(Math.hypot(x - S[0], z - S[1]), ...stredyStaveb.map((c) => Math.hypot(x - c[0], z - c[1]) + 220))
const zelenost = (r: Rastr) => {
  const o = new Float32Array(r.n * r.n)
  for (let i = 0; i < o.length; i++) {
    const [a, b, c] = [r.d[i * 3], r.d[i * 3 + 1], r.d[i * 3 + 2]]
    o[i] = (2 * b - a - c) / (a + b + c + 1)
  }
  return new Rastr(o, r.n, 1, r.st, r.pol)
}
/** Trávník z ortofota sjednotí s barvami modelu; detaily nechá. */
function sladit(im: Float32Array, zel: Float32Array, T: number, r: number) {
  const jas = new Float32Array(T * T)
  for (let i = 0; i < jas.length; i++) jas[i] = (im[i * 3] + im[i * 3 + 1] + im[i * 3 + 2]) / 3
  const m = rozmaz(zel.map((v) => clamp((v - 0.015) / 0.03)), T, 1, Math.max(1, Math.floor(r / 6)), 1), niz = rozmaz(jas, T, 1, r, 2), out = new Float32Array(im.length)
  for (let i = 0; i < jas.length; i++)
    for (let c = 0; c < 3; c++) {
      const v = im[i * 3 + c] * 1.12
      out[i * 3 + c] = (v + 8) * (1 - m[i]) + (v * 0.3 + TRAVA[c] * (0.82 + (0.18 * niz[i]) / 105) * 0.7 + (jas[i] - niz[i]) * 0.55) * m[i]
    }
  return out
}
const doMrizky3 = (r: Rastr, G: Mrizka) => {
  const o = new Float32Array(G.n * G.n * 3)
  for (let j = 0, q = 0; j < G.n; j++)
    for (let i = 0; i < G.n; i++) {
      const [E, N] = U.mapa(G.x(i), G.z(j))
      for (let c = 0; c < 3; c++) o[q++] = r.v(E, N, c)
    }
  return o
}

console.log('Stahuji a počítám okolí…')
const dmp0 = await data.vysky('dmp', ST, BLIZKO, 700)
const bin: Buffer[] = [], meta: { nazev: string; pul: number; krok: number; dira: number; n: number }[] = []
const pridejSit = (nazev: string, pul: number, krok: number, dira: number, h: (x: number, z: number) => number) => {
  const n = (2 * pul) / krok + 1, a = new Int16Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) a[j * n + i] = Math.round(h(S[0] - pul + i * krok, S[1] - pul + j * krok) * 20)
  bin.push(Buffer.from(a.buffer))
  meta.push({ nazev, pul, krok, dira, n })
}
const hladky0 = dmr0.rozmaz(3, 2)
pridejSit('z', PUL0, 4, 0, (x, z) => hladky0.v(...U.mapa(x, z)) - NULA)

// ── střechy: plochá / sedlová podél u či v / valbová / pultová; vybere se tvar, který nejlíp sedí na změřený povrch ──
interface Sit { G: Mrizka; pov: Float32Array; ter: Float32Array; foto: Rastr }
type Dum_ = [number[][], number, number, number[], number[], string, number]
function soustava(A: number[][], h: number[], w: boolean[]) {
  const n = A[0].length, M = Array.from({ length: n }, () => new Array(n + 1).fill(0))
  A.forEach((r, i) => {
    if (w[i]) for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) M[a][b] += r[a] * r[b]
      M[a][n] += r[a] * h[i]
    }
  })
  for (let a = 0; a < n; a++) {
    M[a][a] += 1e-9
    for (let b = 0; b < n; b++) if (b !== a) {
      const k = M[b][a] / M[a][a]
      for (let c = a; c <= n; c++) M[b][c] -= k * M[a][c]
    }
  }
  return M.map((r, i) => r[n] / r[i])
}
const kvantil = (a: number[], q: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))]
function tvarStrechy(R: Bod[], sit: Sit, obytny: boolean): Dum_ | null {
  const uh = (uhelHrany(R) * Math.PI) / 180, c = Math.cos(uh), s = Math.sin(uh)
  const Q = R.map(([x, z]): Bod => [x * c + z * s, -x * s + z * c]), [a0, b0, a1, b1] = obalkaBodu(Q)
  const a = (a1 - a0) / 2, b = (b1 - b0) / 2, sa = (a0 + a1) / 2, sb = (b0 + b1) / 2
  const body: { u: number; v: number; h: number; q: number }[] = []
  let zem = 0, m = 0
  sit.G.uvnitr(R, (q, x, z) => {
    zem += sit.ter[q]
    m++
    body.push({ u: x * c + z * s - sa, v: -x * s + z * c - sb, h: sit.pov[q], q })
  })
  if (m < 12) return null
  zem /= m
  // okrajové buňky měří napůl zeď a zem – vynechat, když zbude dost bodů
  const uvnitr = body.filter((p) => [1, -1].every((e) => vnitrek(R, sa * c - sb * s + (p.u + e * sit.G.k) * c - p.v * s, sa * s + sb * c + (p.u + e * sit.G.k) * s + p.v * c) && vnitrek(R, sa * c - sb * s + p.u * c - (p.v + e * sit.G.k) * s, sa * s + sb * c + p.u * s + (p.v + e * sit.G.k) * c)))
  const P = uvnitr.length >= 12 ? uvnitr : body, h = P.map((p) => p.h)
  const tvary: [number, (p: { u: number; v: number }) => number[]][] = [[0, () => [1]], [1, (p) => [1, b - Math.abs(p.v)]], [2, (p) => [1, a - Math.abs(p.u)]], [3, (p) => [1, Math.min(a - Math.abs(p.u), b - Math.abs(p.v))]], [4, (p) => [1, p.u, p.v]]]
  let nej = { e: Infinity, typ: 0, k: [0, 0, 0] }
  for (const [typ, f] of tvary) {
    const A = P.map(f)
    let w = P.map(() => true), k: number[] = [], e: number[] = []
    for (let o = 0; o < 6; o++) {
      k = soustava(A, h, w)
      e = A.map((r, i) => Math.abs(r.reduce((t, x, j) => t + x * k[j], 0) - h[i]))
      const mez = kvantil(e, 0.8)
      w = e.map((x) => x <= mez)
    }
    const chyba = (e.reduce((t, x) => t + Math.min(x, 1.5), 0) / e.length) * (typ === 0 ? 1 : typ === 4 ? 1.12 : 1.03) + (typ ? 0.03 : 0)
    if (typ >= 1 && typ <= 3 && !(k[1] > 0.12 && k[1] < 1.6)) continue
    if (typ === 4 && Math.hypot(k[1], k[2]) > 0.5) continue
    if (chyba < nej.e) nej = { e: chyba, typ, k: [k[0], k[1] ?? 0, k[2] ?? 0] }
  }
  nej.k[0] = Math.max(nej.k[0], zem + 2.1)
  // barva krytiny = medián světlejších bodů (tmavé jsou stíny)
  const px = P.map((p) => v3(sit.foto)(...U.mapa(sit.G.x(p.q % sit.G.n), sit.G.z(Math.floor(p.q / sit.G.n)))))
  const mez = kvantil(px.map((p) => p[0] + p[1] + p[2]), 0.4), sv = px.filter((p) => p[0] + p[1] + p[2] >= mez)
  const barva = '#' + [0, 1, 2].map((i) => Math.round(clamp(kvantil(sv.map((p) => p[i]), 0.5) * 1.05, 0, 255)).toString(16).padStart(2, '0')).join('')
  const z2 = (v: number) => Math.round(v * 100) / 100, z3 = (v: number) => Math.round(v * 1000) / 1000
  return [R.map((p) => p.map(z2)), z2(zem), nej.typ, nej.k.map(z3), [z2(sa * c - sb * s), z2(sa * s + sb * c), Math.round(uh * 1e4) / 1e4, z2(a), z2(b)], barva, obytny ? 1 : 0]
}
const mrizkaKolem = (pul: number, k: number) => new Mrizka([S[0] - pul, S[1] - pul], k, Math.round((2 * pul) / k))
const naTeren = (r: Rastr, G: Mrizka, t?: Float32Array) => G.rastr((x, z) => r.v(...U.mapa(x, z)) - NULA).map((v, i) => (Number.isNaN(v) ? t?.[i] ?? 0 : v))

const zelen0 = zelenost(foto0)
// ── podrobné okolí ±120 m: textura země bez budov, korun a tvrdých stínů ──
{
  const T = 2048, G = mrizkaKolem(PUL0, (2 * PUL0) / T), n = T * T
  const im = doMrizky3(foto0, G), zel = rozmaz(G.rastr((x, z) => zelen0.v(...U.mapa(x, z))), T, 1, 4, 2)
  const nad = G.rastr((x, z) => {
    const p = U.mapa(x, z)
    return dmp0.v(...p) - dmr0.v(...p) || 0
  })
  const mBud = G.maska((await data.ruian(3, ST, BLIZKO)).map(okruh)), mPoz = maPozemek ? G.maska([POZEMEK]) : nafoukni(G.maska([OBRYS]), T, 10)
  const vysoke = nafoukni(nad.map((v) => (v > 1 ? 1 : 0)), T, 9), bud = nafoukni(mBud, T, 13)
  const jas = (i: number) => im[i * 3] + im[i * 3 + 1] + im[i * 3 + 2]
  const pryc = nafoukni(Uint8Array.from({ length: n }, (_, i) => (vysoke[i] || bud[i] || jas(i) < 235 ? 1 : 0)), T, 2)
  // výplň = rozmazané okolí bez vyříznutých míst
  const w = new Float32Array(n), bar = new Float32Array(n * 3), vypln = new Float32Array(n * 3), vaha = new Float32Array(n)
  for (let i = 0; i < n; i++) if (!pryc[i] && !mPoz[i] && zel[i] > 0.03 && jas(i) < 480) {
    w[i] = 1
    for (let c = 0; c < 3; c++) bar[i * 3 + c] = im[i * 3 + c]
  }
  for (const r of [12, 40, 110]) {
    const a = rozmaz(w, T, 1, r, 2), b = rozmaz(bar, T, 3, r, 2)
    for (let i = 0; i < n; i++) {
      const k = clamp(a[i] * 4) * (1 - vaha[i])
      for (let c = 0; c < 3; c++) vypln[i * 3 + c] += (b[i * 3 + c] / Math.max(a[i], 1e-4)) * k
      vaha[i] += k
    }
  }
  let sem = 7
  const nahoda = () => ((sem = (sem * 16807) % 2147483647) / 2147483647 - 0.5) * 34
  const sum = rozmaz(Float32Array.from({ length: n }, nahoda), T, 1, 1, 1)
  const prech = rozmaz(Uint8Array.from({ length: n }, (_, i) => (pryc[i] || mPoz[i] ? 1 : 0)), T, 1, 3, 2)
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) im[i * 3 + c] = im[i * 3 + c] * (1 - prech[i]) + (vypln[i * 3 + c] + TRAVA[c] * (1 - vaha[i]) + sum[i]) * prech[i]
  const out = sladit(im, zel, T, 16)
  for (let i = 0; i < n; i++) if (mPoz[i]) for (let c = 0; c < 3; c++) out[i * 3 + c] = TRAVA[c] + sum[i]
  ulozJpg(out, T, `${VYSTUP}/zem.jpg`, 82)
}

// ── tři pásy krajiny: síť (les zvedá povrch) a textura ──
let dmrA = dmr0, fotoA = foto0
for (const [nazev, pul, krok, dira, pol, nr, no, T] of PASY) {
  const [dmr, dmpR, foto] = await Promise.all([data.vysky('dmr5g', ST, pol, nr), data.vysky('dmp', ST, pol, nr), data.foto(ST, pol, no)])
  const mimoCR = dmr.mapa((v) => (Number.isNaN(v) ? 1 : 0))
  dmr.zaplnDiry()
  const m = dmr.krok, vyska = dmr.mapa((v, i) => clamp(dmpR.d[i] - v || 0, 0, 45))
  const les = vyska.mapa((v) => (v > 6 ? 1 : 0)).rozmaz(Math.max(1, Math.round(12 / m)), 2)
  const w = Math.max(0, Math.round(krok / m / 2) - 1), zem = w ? dmr.rozmaz(w, 1) : dmr, koruny = vyska.rozmaz(Math.max(1, w), 1)
  pridejSit(nazev, pul, krok, dira, (x, z) => {
    const p = U.mapa(x, z), d = Math.hypot(x - S[0], z - S[1])
    let l = clamp((les.v(...p) - 0.45) / 0.3)
    if (nazev === 'a') l *= clamp((odStromu(x, z) - 450) / 40) // blíž stojí jednotlivé stromy
    return zem.v(...p) - NULA + koruny.v(...p) * l * 0.9 - ((d * d) / (2 * 6371000)) * 0.87 // zakřivení Země
  })
  const G = mrizkaKolem(pul, (2 * pul) / T), ko = G.k, im = doMrizky3(foto, G), n = T * T
  const zel = new Float32Array(n), jas = new Float32Array(n), svetle = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const [r, g, b] = [im[i * 3], im[i * 3 + 1], im[i * 3 + 2]]
    jas[i] = r + g + b
    zel[i] = (2 * g - r - b) / (jas[i] + 1)
    // ortofoto je tmavé a do modra – zesvětlit do barev modelu
    const s = [r, g, b].map((v) => 255 * (v / 255) ** 0.68), sed = (s[0] + s[1] + s[2]) / 3
    ;[1.13, 1.08, 0.84].forEach((k, c) => (svetle[i * 3 + c] = (sed + (s[c] - sed) * 1.35) * k))
  }
  const slad = nazev === 'a' ? sladit(im, rozmaz(zel, T, 1, Math.max(1, Math.round(1 / ko)), 2), T, 3) : null
  // vodní hladiny podle katastru (ostrovy jsou díry v parcele); kde nad břehem visí stromy, zůstane snímek
  const mVoda = new Uint8Array(n)
  for (const f of await data.voda(ST, pul, nazev === 'a' ? 0 : nazev === 'b' ? 300 : 8000, Math.max(0.5, ko / 2))) {
    const [vnejsi, ...diry] = f.geometry.rings.map((r) => r.map((b) => U.model([b[0], b[1]])))
    G.uvnitr(vnejsi, (q, x, z) => !diry.some((o) => vnitrek(o, x, z)) && (mVoda[q] = 1))
  }
  const strom = vyska.mapa((v) => (v > 2 ? 1 : 0)).rozmaz(1, 1)
  const voda = rozmaz(G.rastr((x, z) => 1 - strom.v(...U.mapa(x, z))).map((v, i) => (mVoda[i] ? v : 0)), T, 1, 1, 1)
  const cizi = mimoCR.d.some((v) => v > 0) ? G.rastr((x, z) => mimoCR.v(...U.mapa(x, z))) : null
  for (let j = 0, i = 0; j < T; j++)
    for (let q = 0; q < T; q++, i++) {
      const bl = slad ? clamp(1 - (Math.max(Math.abs(G.x(q) - S[0]), Math.abs(G.z(j) - S[1])) - PUL0) / 150) : 0
      for (let c = 0; c < 3; c++) {
        let v = svetle[i * 3 + c]
        if (slad) v = v * (1 - bl) + slad[i * 3 + c] * bl
        v = v * (1 - voda[i]) + [112, 142, 158][c] * voda[i]
        svetle[i * 3 + c] = cizi ? v * (1 - cizi[i]) + TRAVA[c] * cizi[i] : v
      }
    }
  ulozJpg(svetle, T, `${VYSTUP}/krajina-${nazev}.jpg`, 79)
  console.log(`  pás do ${pul / 1000} km hotový`)
  if (nazev === 'a') (dmrA = dmr), (fotoA = foto)
}

// ── domy do 1 km ──
const G0 = mrizkaKolem(PUL0, 0.5), t0 = naTeren(dmr0, G0), blizka: Sit = { G: G0, ter: t0, pov: naTeren(dmp0, G0, t0), foto: foto0.rozmaz(2, 2) }
const G1 = mrizkaKolem(1000, 1), t1 = naTeren(dmrA, G1), daleka: Sit = { G: G1, ter: t1, pov: naTeren(await data.vysky('dmp', ST, 1420, 2840), G1, t1), foto: fotoA.rozmaz(1, 1) }
const domy: Dum_[] = [], obrysyDomu: Bod[][] = []
for (const f of await data.ruian(3, ST, 1420, 710)) {
  const R = okruh(f), c = stredObalky(R), d = Math.max(Math.abs(c[0] - S[0]), Math.abs(c[1] - S[1]))
  const [x0, z0, x1, z1] = obalkaBodu(R)
  if (Math.max(Math.abs(x0 - S[0]), Math.abs(x1 - S[0]), Math.abs(z0 - S[1]), Math.abs(z1 - S[1])) > 995) continue
  obrysyDomu.push(R)
  // vlastní dům, stavby na vlastním pozemku a ručně modelované stavby se vynechají
  if (f.attributes.objectid === VLASTNI?.attributes.objectid || vnitrek(OBRYS, ...c) || (maPozemek && vnitrek(POZEMEK, ...c)) || VLASTNI_STAVBY.some((q) => vnitrek(q, ...c))) continue
  const t = tvarStrechy(R, d < PUL0 - 10 ? blizka : daleka, [6, 7, 8].includes(f.attributes.zpusobvyuzitikod))
  if (t) domy.push(t)
}

// ── stromy a keře: vrcholky porostu mimo budovy; v souvislém lese jednotlivě jen do 450 m ──
const stromy: number[] = []
function najdiStromy({ G, pov, ter, foto }: Sit, minV: number, bere: (x: number, z: number) => boolean, polomer: (h: number) => number) {
  const n = G.n, bud = nafoukni(G.maska([...obrysyDomu, ...VLASTNI_STAVBY, OBRYS]), n, 1), vys = pov.map((v, i) => v - ter[i])
  const les = rozmaz(vys.map((v) => (v > 6 ? 1 : 0)), n, 1, Math.round(12 / G.k), 2)
  const zel = new Float32Array(n * n), jas = new Float32Array(n * n)
  for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) {
    const [r, g, b] = v3(foto)(...U.mapa(G.x(i), G.z(j)))
    jas[q] = r + g + b
    zel[q] = (2 * g - r - b) / (jas[q] + 1)
  }
  const hl = rozmaz(vys.map((v, q) => (bud[q] || zel[q] < 0.012 || !bere(G.x(q % n), G.z(Math.floor(q / n))) || (les[q] > 0.5 && odStromu(G.x(q % n), G.z(Math.floor(q / n))) > 450) ? 0 : v)), n, 1, 1, 1)
  const kand: number[] = []
  for (let j = 6; j < n - 6; j++) for (let i = 6; i < n - 6; i++) {
    const q = j * n + i
    if (hl[q] > minV && hl[q] < 45 && [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => hl[q + a * n + b] <= hl[q]))) kand.push(q)
  }
  kand.sort((a, b) => hl[b] - hl[a])
  const plno = new Uint8Array(n * n)
  for (const q of kand) {
    if (plno[q]) continue
    const i = q % n, j = Math.floor(q / n), h = Math.min(45, vys[q]), r = polomer(h), o = Math.ceil((r * 1.25) / G.k)
    for (let a = Math.max(0, j - o); a <= Math.min(n - 1, j + o); a++) plno.fill(1, a * n + Math.max(0, i - o), a * n + Math.min(n - 1, i + o) + 1)
    // tmavý vysoký porost bereme jako jehličnatý (odhad)
    stromy.push(Math.round((G.x(i) - S[0]) * 20), Math.round((G.z(j) - S[1]) * 20), Math.round(h * 20), Math.round(r * 20) * (jas[q] < 165 && h > 8 ? -1 : 1))
  }
}
const uDomu = (x: number, z: number) => Math.max(Math.abs(x - S[0]), Math.abs(z - S[1])) < PUL0 - 3
const naPozemku = (x: number, z: number) => (maPozemek ? vnitrek(POZEMEK, x, z) : Math.hypot(x - S[0], z - S[1]) < 14)
najdiStromy(blizka, 1.2, (x, z) => uDomu(x, z) && !naPozemku(x, z), (h) => clamp(0.5 + h * 0.24, 0.7, 4.6))
najdiStromy(daleka, 3.5, (x, z) => !uDomu(x, z), (h) => clamp(0.9 + h * 0.2, 1.4, 4.6))
bin.push(Buffer.from(Int16Array.from(stromy).buffer))

fs.writeFileSync(`${VYSTUP}/okoli.bin`, Buffer.concat(bin))
fs.writeFileSync(`${VYSTUP}/okoli.json`, JSON.stringify({ verze: 1, zdroj: '© ČÚZK (RÚIAN, DMR 5G, DMP, Ortofoto ČR), CC BY 4.0', stred: S, azimut: Math.round(AZIMUT * 10) / 10, pasy: meta, stromu: stromy.length / 4, domy }))
const MB = fs.readdirSync(VYSTUP).reduce((s, f) => s + fs.statSync(path.join(VYSTUP, f)).size, 0) / 1e6
console.log(`Hotovo: ${domy.length} staveb, ${stromy.length / 4} stromů a keřů, ${f1(MB)} MB v ${VYSTUP}/. Obnov stránku s modelem.`)
