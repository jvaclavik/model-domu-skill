// Výška terénu a obrys domu – bez three.js, používá je model, kontrola i nástroj na okolí (nastroje/okoli.ts).
import type { Bod, Dum } from './typy'

export type Vyska = (x: number, z: number) => number

/** Terén jen z dum.ts: bez bodů rovina, s body vážený průměr (IDW). */
export function funkceTerenu(d: Dum): Vyska {
  const t = d.teren ?? {}
  const zaklad = t.vyska ?? -0.3
  const body = t.body ?? []
  if (body.length === 0) return () => zaklad
  if (body.length === 1) return () => body[0][2]
  return (x, z) => {
    let s = 0, w = 0
    for (const [bx, bz, by] of body) {
      const d2 = (bx - x) ** 2 + (bz - z) ** 2
      if (d2 < 1e-6) return by
      const v = 1 / d2
      s += by * v
      w += v
    }
    return s / w
  }
}

/** Obrys domu po vnějším líci: obvodové stěny (helper `obvod`) přízemí, jinak obrys podlaží, jinak obálka stěn. */
export function obrysDomu(d: Dum): Bod[] {
  const p = [...d.podlazi].sort((a, b) => Math.abs(a.uroven) - Math.abs(b.uroven))[0]
  if (!p) return []
  const o = d.steny.filter((s) => s.podlazi === p.id && s.id?.startsWith(`${p.id}-o`))
  if (o.length >= 3) return o.map((s) => s.od)
  if (p.obrys && p.obrys.length >= 3) return p.obrys
  const b = d.steny.filter((s) => s.podlazi === p.id).flatMap((s) => [s.od, s.do])
  if (b.length < 3) return []
  const [x0, z0, x1, z1] = [Math.min(...b.map((q) => q[0])), Math.min(...b.map((q) => q[1])), Math.max(...b.map((q) => q[0])), Math.max(...b.map((q) => q[1]))]
  return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
}

function vzdalenost(R: Bod[], x: number, z: number) {
  let v = false, d = Infinity
  for (let i = 0, j = R.length - 1; i < R.length; j = i++) {
    const [ax, az] = R[i], [bx, bz] = R[j]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) v = !v
    const l = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l))
    d = Math.min(d, Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z))
  }
  return v ? 0 : d
}

/**
 * Terén s okolím: na pozemku platí výšky z dum.ts, kolem něj skutečný terén, mezi nimi 10 m plynulý přechod.
 * Bez výškových bodů v dum.ts se z něj bere jen výška těsně u domu.
 */
export function terenSOkolim(d: Dum, okoli: Vyska | null): Vyska {
  const vlastni = funkceTerenu(d)
  if (!okoli) return vlastni
  const pozemek = d.teren?.pozemek
  const R = d.teren?.body?.length && pozemek && pozemek.length > 2 ? pozemek : obrysDomu(d)
  if (R.length < 3) return okoli
  const x0 = Math.min(...R.map((b) => b[0])) - 10, x1 = Math.max(...R.map((b) => b[0])) + 10, z0 = Math.min(...R.map((b) => b[1])) - 10, z1 = Math.max(...R.map((b) => b[1])) + 10
  return (x, z) => {
    if (x < x0 || x > x1 || z < z0 || z > z1) return okoli(x, z)
    const t = Math.min(1, vzdalenost(R, x, z) / 10)
    if (t === 0) return vlastni(x, z)
    const k = t * t * (3 - 2 * t)
    return vlastni(x, z) * (1 - k) + okoli(x, z) * k
  }
}
