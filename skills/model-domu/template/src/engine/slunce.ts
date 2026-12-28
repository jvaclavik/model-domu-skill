// Poloha slunce (zjednodušené astronomické vzorce, přesnost cca ±1°) a barvy oblohy podle výšky slunce.
import * as THREE from 'three'

const rad = Math.PI / 180

export interface PolohaSlunce {
  azimut: number // stupně od severu po směru hodin (90 = východ, 180 = jih)
  vyska: number // stupně nad obzorem
}

export function polohaSlunce(datum: Date, lat: number, lon: number): PolohaSlunce {
  const d = datum.valueOf() / 86400000 - 0.5 + 2440588 - 2451545
  const M = rad * (357.5291 + 0.98560028 * d)
  const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M))
  const L = M + C + rad * 102.9372 + Math.PI
  const e = rad * 23.4397
  const dec = Math.asin(Math.sin(e) * Math.sin(L))
  const ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L))
  const H = rad * (280.16 + 360.9856235 * d) + rad * lon - ra
  const phi = rad * lat
  const vyska = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H))
  const azJih = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi))
  return { azimut: ((azJih / rad + 180) % 360 + 360) % 360, vyska: vyska / rad }
}

/**
 * Jednotkový vektor ke slunci v souřadnicích modelu.
 * azimutSeveru = azimut směru −z modelu („nahoru na výkrese“), 0 = výkres má sever nahoře.
 */
export function smerKeSlunci(p: PolohaSlunce, azimutSeveru: number) {
  const phi = (p.azimut - azimutSeveru) * rad // úhel od osy −z po směru hodin (k +x)
  const h = p.vyska * rad
  return new THREE.Vector3(Math.cos(h) * Math.sin(phi), Math.sin(h), -Math.cos(h) * Math.cos(phi))
}

/** Směr ke skutečnému severu v souřadnicích modelu (vodorovně). */
export function smerSever(azimutSeveru: number) {
  const phi = -azimutSeveru * rad
  return new THREE.Vector3(Math.sin(phi), 0, -Math.cos(phi))
}

/** Východ a západ slunce v daný den (minuty od půlnoci místního času). */
export function vychodZapad(den: Date, lat: number, lon: number): { vychod: number | null; zapad: number | null } {
  let vychod: number | null = null
  let zapad: number | null = null
  const v = (m: number) => polohaSlunce(new Date(den.getFullYear(), den.getMonth(), den.getDate(), 0, m), lat, lon).vyska
  let pred = v(0)
  for (let m = 2; m <= 1440; m += 2) {
    const x = v(m)
    if (pred < -0.833 && x >= -0.833 && vychod === null) vychod = m
    if (pred >= -0.833 && x < -0.833) zapad = m
    pred = x
  }
  return { vychod, zapad }
}

const lerpC = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, t)))

/** Barvy a intenzity světla podle výšky slunce (den / soumrak / noc). */
export function osvetleni(vyska: number) {
  const den = Math.min(1, Math.max(0, (vyska + 2) / 14))
  const soumrak = Math.max(0, 1 - Math.abs(vyska - 1) / 8)
  return {
    obloha: lerpC('#0b1424', '#cfe2ee', den).lerp(new THREE.Color('#e9a77a'), soumrak * 0.45),
    slunceBarva: lerpC('#ff9a4d', '#fff4e0', Math.min(1, Math.max(0, vyska / 25))),
    slunceIntenzita: vyska <= -0.5 ? 0 : 2.6 * Math.min(1, (vyska + 0.5) / 10),
    oblohaIntenzita: 0.15 + 1.0 * den,
    oblohaBarva: lerpC('#38507a', '#eef6ff', den),
    zemeBarva: lerpC('#1c2418', '#7a8a62', den),
    expozice: 0.9 + 0.25 * (1 - den),
  }
}
