// Zkratky pro zápis dat domu (src/dum/dum.ts). Data jdou psát i bez nich – jen je to delší.
import type { Bod, Material, Otvor, Stena } from './typy'
import { plochaSeZnamenkem } from './geometrie'

export { obdelnik } from './geometrie'

/**
 * Obvodové stěny podél mnohoúhelníku po VNĚJŠÍM líci (celé tloušťky včetně zateplení).
 * Pořadí bodů je jedno (po i proti směru hodin) – stěny se vždy postaví dovnitř.
 * `otvory` = otvory podle indexu hrany: hrana 0 vede z bodu 0 do bodu 1, hrana 1 z bodu 1 do 2 …
 * Vzdálenost `od` u otvoru se měří od počátečního bodu hrany po vnějším líci.
 */
export function obvod(
  podlazi: string,
  body: Bod[],
  o: { tl: number; fasada?: Stena['fasada']; material?: Material; vyska?: number; odY?: number; otvory?: Record<number, Otvor[]>; popis?: string },
): Stena[] {
  const poSmeru = plochaSeZnamenkem(body) > 0 // po směru hodin na výkrese → vnitřek vpravo
  return body.map((b, i) => ({
    id: `${podlazi}-o${i}`,
    podlazi,
    od: b,
    do: body[(i + 1) % body.length],
    tl: o.tl,
    strana: poSmeru ? 'vpravo' : 'vlevo',
    venku: poSmeru ? 'vlevo' : 'vpravo',
    fasada: o.fasada,
    material: o.material,
    vyska: o.vyska,
    odY: o.odY,
    otvory: o.otvory?.[i],
    popis: o.popis ?? 'Obvodová stěna',
  }))
}

type Navic = Partial<Omit<Otvor, 'druh' | 'od' | 'sirka' | 'vyska'>>
/** Okno: od začátku stěny, šířka, výška, parapet (vše v m). Kóta „1250/1500, P 900“ → okno(od, 1.25, 1.5, 0.9). */
export const okno = (od: number, sirka: number, vyska: number, parapet = 0.9, navic: Navic = {}): Otvor => ({ druh: 'okno', od, sirka, vyska, parapet, ...navic })
/** Vnitřní dveře – kóta „800/1970“ → dvere(od, 0.8). Výška otvoru 1,97 m. */
export const dvere = (od: number, sirka = 0.8, navic: Navic & { vyska?: number } = {}): Otvor => ({ druh: 'dvere', od, sirka, vyska: navic.vyska ?? 1.97, ...navic })
export const vstupni = (od: number, sirka = 1.0, vyska = 2.1, navic: Navic = {}): Otvor => ({ druh: 'vstupni', od, sirka, vyska, ...navic })
export const balkonove = (od: number, sirka: number, vyska = 2.2, navic: Navic = {}): Otvor => ({ druh: 'balkonove', od, sirka, vyska, ...navic })
export const posuvne = (od: number, sirka: number, vyska = 2.2, navic: Navic = {}): Otvor => ({ druh: 'posuvne', od, sirka, vyska, ...navic })
export const pruchod = (od: number, sirka: number, vyska = 2.0, navic: Navic = {}): Otvor => ({ druh: 'pruchod', od, sirka, vyska, ...navic })
export const garazova = (od: number, sirka = 2.5, vyska = 2.125, navic: Navic = {}): Otvor => ({ druh: 'garazova', od, sirka, vyska, ...navic })

/** Vnitřní příčka nebo nosná stěna zadaná osou. */
export const stena = (podlazi: string, od: Bod, do_: Bod, tl: number, otvory: Otvor[] = [], navic: Partial<Stena> = {}): Stena => ({ podlazi, od, do: do_, tl, otvory, ...navic })

/** Součet řetězce kót v mm → metry: kota(1250, 900, 1500) = 3,65. */
export const kota = (...mm: number[]) => mm.reduce((s, x) => s + x, 0) / 1000
