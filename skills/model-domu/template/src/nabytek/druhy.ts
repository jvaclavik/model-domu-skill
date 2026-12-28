// Generativní stromy: kostra větví se „vypěstuje“ jednou v dospělé velikosti (rekurzivní větvení uvnitř obálky
// koruny, jiné pro každý druh), pro konkrétní stáří se jen přepočítá – zmenší se výška, šířka, tloušťka kmene
// a mladší stromy ještě nemají vyšší řády větví. Listy, květy a plody jsou instance a mění se podle dne v roce.
import * as THREE from 'three'

export type TvarListu = 'vejcity' | 'kopinaty' | 'vejir' | 'zpereny' | 'dlanity' | 'srdcity'

interface Forma {
  split: number // kde končí vůdčí výhon (podíl výšky koruny); > 0,8 = průběžný kmen (ginkgo)
  angle: number // úhel kosterních větví od svislice
  tropism: number // ohyb větví na segment (+ nahoru, − převis)
  wiggle: number // křivolakost
  scaff: number // počet kosterních větví
  kids: number // počet postranních větví
  lenR: number // délka potomka / rodiče
  rR: number // tloušťka potomka / rodiče
  peak: number // výška nejširšího místa koruny (0–1)
  kmenu?: number // vícekmen (japonský javor)
}

export interface Fenologie {
  list: [number, number] // rašení: začátek, plně olistěno (den v roce)
  barveni: [number, number] // podzimní vybarvení
  opad: [number, number] // opad listí
  kvet?: [number, number, number, number] // začátek, plný květ, konec plného květu, odkvetlé
  plod?: [number, number, number] // nasazení, zralost, sklizeň
}

export interface DruhStromu {
  nazev: string
  latin: string
  pozn: string
  H: number // výška v dospělosti (m)
  W: number // šířka koruny v dospělosti
  k: number // rychlost růstu do výšky
  kw: number // rychlost růstu do šířky
  kmen: number // výška kmínku (nasazení koruny)
  d: number // průměr kmene v dospělosti
  vekVysadby: number // stáří stromku ze školky při výsadbě
  plodnost?: number // od kolika let plodí
  forma: Forma
  list: { tvar: TvarListu; leto: string; jaro: string; podzim: string[]; velikost: number; pocet: number }
  kura: string
  kvetBarva?: string
  plod?: { zelena: string; zrala: string; r: number; podil: number; ikona: string; protazeni?: number } // protazeni: výška/šířka plodu (hruška)
  feno: Fenologie
}

export const DRUHY_STROMU: Record<string, DruhStromu> = {
  jablon: {
    nazev: 'Jabloň', latin: 'Malus domestica', pozn: 'polokmen na středně vzrůstné podnoži',
    H: 5, W: 5.5, k: 0.17, kw: 0.17, kmen: 0.9, d: 0.3, vekVysadby: 3, plodnost: 4,
    forma: { split: 0.25, angle: 55, tropism: -0.03, wiggle: 0.3, scaff: 4, kids: 3, lenR: 0.7, rR: 0.62, peak: 0.45 },
    list: { tvar: 'vejcity', leto: '#5d8a3e', jaro: '#9cc860', podzim: ['#c8b13c', '#b8a53a', '#d39a3c'], velikost: 0.34, pocet: 7 },
    kura: '#6b5b4b', kvetBarva: '#fde6ee',
    plod: { zelena: '#9bb84e', zrala: '#c8352b', r: 0.04, podil: 0.1, ikona: '🍎' },
    feno: { list: [105, 135], barveni: [285, 310], opad: [300, 325], kvet: [112, 120, 128, 138], plod: [160, 240, 290] },
  },
  svestka: {
    nazev: 'Švestka', latin: 'Prunus domestica', pozn: 'vzpřímená vejčitá koruna',
    H: 6, W: 4.5, k: 0.16, kw: 0.15, kmen: 1.0, d: 0.28, vekVysadby: 3, plodnost: 4,
    forma: { split: 0.45, angle: 35, tropism: 0.02, wiggle: 0.25, scaff: 5, kids: 3, lenR: 0.72, rR: 0.6, peak: 0.55 },
    list: { tvar: 'vejcity', leto: '#557d3a', jaro: '#98c25c', podzim: ['#c9b23d', '#b49a35', '#9a8a3a'], velikost: 0.3, pocet: 7 },
    kura: '#4f4540', kvetBarva: '#ffffff',
    plod: { zelena: '#86a04c', zrala: '#3b2a5e', r: 0.022, podil: 0.14, ikona: '🫐' },
    feno: { list: [108, 135], barveni: [280, 300], opad: [292, 318], kvet: [96, 103, 110, 118], plod: [150, 220, 262] },
  },
  tresen: {
    nazev: 'Třešeň', latin: 'Prunus avium', pozn: 'vysokokmen, pyramidální koruna',
    H: 9, W: 7, k: 0.12, kw: 0.11, kmen: 1.4, d: 0.45, vekVysadby: 3, plodnost: 5,
    forma: { split: 0.65, angle: 50, tropism: 0.0, wiggle: 0.2, scaff: 6, kids: 3, lenR: 0.7, rR: 0.6, peak: 0.4 },
    list: { tvar: 'vejcity', leto: '#5a8a40', jaro: '#a2cc66', podzim: ['#d0662e', '#c9402b', '#e0a03a'], velikost: 0.38, pocet: 7 },
    kura: '#6e4a43', kvetBarva: '#ffffff',
    plod: { zelena: '#a5bd52', zrala: '#9e1b22', r: 0.02, podil: 0.22, ikona: '🍒' },
    feno: { list: [108, 132], barveni: [268, 292], opad: [288, 312], kvet: [100, 107, 114, 122], plod: [140, 168, 192] },
  },
  ginkgo: {
    nazev: 'Jinan (ginkgo)', latin: 'Ginkgo biloba', pozn: 'samčí klon (bez zapáchajících plodů), mladý úzký, pak se rozkládá',
    H: 18, W: 9, k: 0.035, kw: 0.028, kmen: 1.8, d: 0.7, vekVysadby: 5,
    forma: { split: 0.92, angle: 50, tropism: 0.03, wiggle: 0.14, scaff: 8, kids: 2, lenR: 0.62, rR: 0.55, peak: 0.35 },
    list: { tvar: 'vejir', leto: '#6f9e43', jaro: '#a9d06a', podzim: ['#f1c40f', '#e8b923', '#f4d03f'], velikost: 0.4, pocet: 6 },
    kura: '#77706a',
    feno: { list: [105, 135], barveni: [292, 308], opad: [310, 320] },
  },
  orech: {
    nazev: 'Ořešák', latin: 'Juglans regia', pozn: 'mohutná široká koruna, raší pozdě',
    H: 15, W: 14, k: 0.06, kw: 0.06, kmen: 2.2, d: 0.85, vekVysadby: 3, plodnost: 8,
    forma: { split: 0.35, angle: 52, tropism: -0.04, wiggle: 0.22, scaff: 5, kids: 3, lenR: 0.72, rR: 0.62, peak: 0.55 },
    list: { tvar: 'zpereny', leto: '#56803a', jaro: '#8f9a52', podzim: ['#b99a3a', '#a08532', '#8c6e30'], velikost: 0.7, pocet: 15 },
    kura: '#8a8680',
    plod: { zelena: '#6f9a3e', zrala: '#5f7a35', r: 0.025, podil: 0.06, ikona: '🌰' },
    feno: { list: [118, 150], barveni: [272, 292], opad: [285, 305], plod: [170, 250, 280] },
  },
  broskev: {
    nazev: 'Broskvoň', latin: 'Prunus persica', pozn: 'nízká otevřená (kotlovitá) koruna, kvete před olistěním',
    H: 3.8, W: 4.5, k: 0.3, kw: 0.3, kmen: 0.6, d: 0.22, vekVysadby: 2, plodnost: 3,
    forma: { split: 0.12, angle: 50, tropism: 0.02, wiggle: 0.3, scaff: 4, kids: 3, lenR: 0.68, rR: 0.6, peak: 0.55 },
    list: { tvar: 'kopinaty', leto: '#6a9a45', jaro: '#a5cf6a', podzim: ['#d6b43c', '#c9a23a', '#b7862f'], velikost: 0.3, pocet: 8 },
    kura: '#5a3f3a', kvetBarva: '#f59dbf',
    plod: { zelena: '#b6c25a', zrala: '#f08a3a', r: 0.035, podil: 0.08, ikona: '🍑' },
    feno: { list: [102, 130], barveni: [282, 300], opad: [295, 318], kvet: [84, 92, 100, 108], plod: [150, 215, 240] },
  },
  broskevBila: {
    nazev: 'Bílá broskvoň', latin: 'Prunus persica (bělomasá)', pozn: 'bělomasá odrůda na polokmeni – vyšší a vzpřímenější než běžná broskvoň, světlejší květy',
    H: 5.5, W: 5, k: 0.24, kw: 0.23, kmen: 1.0, d: 0.26, vekVysadby: 2, plodnost: 3,
    forma: { split: 0.32, angle: 40, tropism: 0.025, wiggle: 0.28, scaff: 4, kids: 3, lenR: 0.7, rR: 0.6, peak: 0.5 },
    list: { tvar: 'kopinaty', leto: '#64953f', jaro: '#a5cf6a', podzim: ['#d8bb40', '#c9a23a', '#b98a30'], velikost: 0.3, pocet: 8 },
    kura: '#5c423b', kvetBarva: '#fbcadb',
    plod: { zelena: '#c2cc78', zrala: '#f2d2b8', r: 0.036, podil: 0.08, ikona: '🍑' },
    feno: { list: [102, 130], barveni: [282, 300], opad: [295, 318], kvet: [85, 93, 101, 109], plod: [150, 212, 236] },
  },
  hruska: {
    nazev: 'Hrušeň', latin: 'Pyrus communis', pozn: 'vzpřímená pyramidální koruna, lesklé listy, na podzim do červena',
    H: 9, W: 5.5, k: 0.11, kw: 0.1, kmen: 1.3, d: 0.4, vekVysadby: 3, plodnost: 5,
    forma: { split: 0.6, angle: 32, tropism: 0.035, wiggle: 0.22, scaff: 5, kids: 3, lenR: 0.7, rR: 0.6, peak: 0.38 },
    list: { tvar: 'vejcity', leto: '#4a7a34', jaro: '#9cc65e', podzim: ['#c4402a', '#d9a634', '#a8362a'], velikost: 0.32, pocet: 7 },
    kura: '#4b4540', kvetBarva: '#ffffff',
    plod: { zelena: '#9db54e', zrala: '#d2c05a', r: 0.038, podil: 0.1, ikona: '🍐', protazeni: 1.45 },
    feno: { list: [104, 132], barveni: [280, 302], opad: [292, 318], kvet: [100, 106, 113, 121], plod: [155, 235, 272] },
  },
  lipa: {
    nazev: 'Lípa srdčitá', latin: 'Tilia cordata', pozn: 'mohutná vejčitá koruna s průběžným kmenem, koncem června voní květy',
    H: 20, W: 12, k: 0.045, kw: 0.045, kmen: 2.2, d: 0.9, vekVysadby: 6,
    forma: { split: 0.8, angle: 60, tropism: 0.0, wiggle: 0.2, scaff: 9, kids: 4, lenR: 0.7, rR: 0.58, peak: 0.42 },
    list: { tvar: 'srdcity', leto: '#4f7f36', jaro: '#9dc85e', podzim: ['#e2c13a', '#d4a72e', '#c9b246'], velikost: 0.55, pocet: 16 },
    kura: '#6a645b', kvetBarva: '#ece2a2',
    feno: { list: [112, 138], barveni: [275, 298], opad: [290, 315], kvet: [170, 176, 186, 195] },
  },
  rybiz: {
    nazev: 'Rybíz červený (keř)', latin: 'Ribes rubrum', pozn: 'vícekmenný keř, hrozny plodů od konce června',
    H: 1.5, W: 1.4, k: 0.45, kw: 0.45, kmen: 0.04, d: 0.035, vekVysadby: 2, plodnost: 2,
    forma: { kmenu: 7, split: 0.1, angle: 22, tropism: -0.01, wiggle: 0.3, scaff: 0, kids: 3, lenR: 0.65, rR: 0.6, peak: 0.6 },
    list: { tvar: 'dlanity', leto: '#5a8a3c', jaro: '#9cc862', podzim: ['#c8a83c', '#b8903a', '#a8783a'], velikost: 0.13, pocet: 10 },
    kura: '#6e5a48', kvetBarva: '#d8d89a',
    plod: { zelena: '#a8c070', zrala: '#d1202a', r: 0.0062, podil: 0.28, ikona: '🍒' },
    feno: { list: [92, 118], barveni: [272, 292], opad: [286, 308], kvet: [108, 114, 120, 128], plod: [148, 178, 205] },
  },
  rakytnik: {
    nazev: 'Rakytník (keř)', latin: 'Hippophae rhamnoides', pozn: 'stříbřité úzké listy, oranžové bobule obalí větve od srpna do zimy; trnitý, k plodící samičí rostlině patří samčí opylovač',
    H: 3, W: 2.5, k: 0.32, kw: 0.3, kmen: 0.08, d: 0.07, vekVysadby: 2, plodnost: 3,
    forma: { kmenu: 5, split: 0.15, angle: 24, tropism: 0.005, wiggle: 0.38, scaff: 0, kids: 3, lenR: 0.68, rR: 0.6, peak: 0.6 },
    list: { tvar: 'kopinaty', leto: '#8fa58a', jaro: '#a9bca0', podzim: ['#b8b46a', '#a8a860', '#c4b878'], velikost: 0.07, pocet: 9 },
    kura: '#5a4a3e', kvetBarva: '#b39a5a',
    plod: { zelena: '#a8b060', zrala: '#f0861a', r: 0.0045, podil: 0.4, ikona: '🟠' },
    feno: { list: [105, 128], barveni: [285, 300], opad: [295, 318], kvet: [88, 95, 102, 110], plod: [175, 238, 360] },
  },
  javorJaponsky: {
    nazev: 'Japonský javor', latin: "Acer palmatum 'Atropurpureum'", pozn: 'vícekmen, červené listy, na podzim karmínový',
    H: 4.5, W: 5, k: 0.07, kw: 0.075, kmen: 0.15, d: 0.14, vekVysadby: 4,
    forma: { kmenu: 4, split: 0.1, angle: 30, tropism: -0.02, wiggle: 0.28, scaff: 0, kids: 3, lenR: 0.7, rR: 0.62, peak: 0.62 },
    list: { tvar: 'dlanity', leto: '#a8404a', jaro: '#c25a50', podzim: ['#c41e2a', '#e0412a', '#a8192a'], velikost: 0.28, pocet: 8 },
    kura: '#5e4a45',
    feno: { list: [100, 122], barveni: [285, 302], opad: [300, 322] },
  },
  briza: {
    nazev: 'Bříza bělokorá', latin: 'Betula pendula', pozn: 'štíhlá vzdušná koruna s převislými větvičkami, bílá kůra',
    H: 14, W: 6, k: 0.09, kw: 0.08, kmen: 1.8, d: 0.32, vekVysadby: 4,
    forma: { split: 0.92, angle: 38, tropism: -0.03, wiggle: 0.2, scaff: 11, kids: 3, lenR: 0.62, rR: 0.5, peak: 0.35 },
    list: { tvar: 'vejcity', leto: '#7ba348', jaro: '#b4d670', podzim: ['#e8c63a', '#dcb52e', '#efd357'], velikost: 0.3, pocet: 7 },
    kura: '#dedbd3',
    feno: { list: [100, 125], barveni: [270, 290], opad: [288, 312] },
  },
  dub: {
    nazev: 'Dub letní', latin: 'Quercus robur', pozn: 'široká rozložitá koruna, roste pomalu a dlouho',
    H: 18, W: 15, k: 0.045, kw: 0.05, kmen: 2.0, d: 1.0, vekVysadby: 5,
    forma: { split: 0.45, angle: 56, tropism: -0.01, wiggle: 0.34, scaff: 6, kids: 3, lenR: 0.72, rR: 0.62, peak: 0.45 },
    list: { tvar: 'vejcity', leto: '#4c7434', jaro: '#9fbf58', podzim: ['#b07a34', '#9a6a30', '#c08d3e'], velikost: 0.6, pocet: 15 },
    kura: '#5f564b',
    feno: { list: [115, 142], barveni: [285, 308], opad: [305, 332] },
  },
  serik: {
    nazev: 'Šeřík (keř)', latin: 'Syringa vulgaris', pozn: 'vzpřímený keř, v květnu voní fialové laty',
    H: 3.2, W: 2.8, k: 0.28, kw: 0.28, kmen: 0.06, d: 0.07, vekVysadby: 3,
    forma: { kmenu: 6, split: 0.1, angle: 22, tropism: 0.01, wiggle: 0.24, scaff: 0, kids: 3, lenR: 0.68, rR: 0.6, peak: 0.6 },
    list: { tvar: 'srdcity', leto: '#4f7d3c', jaro: '#9ac763', podzim: ['#a8a845', '#93983e', '#b5a748'], velikost: 0.22, pocet: 8 },
    kura: '#7a6a58', kvetBarva: '#b48ad6',
    feno: { list: [95, 120], barveni: [290, 306], opad: [300, 322], kvet: [118, 128, 144, 156] },
  },
  tavolnik: {
    nazev: 'Tavolník (keř)', latin: 'Spiraea japonica', pozn: 'nízký kulovitý keř, celé léto růžové květy',
    H: 1.1, W: 1.3, k: 0.5, kw: 0.5, kmen: 0.03, d: 0.03, vekVysadby: 2,
    forma: { kmenu: 9, split: 0.1, angle: 32, tropism: 0.0, wiggle: 0.24, scaff: 0, kids: 3, lenR: 0.62, rR: 0.6, peak: 0.45 },
    list: { tvar: 'kopinaty', leto: '#6b9440', jaro: '#c1cf62', podzim: ['#c96a34', '#d68b3a', '#b9522f'], velikost: 0.15, pocet: 11 },
    kura: '#6b4f3c', kvetBarva: '#e58bb0',
    feno: { list: [88, 112], barveni: [280, 298], opad: [295, 316], kvet: [160, 172, 225, 255] },
  },
  habr: {
    nazev: 'Habr (keř)', latin: 'Carpinus betulus', pozn: 'hustý keř nebo stříhaná stěna',
    H: 2.2, W: 1.8, k: 0.35, kw: 0.35, kmen: 0.04, d: 0.05, vekVysadby: 3,
    forma: { kmenu: 8, split: 0.1, angle: 24, tropism: 0.01, wiggle: 0.26, scaff: 0, kids: 3, lenR: 0.65, rR: 0.6, peak: 0.45 },
    list: { tvar: 'vejcity', leto: '#527f37', jaro: '#a3cc5f', podzim: ['#c99b38', '#b78531', '#a9742d'], velikost: 0.15, pocet: 9 },
    kura: '#6d675e',
    feno: { list: [98, 122], barveni: [285, 305], opad: [318, 345] },
  },
}

/** Letošní jaro – k němu se vztahuje výchozí stáří stromů z katalogu. */
export const LETOS = new Date().getFullYear() + 0.25
export const VYCHOZI_VYSAZENI = LETOS - 8
export const jeGenStrom = (typ: string) => typ in DRUHY_STROMU

// ─────────────────────────── růst ───────────────────────────
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smooth01 = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export interface Rozmery {
  H: number
  W: number
  base: number
  d: number
}

/** Velikost stromu daného stáří (roky). */
export function rozmery(D: DruhStromu, vek: number, sirka = 1, vysoky = false): Rozmery {
  const a = Math.max(0.3, vek)
  const f = (k: number) => Math.pow(1 - Math.exp(-k * a), 1.3)
  const H = 0.3 + (D.H - 0.3) * f(D.k)
  const W = (0.2 + (D.W - 0.2) * f(D.kw)) * sirka
  // vzrostlé školkařské stromy (alejové) mají vyvětvený vysoký kmen
  return { H, W, base: Math.min(D.kmen, H * (vysoky ? 0.55 : 0.42)), d: 0.012 + D.d * Math.pow(1 - Math.exp(-D.k * 0.35 * a), 1.2) }
}

/** Stáří, ve kterém strom daného druhu dorůstá výšky H (inverze růstové křivky). */
function vekZVysky(D: DruhStromu, H: number) {
  const f = Math.min(0.97, Math.max(0.001, (H - 0.3) / (D.H - 0.3)))
  return -Math.log(1 - Math.pow(f, 1 / 1.3)) / D.k
}

export interface VysadbaStromu {
  vysazeno?: number // rok výsadby (zlomkový)
  vyska0?: number // výška při výsadbě (m)
  koruna0?: number // šířka koruny při výsadbě (m) – školkařské stromy mají korunu úzkou, zapěstovanou
  vzrust?: number // vzrůstnost (podnož): 1 = běžná pro druh, 0,35 = zakrslá – přírůstky od výsadby se násobí
}
/** Volby vzrůstnosti (hlavně u ovocných stromů je dána podnoží). */
export const VZRUSTY: { v: number; nazev: string; pozn: string }[] = [
  { v: 0.35, nazev: 'zakrslá (M9)', pozn: 'zůstane malá, plodí už 2.–3. rokem, potřebuje kůl' },
  { v: 0.55, nazev: 'slabě vzrůstná (M26)', pozn: 'malý strom, brzy plodí' },
  { v: 0.75, nazev: 'středně vzrůstná', pozn: 'menší koruna, plodí dřív než běžná' },
  { v: 1, nazev: 'běžná pro druh', pozn: '' },
  { v: 1.25, nazev: 'silně vzrůstná (semenáč)', pozn: 'velký a dlouhověký strom, plodí později' },
]
/** Kolikrát je strom se zadanou vzrůstností menší než běžný stejného stáří (přírůstky od výsadby × vzrůstnost). */
export function meritkoVzrustu(D: DruhStromu, p: VysadbaStromu, r: RustStromu): number {
  const v = p.vzrust ?? 1
  if (v === 1) return 1
  const a0 = p.vyska0 ? vekZVysky(D, p.vyska0) : D.vekVysadby
  const H0 = rozmery(D, a0).H
  const H = rozmery(D, r.vekRustu).H
  return Math.max(0.2, (H0 + (H - H0) * v) / H)
}
/** Rozměry stromu teď včetně vzrůstnosti: výška, průměr koruny, průměr kmene (m). */
export function rozmeryTed(D: DruhStromu, p: VysadbaStromu, r: RustStromu) {
  const vel = velikostStromu(D, r)
  const k = meritkoVzrustu(D, p, r)
  return { H: vel.H * k, W: vel.W * k, d: vel.d * k, k }
}
export interface RustStromu {
  vek: number // skutečné stáří
  vekRustu: number // stáří, kterému odpovídá velikost (po přesazení strom nejdřív zakořeňuje)
  sirka: number // násobek přirozené šířky koruny
  vysoky: boolean
  odVysadby: number
  vysazen: boolean
}
/** Růst stromu: výsadba v dané velikosti, první rok(y) hlavně zakořeňuje, úzká koruna se postupně rozšiřuje. */
export function rustStromu(D: DruhStromu, p: VysadbaStromu, t: number): RustStromu {
  const a0 = p.vyska0 ? vekZVysky(D, p.vyska0) : D.vekVysadby
  const od = t - (p.vysazeno ?? VYCHOZI_VYSAZENI)
  const dt = Math.max(0, od)
  const H0 = p.vyska0 ?? rozmery(D, a0).H
  const L = H0 >= 3 ? 1 : 0.5 // doba zakořeňování (velký strom déle)
  const dtR = dt <= L ? 0.15 * dt : 0.15 * L + (dt - L)
  const vekRustu = a0 + dtR
  let sirka = 1
  if (p.koruna0) {
    const k0 = p.koruna0 / rozmery(D, a0).W
    // úzká (zapěstovaná) koruna se postupně rozšiřuje k přirozené; široká drží šířku, dokud ji strom nedoroste
    sirka = k0 <= 1 ? 1 - (1 - k0) * Math.exp(-dtR / 6) : Math.max(1, p.koruna0 / rozmery(D, vekRustu).W)
  }
  return { vek: a0 + dt, vekRustu, sirka, vysoky: !!p.koruna0, odVysadby: dt, vysazen: od >= 0 }
}
/** Přirozená šířka koruny stromu dané výšky při výsadbě (bez zapěstování). */
export const prirozenaKoruna = (D: DruhStromu, vyska0?: number) => rozmery(D, vyska0 ? vekZVysky(D, vyska0) : D.vekVysadby).W
/** Výška a šířka koruny teď. */
export const velikostStromu = (D: DruhStromu, r: RustStromu) => rozmery(D, r.vekRustu, r.sirka, r.vysoky)

export const let_ = (n: number) => {
  const r = Math.round(n)
  return `${r} ${r === 1 ? 'rok' : r >= 2 && r <= 4 ? 'roky' : 'let'}`
}

// ─────────────────────────── roční období ───────────────────────────
export interface StavObdobi {
  raseni: number // 0–1
  jaro: number // jak moc jsou listy ještě světle jarní
  barveni: number
  opad: number
  kvet: number // hustota květů 0–1
  plod: number // −1 = žádné, jinak zralost 0–1
}

export function fenologie(D: DruhStromu, den: number): StavObdobi {
  const F = D.feno
  const r = (a: number, b: number) => clamp01((den - a) / (b - a))
  let kvet = 0
  if (F.kvet) {
    const [a, b, c, e] = F.kvet
    kvet = den < a || den > e ? 0 : den < b ? r(a, b) : den <= c ? 1 : 1 - r(c, e)
  }
  const plod = F.plod && den >= F.plod[0] && den <= F.plod[2] ? r(F.plod[0], F.plod[1]) : -1
  return { raseni: r(F.list[0], F.list[1]), jaro: 1 - r(F.list[0], F.list[1] + 25), barveni: r(F.barveni[0], F.barveni[1]), opad: r(F.opad[0], F.opad[1]), kvet, plod }
}

/** Krátký popis, co strom zrovna dělá. */
export function popisObdobi(D: DruhStromu, den: number, vek: number): { ikona: string; text: string } {
  const s = fenologie(D, den)
  const plodi = D.plod && D.plodnost !== undefined && vek >= D.plodnost - 0.5
  if (s.kvet > 0.15) return { ikona: '🌸', text: s.raseni < 0.2 ? 'kvete (ještě bez listí)' : 'kvete' }
  if (plodi && s.plod >= 0.75) return { ikona: D.plod!.ikona, text: 'zralé plody' }
  if (s.opad >= 1 || s.raseni <= 0) return { ikona: '·', text: 'bez listí' }
  if (s.opad > 0.15) return { ikona: '🍂', text: 'opadává' }
  if (s.barveni > 0.2) return { ikona: '🍁', text: 'barví se' }
  if (s.raseni < 1) return { ikona: '🌱', text: 'raší' }
  if (plodi && s.plod >= 0) return { ikona: '🌿', text: 'olistěný, dozrávají plody' }
  return { ikona: '🌿', text: 'olistěný' }
}

// ─────────────────────────── kostra ───────────────────────────
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function seedZId(id: string) {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return h >>> 0
}

interface ListK {
  p: THREE.Vector3
  hb: THREE.Vector3 // začátek větve, ze které list roste (pro „vyrůstání“)
  q: THREE.Quaternion
  s: number
  lvl: number
  r1: number // pořadí barvení a opadu
  r2: number // plod / barva na podzim
  r3: number // květ
}

interface Kostra {
  cen: Float32Array
  off: Float32Array
  bpt: Float32Array
  lvl: Uint8Array
  nor: Float32Array
  idx: number[]
  listy: ListK[]
}

const D2R = Math.PI / 180
const kostry = new Map<string, Kostra>()

function rostiKostru(D: DruhStromu, seed: number): Kostra {
  const F = D.forma
  const R = rng(seed)
  const V = THREE.Vector3
  const H = D.H, W = D.W, base = D.kmen
  const crownH = Math.max(0.5, H - base)
  const cen: number[] = [], off: number[] = [], bpt: number[] = [], lvl: number[] = [], nor: number[] = [], idx: number[] = []
  const listy: ListK[] = []
  const levels = 4
  const radAt = (t: number) => {
    const c = F.peak
    const k = t < c ? (c - t) / c : (t - c) / (1 - c)
    return (W / 2) * Math.sqrt(Math.max(0, 1 - k * k))
  }
  const inside = (p: THREE.Vector3) => {
    const t = (p.y - base) / crownH
    if (t < -0.08 || t > 1) return false
    return Math.hypot(p.x, p.z) <= radAt(clamp01(t)) + 1e-6 || (t < 0 && Math.hypot(p.x, p.z) < 0.3)
  }
  const reach = (p: THREE.Vector3, dir: THREE.Vector3, max: number) => {
    const q = new V()
    let L = 0
    const st = Math.max(0.05, W / 60)
    while (L < max) {
      q.copy(dir).multiplyScalar(L + st).add(p)
      if (!inside(q)) break
      L += st
    }
    return L
  }
  let nv = 0
  const tube = (pts: THREE.Vector3[], rads: number[], lv: number, bp: THREE.Vector3) => {
    const n = rads[0] > 0.06 ? 7 : rads[0] > 0.016 ? 5 : 3
    const b0 = nv
    const Tn = pts.map((_, i) => new V().subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize())
    let N = (Math.abs(Tn[0].y) < 0.9 ? new V(0, 1, 0) : new V(1, 0, 0)).cross(Tn[0]).normalize()
    for (let i = 0; i < pts.length; i++) {
      if (i > 0) {
        const ax = new V().crossVectors(Tn[i - 1], Tn[i])
        const sn = ax.length()
        if (sn > 1e-6) N.applyAxisAngle(ax.normalize(), Math.atan2(sn, Tn[i - 1].dot(Tn[i])))
      }
      const B = new V().crossVectors(Tn[i], N).normalize()
      N = new V().crossVectors(B, Tn[i]).normalize()
      for (let k = 0; k < n; k++) {
        const th = (k / n) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th)
        const dx = N.x * c + B.x * s, dy = N.y * c + B.y * s, dz = N.z * c + B.z * s, r = rads[i]
        nor.push(dx, dy, dz)
        cen.push(pts[i].x, pts[i].y, pts[i].z)
        off.push(dx * r, dy * r, dz * r)
        bpt.push(bp.x, bp.y, bp.z)
        lvl.push(lv)
        nv++
      }
    }
    for (let i = 0; i < pts.length - 1; i++)
      for (let k = 0; k < n; k++) {
        const k2 = (k + 1) % n
        const A = b0 + i * n + k, Bq = b0 + i * n + k2, Cq = b0 + (i + 1) * n + k, Dq = b0 + (i + 1) * n + k2
        idx.push(A, Bq, Cq, Bq, Dq, Cq)
      }
  }
  const eu = new THREE.Euler()
  const addLeaves = (pts: THREE.Vector3[], n: number, lv: number, hb: THREE.Vector3) => {
    for (let i = 0; i < n; i++) {
      const t = 0.3 + 0.7 * R()
      const k = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1)))
      const f = t * (pts.length - 1) - k
      const p = new V().lerpVectors(pts[k], pts[k + 1], Math.min(1, f))
      const sp = D.list.velikost * 0.6
      p.x += (R() - 0.5) * sp
      p.y += (R() - 0.5) * sp * 0.8
      p.z += (R() - 0.5) * sp
      eu.set(-0.5 + R() * 1.5, R() * Math.PI * 2, (R() - 0.5) * 1.2, 'YXZ')
      listy.push({ p, hb: hb.clone(), q: new THREE.Quaternion().setFromEuler(eu), s: D.list.velikost * (0.75 + R() * 0.5), lvl: lv, r1: R(), r2: R(), r3: R() })
    }
  }
  const perp = (dir: THREE.Vector3) => new V().crossVectors(dir, Math.abs(dir.y) < 0.9 ? new V(0, 1, 0) : new V(1, 0, 0)).normalize()

  const branch = (p: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, level: number, parentR: number) => {
    const nSeg = len > 2 ? 4 : 3
    const pts = [p.clone()]
    const rads = [r * 1.08]
    const d0 = dir.clone()
    let cur = p.clone()
    const terminal = level >= levels
    for (let i = 1; i <= nSeg; i++) {
      d0.x += (R() - 0.5) * F.wiggle
      d0.z += (R() - 0.5) * F.wiggle
      d0.y += (R() - 0.5) * F.wiggle * 0.5 + F.tropism
      d0.normalize()
      cur = cur.clone().addScaledVector(d0, len / nSeg)
      pts.push(cur.clone())
      rads.push(r * (1 - ((terminal ? 0.85 : 0.3) * i) / nSeg))
    }
    const back = p.clone().addScaledVector(dir, -Math.min(0.5 * parentR, 0.25))
    tube([back, ...pts], [rads[0], ...rads], level, p)
    if (level >= 1) addLeaves(pts, terminal ? D.list.pocet : Math.ceil(D.list.pocet * 0.6), level, p)
    if (terminal) return
    const nk = F.kids + (R() < 0.5 ? 1 : 0)
    let az = R() * Math.PI * 2
    for (let c = 0; c < nk; c++) {
      const t = 0.3 + (0.7 * (c + 0.5 + (R() - 0.5) * 0.6)) / nk
      const k = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1)))
      const p0 = new V().lerpVectors(pts[k], pts[k + 1], t * (pts.length - 1) - k)
      const pd = new V().subVectors(pts[k + 1], pts[k]).normalize()
      az += 2.39996
      const ang = (30 + R() * 25) * D2R
      const e1 = perp(pd), e2 = new V().crossVectors(pd, e1)
      const cd = pd.clone().multiplyScalar(Math.cos(ang)).addScaledVector(e1, Math.sin(ang) * Math.cos(az)).addScaledVector(e2, Math.sin(ang) * Math.sin(az)).normalize()
      const L = Math.min(len * F.lenR * (0.8 + 0.4 * R()), reach(p0, cd, len * 1.2) * 0.96)
      if (L > 0.15) branch(p0, cd, L, Math.max(0.005, r * F.rR), level + 1, r)
    }
    const L2 = Math.min(len * F.lenR, reach(cur, d0, len) * 0.95)
    if (L2 > 0.18) branch(cur, d0, L2, Math.max(0.005, rads[rads.length - 1] * 0.95), level + 1, rads[rads.length - 1])
  }

  const r0 = Math.max(0.03, D.d / 2)
  const O = new V(0, 0, 0)
  if (F.kmenu) {
    // vícekmen ze země
    let az = R() * 6.28
    for (let i = 0; i < F.kmenu; i++) {
      az += 2.39996
      const ang = (F.angle + (R() - 0.5) * 16) * D2R
      const dir = new V(Math.sin(ang) * Math.cos(az), Math.cos(ang), Math.sin(ang) * Math.sin(az)).normalize()
      const L = reach(new V(0, 0.02, 0), dir, H * 1.5)
      if (L > 0.2) branch(O.clone(), dir, L * 0.72, r0 * (0.55 + 0.2 * R()), 1, r0)
    }
  } else {
    const top = base + crownH * F.split
    const nT = 6
    let p = O.clone()
    const lead = [p.clone()]
    const leadR = [r0 * 1.15]
    for (let i = 1; i <= nT; i++) {
      p = new V((R() - 0.5) * 0.05 * i, (top * i) / nT, (R() - 0.5) * 0.05 * i)
      lead.push(p.clone())
      leadR.push(r0 * (1 - (0.45 * i) / nT))
    }
    if (F.split > 0.8) {
      lead.push(new V(p.x * 0.5, H - 0.2, 0))
      leadR.push(r0 * 0.1)
    }
    tube(lead, leadR, 0, O)
    const leadAt = (y: number) => {
      for (let i = 1; i < lead.length; i++)
        if (lead[i].y >= y) {
          const t = (y - lead[i - 1].y) / Math.max(1e-6, lead[i].y - lead[i - 1].y)
          return { p: new V().lerpVectors(lead[i - 1], lead[i], t), r: leadR[i - 1] + (leadR[i] - leadR[i - 1]) * t }
        }
      return { p: lead[lead.length - 1].clone(), r: leadR[leadR.length - 1] }
    }
    const nS = F.scaff
    let az = R() * 6.28
    for (let i = 0; i < nS; i++) {
      // kosterní větve rozložené podél vůdčího výhonu od nasazení koruny až k jeho konci
      const t = F.split > 0.8 ? 0.08 + (0.82 * (i + R() * 0.5)) / nS : (i + 0.3 + R() * 0.5) / nS
      const y = base + (top - base) * Math.min(1, t)
      const la = leadAt(Math.max(base + 0.05, Math.min(top - 0.05, y)))
      az += 2.39996
      const ang = (F.angle + (R() - 0.5) * 14) * D2R * (1 - 0.35 * t * (F.split > 0.3 ? 1 : 0.3))
      const dir = new V(Math.sin(ang) * Math.cos(az), Math.cos(ang), Math.sin(ang) * Math.sin(az)).normalize()
      const L = reach(la.p, dir, W + crownH) * (0.88 + 0.1 * R())
      if (L > 0.2) branch(la.p, dir, L * 0.75, Math.min(la.r * 0.92, r0 * (F.split > 0.8 ? 0.42 : 0.55)), 1, la.r)
    }
    if (F.split > 0.8) addLeaves(lead.slice(-2), D.list.pocet * 2, 2, lead[lead.length - 2])
  }
  return { cen: new Float32Array(cen), off: new Float32Array(off), bpt: new Float32Array(bpt), lvl: new Uint8Array(lvl), nor: new Float32Array(nor), idx, listy }
}

function kostra(druh: string, seed: number) {
  const k = `${druh}|${seed}`
  let K = kostry.get(k)
  if (!K) {
    K = rostiKostru(DRUHY_STROMU[druh], seed)
    kostry.set(k, K)
  }
  return K
}

// ─────────────────────────── textury a materiály ───────────────────────────
function platno(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function texturaListu(tvar: TvarListu) {
  const c = platno(128, 128)
  const g = c.getContext('2d')!
  let seed = tvar.length * 97 + 13
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const vypln = (len: number) => {
    const gr = g.createLinearGradient(0, 0, 0, -len)
    gr.addColorStop(0, '#d9e3cf')
    gr.addColorStop(1, '#ffffff')
    g.fillStyle = gr
    g.fill()
  }
  const zilka = (len: number) => {
    g.strokeStyle = 'rgba(60,70,50,0.45)'
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(0, -len * 0.9)
    g.stroke()
  }
  const list = (x: number, y: number, len: number, wid: number, ang: number) => {
    g.save()
    g.translate(x, y)
    g.rotate(ang)
    g.beginPath()
    g.moveTo(0, 0)
    g.bezierCurveTo(-wid, -len * 0.2, -wid * 0.8, -len * 0.8, 0, -len)
    g.bezierCurveTo(wid * 0.8, -len * 0.8, wid, -len * 0.2, 0, 0)
    vypln(len)
    zilka(len)
    g.restore()
  }
  const vejir = (x: number, y: number, r: number, ang: number) => {
    g.save()
    g.translate(x, y)
    g.rotate(ang)
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(-1.5, -r * 0.35)
    const a0 = -Math.PI / 2 - 0.95, a1 = -Math.PI / 2 + 0.95
    g.lineTo(Math.cos(a0) * r, Math.sin(a0) * r)
    // vlnitý okraj se zářezem uprostřed (dvoulaločný list)
    for (let i = 0; i <= 12; i++) {
      const a = a0 + ((a1 - a0) * i) / 12
      const rr = r * (i === 6 ? 0.72 : 0.97 + 0.03 * Math.sin(i * 2.1))
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
    }
    g.lineTo(1.5, -r * 0.35)
    g.closePath()
    vypln(r)
    g.restore()
  }
  const dlan = (x: number, y: number, r: number, ang: number) => {
    g.save()
    g.translate(x, y)
    g.rotate(ang)
    g.beginPath()
    const n = 7
    for (let i = 0; i <= n * 2; i++) {
      const a = -Math.PI / 2 + ((i / (n * 2)) * 2 - 1) * Math.PI * 0.92
      const rr = i % 2 === 0 ? r * (i === n ? 1 : 0.75 + 0.2 * Math.cos(((i - n) / n) * 1.6)) : r * 0.28
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr - r * 0.15
      i ? g.lineTo(px, py) : g.moveTo(px, py)
    }
    g.closePath()
    vypln(r)
    g.restore()
  }
  const srdce = (x: number, y: number, r: number, ang: number) => {
    g.save()
    g.translate(x, y)
    g.rotate(ang)
    // řapík u spodního zářezu, dva oblé laloky, krátká špička; jemně pilovitý okraj
    const body: [number, number][] = []
    for (let i = 0; i <= 40; i++) {
      const t = (i / 40) * Math.PI * 2
      const hx = 16 * Math.sin(t) ** 3
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
      const z = 1 + (i % 2 ? 0.035 : 0)
      body.push([(hx / 17) * r * z, ((-hy - 5) / 17) * r * z])
    }
    g.beginPath()
    body.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)))
    g.closePath()
    vypln(r * 1.6)
    zilka(r * 1.4)
    g.restore()
  }
  g.strokeStyle = '#8a7a5a'
  if (tvar === 'srdcity') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rnd() * 0.5
      srdce(64 + Math.sin(a) * 30, 64 - Math.cos(a) * 30, 20 + rnd() * 5, a + Math.PI)
    }
  } else if (tvar === 'vejcity' || tvar === 'kopinaty') {
    const n = tvar === 'kopinaty' ? 9 : 7
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.4
      const len = (tvar === 'kopinaty' ? 46 : 36) + rnd() * 10
      list(64 + Math.sin(a) * 6, 64 - Math.cos(a) * 6, len, tvar === 'kopinaty' ? 7 : 16, a)
    }
  } else if (tvar === 'vejir') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rnd() * 0.5
      vejir(64 + Math.sin(a) * 10, 64 - Math.cos(a) * 10, 24 + rnd() * 8, a)
    }
  } else if (tvar === 'dlanity') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + rnd() * 0.4
      dlan(64 + Math.sin(a) * 26, 64 - Math.cos(a) * 26, 22 + rnd() * 6, a)
    }
  } else {
    // zpeřené listy ořešáku
    for (const [x0, y0, ang] of [[64, 120, 0], [30, 100, -0.6], [98, 100, 0.6]] as const) {
      g.save()
      g.translate(x0, y0)
      g.rotate(ang)
      g.lineWidth = 2
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(0, -96)
      g.stroke()
      for (let k = 0; k < 3; k++) {
        const y = -30 - k * 22
        list(0, y, 26, 9, -1.15)
        list(0, y, 26, 9, 1.15)
      }
      list(0, -96, 28, 10, 0)
      g.restore()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function texturaKvetu() {
  const c = platno(128, 128)
  const g = c.getContext('2d')!
  let seed = 4242
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 44
    const x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = 8 + rnd() * 4
    g.fillStyle = '#ffffff'
    for (let k = 0; k < 5; k++) {
      const b = (k / 5) * Math.PI * 2 + a
      g.beginPath()
      g.arc(x + Math.cos(b) * r * 0.55, y + Math.sin(b) * r * 0.55, r * 0.55, 0, Math.PI * 2)
      g.fill()
    }
    g.fillStyle = '#f2d36b'
    g.beginPath()
    g.arc(x, y, r * 0.28, 0, Math.PI * 2)
    g.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

interface Materialy {
  kura: THREE.MeshStandardMaterial
  list: THREE.MeshLambertMaterial
  listHloubka: THREE.MeshDepthMaterial
  kvet?: THREE.MeshLambertMaterial
  kvetHloubka?: THREE.MeshDepthMaterial
  plod?: THREE.MeshStandardMaterial
}
const materialy = new Map<string, Materialy>()
const texturyListu = new Map<TvarListu, THREE.Texture>()
let texKvetu: THREE.Texture | null = null
const LIST_GEO = new THREE.PlaneGeometry(1, 1)
const PLOD_GEO = new THREE.IcosahedronGeometry(1, 1)

function materialyDruhu(druh: string): Materialy {
  let m = materialy.get(druh)
  if (m) return m
  const D = DRUHY_STROMU[druh]
  let tex = texturyListu.get(D.list.tvar)
  if (!tex) {
    tex = texturaListu(D.list.tvar)
    texturyListu.set(D.list.tvar, tex)
  }
  const hloubka = (map: THREE.Texture) => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.45 })
  m = {
    kura: new THREE.MeshStandardMaterial({ color: D.kura, roughness: 0.95 }),
    list: new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide }),
    listHloubka: hloubka(tex),
  }
  if (D.kvetBarva) {
    texKvetu ??= texturaKvetu()
    m.kvet = new THREE.MeshLambertMaterial({ map: texKvetu, color: D.kvetBarva, alphaTest: 0.45, side: THREE.DoubleSide })
    m.kvetHloubka = hloubka(texKvetu)
  }
  if (D.plod) m.plod = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45 })
  materialy.set(druh, m)
  return m
}

// ─────────────────────────── strom ve scéně ───────────────────────────
interface StavStromu {
  druh: string
  D: DruhStromu
  K: Kostra
  geo: THREE.BufferGeometry
  vetve: THREE.Mesh
  listy: THREE.InstancedMesh
  kvety: THREE.InstancedMesh | null
  plody: THREE.InstancedMesh | null
  plodIdx: number[] // které listy nesou plod
  vek: number
  klic?: string
  den: number
  rozm: Rozmery
  kx: number // dorovnání šířky kostry na zadanou korunu
  ky: number // dorovnání výšky (nad kmenem)
}

/** Výška po dorovnání: kmen beze změny, koruna natažená na zadanou výšku. */
const dorovnejY = (st: StavStromu, y: number) => (y <= st.rozm.base ? y : st.rozm.base + (y - st.rozm.base) * st.ky)

/** Postaví strom (kostru určuje seed – každý strom je jiný). Stáří a období nastavuje pozujStrom. */
export function postavStrom(druh: string, seed: number): THREE.Group {
  const D = DRUHY_STROMU[druh]
  const K = kostra(druh, seed)
  const M = materialyDruhu(druh)
  const g = new THREE.Group()
  g.name = 'strom'
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(K.cen.length), 3))
  geo.setAttribute('normal', new THREE.BufferAttribute(K.nor, 3))
  geo.setIndex(K.idx)
  const vetve = new THREE.Mesh(geo, M.kura)
  vetve.castShadow = vetve.receiveShadow = true
  g.add(vetve)
  const n = K.listy.length
  const listy = new THREE.InstancedMesh(LIST_GEO, M.list, n)
  listy.customDepthMaterial = M.listHloubka
  listy.castShadow = listy.receiveShadow = true
  listy.setColorAt(0, new THREE.Color())
  g.add(listy)
  let kvety: THREE.InstancedMesh | null = null
  if (M.kvet) {
    kvety = new THREE.InstancedMesh(LIST_GEO, M.kvet, n)
    kvety.customDepthMaterial = M.kvetHloubka!
    kvety.castShadow = true
    g.add(kvety)
  }
  let plody: THREE.InstancedMesh | null = null
  const plodIdx: number[] = []
  if (D.plod && M.plod) {
    K.listy.forEach((l, i) => l.r2 < D.plod!.podil && plodIdx.push(i))
    plody = new THREE.InstancedMesh(PLOD_GEO, M.plod, Math.max(1, plodIdx.length))
    plody.setColorAt(0, new THREE.Color())
    plody.castShadow = true
    g.add(plody)
  }
  const st: StavStromu = { druh, D, K, geo, vetve, listy, kvety, plody, plodIdx, vek: -1, den: -1, rozm: rozmery(D, 1), kx: 1, ky: 1 }
  g.userData.strom = st
  pozujStrom(g, 8, 200)
  return g
}

export function stromVeSkupine(o: THREE.Object3D): THREE.Group | null {
  const s = o.getObjectByName('strom')
  return s && s.userData.strom ? (s as THREE.Group) : null
}

/** Výška stromu (pro umístění popisku). */
export const vyskaStromu = (g: THREE.Group) => (g.userData.strom as StavStromu).rozm.H

const _m = new THREE.Matrix4()
const _p = new THREE.Vector3()
const _s = new THREE.Vector3()
const _q = new THREE.Quaternion()
const _c = new THREE.Color()
const _c2 = new THREE.Color()

/** Nastaví stáří (roky) a den v roce. */
export function pozujStrom(g: THREE.Group, vek: number, den: number, sirka = 1, vysoky = false) {
  const st = g.userData.strom as StavStromu
  const klic = `${vek.toFixed(3)}|${sirka.toFixed(3)}|${vysoky}`
  const zmenaVeku = st.klic !== klic
  if (!zmenaVeku && st.den === den) return
  st.klic = klic
  const { D, K } = st
  const M = { H: D.H, W: D.W, base: D.kmen, d: D.d }
  const dims = rozmery(D, vek, sirka, vysoky)
  const s = dims.H / M.H
  const f = [1, 1, smooth01(0.1, 0.25, s), smooth01(0.25, 0.48, s), smooth01(0.45, 0.72, s)]
  const sx = dims.W / M.W
  const cr = (dims.H - dims.base) / Math.max(0.1, M.H - M.base)
  const mapY = (y: number) => (y <= M.base ? (y * dims.base) / M.base : dims.base + (y - M.base) * cr)
  st.rozm = dims

  if (zmenaVeku) {
    const rs = Math.pow(dims.d / M.d, 0.8)
    const P = st.geo.attributes.position.array as Float32Array
    const C = K.cen, Of = K.off, B = K.bpt, L = K.lvl
    // 1) osy větví bez tloušťky + jejich skutečný rozsah
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y1 = 0
    for (let i = 0, n = L.length; i < n; i++) {
      const fl = f[L[i]], j = 3 * i, bx = B[j], by = B[j + 1], bz = B[j + 2]
      const x = (bx + (C[j] - bx) * fl) * sx, y = mapY(by + (C[j + 1] - by) * fl), z = (bz + (C[j + 2] - bz) * fl) * sx
      P[j] = x
      P[j + 1] = y
      P[j + 2] = z
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (z < z0) z0 = z
      if (z > z1) z1 = z
      if (y > y1) y1 = y
    }
    // 2) dorovnat na zadanou výšku a šířku koruny (kostra nikdy přesně nevyplní obálku, mladé větve jsou zatažené)
    const sirkaKostry = (x1 - x0 + (z1 - z0)) / 2
    st.kx = sirkaKostry > 0.05 ? Math.min(1.6, Math.max(0.7, dims.W / sirkaKostry)) : 1
    st.ky = y1 > dims.base + 0.05 ? Math.min(1.4, Math.max(0.8, (dims.H - dims.base) / (y1 - dims.base))) : 1
    for (let i = 0, n = L.length; i < n; i++) {
      const j = 3 * i
      const k = rs * (L[i] >= 2 ? f[L[i]] : 1)
      P[j] = P[j] * st.kx + Of[j] * k
      P[j + 1] = dorovnejY(st, P[j + 1]) + Of[j + 1] * k
      P[j + 2] = P[j + 2] * st.kx + Of[j + 2] * k
    }
    st.geo.attributes.position.needsUpdate = true
  }
  const koule = new THREE.Sphere(new THREE.Vector3(0, dims.H / 2, 0), Math.max(dims.H, dims.W) * 0.75 + 0.5)
  st.geo.boundingSphere = koule

  // listy, květy, plody
  const fe = fenologie(D, den)
  const ls = 0.5 + 0.5 * Math.min(1, s * 1.4)
  const plodnost = D.plodnost === undefined ? 0 : clamp01((vek - (D.plodnost - 1)) / 3)
  const kvetnost = D.plodnost === undefined ? 1 : Math.max(0.15, plodnost)
  const leto = new THREE.Color(D.list.leto), jaro = new THREE.Color(D.list.jaro)
  const podzim = D.list.podzim.map((c) => new THREE.Color(c))
  const velList = 0.25 + 0.75 * fe.raseni
  const pozice: THREE.Vector3[] = new Array(K.listy.length)
  const vahy: number[] = new Array(K.listy.length)
  let nl = 0, nk = 0
  for (let i = 0; i < K.listy.length; i++) {
    const lf = K.listy[i]
    const fl = f[lf.lvl]
    const w = lf.lvl >= 4 ? fl : fl * (lf.lvl <= 1 ? 1 - f[2] : Math.max(0.3, 1 - f[lf.lvl + 1]))
    vahy[i] = w
    if (w < 0.03) continue
    const py = dorovnejY(st, mapY(lf.hb.y + (lf.p.y - lf.hb.y) * fl))
    const sxk = sx * st.kx
    const p = new THREE.Vector3((lf.hb.x + (lf.p.x - lf.hb.x) * fl) * sxk, py, (lf.hb.z + (lf.p.z - lf.hb.z) * fl) * sxk)
    pozice[i] = p
    // list
    if (fe.raseni > 0 && lf.r1 >= fe.opad) {
      const sc = lf.s * w * ls * velList
      _s.set(sc, sc, sc)
      st.listy.setMatrixAt(nl, _m.compose(p, lf.q, _s))
      _c.copy(leto).lerp(jaro, fe.jaro)
      const b = clamp01(fe.barveni * 1.5 - lf.r1 * 0.5)
      if (b > 0) _c.lerp(podzim[Math.floor(lf.r2 * podzim.length) % podzim.length], b)
      const v = 0.9 + lf.r3 * 0.2
      _c.multiplyScalar(v)
      st.listy.setColorAt(nl, _c)
      nl++
    }
    // květ
    if (st.kvety && fe.kvet > 0 && lf.r3 < fe.kvet * 0.85 * kvetnost) {
      const sc = lf.s * w * ls * 0.75 * (0.6 + 0.4 * fe.kvet)
      _s.set(sc, sc, sc)
      _q.copy(lf.q)
      st.kvety.setMatrixAt(nk++, _m.compose(p, _q, _s))
    }
  }
  st.listy.count = nl
  st.listy.instanceMatrix.needsUpdate = true
  if (st.listy.instanceColor) st.listy.instanceColor.needsUpdate = true
  st.listy.boundingSphere = koule
  if (st.kvety) {
    st.kvety.count = nk
    st.kvety.instanceMatrix.needsUpdate = true
    st.kvety.boundingSphere = koule
  }
  if (st.plody && D.plod) {
    let np = 0
    if (fe.plod >= 0 && plodnost > 0) {
      const zelena = new THREE.Color(D.plod.zelena), zrala = new THREE.Color(D.plod.zrala)
      const zr = smooth01(0.45, 1, fe.plod)
      for (const i of st.plodIdx) {
        const lf = K.listy[i]
        const p = pozice[i]
        if (!p || vahy[i] < 0.3 || lf.r2 >= D.plod.podil * plodnost) continue
        const r = D.plod.r * (0.35 + 0.65 * fe.plod) * (0.85 + lf.r3 * 0.3) * 1.6 // o něco větší, ať jsou vidět
        const pr = D.plod.protazeni ?? 1.05
        _p.set(p.x, p.y - lf.s * 0.25 - r * pr, p.z)
        _s.set(r, r * pr, r)
        st.plody.setMatrixAt(np, _m.compose(_p, _q.identity(), _s))
        _c2.copy(zelena).lerp(zrala, clamp01(zr * (0.8 + lf.r1 * 0.4)))
        st.plody.setColorAt(np, _c2)
        np++
      }
    }
    st.plody.count = np
    st.plody.instanceMatrix.needsUpdate = true
    if (st.plody.instanceColor) st.plody.instanceColor.needsUpdate = true
    st.plody.boundingSphere = koule
  }
  st.vek = vek
  st.den = den
}

/** Materiál olistění (jedna větvička s listy na čtverci) – pro živé ploty, záhony a jehličnany. */
export function materialListi(tvar: TvarListu) {
  let tex = texturyListu.get(tvar)
  if (!tex) texturyListu.set(tvar, (tex = texturaListu(tvar)))
  return {
    list: new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide }),
    hloubka: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.45 }),
  }
}
