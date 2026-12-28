// Společný stav ovládání. O modelu ví prohlížeč (`v.stav`); tady je jen to, co patří samotnému ovládání.
import type { Dum } from '../engine/typy'
import type { Prohlizec } from '../engine/viewer'

export type Panel = 'vrstvy' | 'cas' | 'ovladani'
export type Zalozka = 'navrh' | 'interier' | 'pozemek' | 'tipy'

export const VYVOJ = import.meta.env.DEV
export const DOTYK = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches

export function nacti<T>(klic: string, vychozi: T): T {
  try {
    const s = localStorage.getItem(`model-domu:${klic}`)
    return s === null ? vychozi : (JSON.parse(s) as T)
  } catch {
    return vychozi
  }
}
export function uloz(klic: string, hodnota: unknown) {
  try {
    localStorage.setItem(`model-domu:${klic}`, JSON.stringify(hodnota))
  } catch {
    // plné nebo zakázané úložiště – ovládání funguje dál, jen si nic nepamatuje
  }
}

/** Co si ovládání pamatuje samo za sebe. */
export const U = {
  panel: null as Panel | null,
  zalozka: nacti<Zalozka>('zalozka', 'navrh'),
  /** rozbalené části panelů (klíč = jejich název) */
  otevrene: new Set<string>(nacti<string[]>('otevrene', [])),
  prehrava: null as 'den' | 'rok' | 'roky' | null,
  napoveda: false,
  tipyChuze: nacti('tipy-chuze', true),
  galerie: null as { typ: string; skupina: string | null; hledat: string; kam: string; nastaveni: boolean } | null,
  hlaska: '',
  souradnice: '',
  bodyMereni: false,
  ulozeno: '',
  potvrdit: '',
}
export function prepniOtevrene(k: string) {
  if (!U.otevrene.delete(k)) U.otevrene.add(k)
  uloz('otevrene', [...U.otevrene])
}

/** Model a data domu; naplní main.ts. */
export const M = {} as { v: Prohlizec; dum: Dum }

export const podlaziVzestupne = () => [...M.dum.podlazi].sort((a, b) => a.uroven - b.uroven)
/** Podlaží, na kterém se právě pracuje: zobrazené, jinak přízemí. */
export const pracovniPodlazi = () => {
  const r = M.v.stav.volby.rezim, P = podlaziVzestupne()
  return r !== 'cely' ? r : (P.find((p) => p.uroven >= 0) ?? P[0]).id
}
