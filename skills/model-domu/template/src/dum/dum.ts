// ═══════════════════════════════════════════════════════════════════════════════
//  DATA DOMU – tento soubor popisuje celý dům. Ostatní kód z něj jen staví model.
//  Teď je tu UKÁZKOVÝ dům (vymyšlený). Při stavbě vlastního domu se přepíše podle výkresů.
//
//  Souřadnice v metrech jako na výkrese půdorysu: x doprava, z dolů, y nahoru.
//  [0, 0] = levý horní vnější roh domu. ±0,000 = čistá podlaha 1. NP.
//  Kóty z výkresu jsou v mm → děl tisícem (nebo použij kota(1250, 300) = 1,55).
// ═══════════════════════════════════════════════════════════════════════════════
import type { Dum, Kvadr, Polozka } from '../engine/typy'
import { balkonove, dvere, obdelnik, obvod, okno, posuvne, pruchod, stena, vstupni } from '../engine/pomocnici'
import nabytek from './nabytek.json'

// ── výšky (z řezu) ──
const P1 = 0 // 1. NP
const V1 = 2.86 // konstrukční výška 1. NP (= 16 × 178,75 mm schodiště)
const P2 = P1 + V1 // 2. NP
const V2 = 2.75

// ── obvod domu po vnějším líci (vč. zateplení): 11,0 × 8,5 m ──
const OBVOD: [number, number][] = [[0, 0], [11, 0], [11, 8.5], [0, 8.5]]
// obvodová stěna: 300 mm zdivo + 150 mm zateplení s omítkou
const ZDIVO = { tl: 0.45, fasada: { tl: 0.15, material: 'omitkaBila', odY: -0.3 } }
// vnitřní líc obvodových stěn: x 0,45 … 10,55; z 0,45 … 8,05
// obrys podlaží (desky) = vnější líc zdiva bez zateplení
const DESKA = obdelnik(0.15, 0.15, 10.85, 8.35)
// schodiště do L v hale: 6 výšek na podestu v rohu, pak 10 výšek podél horní stěny
const STUPEN = { sirka: 0.9, vyskaStupne: V1 / 16, hloubkaStupne: 0.26 }
const PODESTA = 6 * STUPEN.vyskaStupne

/** Hadice podlahového topení: smyčky tam a zpět v obdélníku. */
function had(x1: number, z1: number, x2: number, z2: number, y: number, roztec = 0.3): [number, number, number][] {
  const b: [number, number, number][] = []
  for (let z = z1, tam = true; z <= z2 + 1e-6; z += roztec, tam = !tam) b.push([tam ? x1 : x2, y, z], [tam ? x2 : x1, y, z])
  return b
}
const PERGOLA: Kvadr[] = [
  ...[1.7, 4.1, 6.5].map((x): Kvadr => ({ od: [x, -0.02, 11.1], do: [x + 0.14, 2.5, 11.24], material: 'modrin', popis: 'Sloupek pergoly' })),
  { od: [1.5, 2.5, 11.08], do: [6.84, 2.68, 11.26], material: 'modrin', popis: 'Vaznice pergoly' },
  { od: [1.5, 2.5, 8.5], do: [6.84, 2.68, 8.62], material: 'modrin', popis: 'Vaznice pergoly' },
  ...Array.from({ length: 14 }, (_, i): Kvadr => ({ od: [1.62 + i * 0.39, 2.68, 8.5], do: [1.68 + i * 0.39, 2.82, 11.5], material: 'modrin', popis: 'Lamela pergoly' })),
]

export const DUM: Dum = {
  nazev: 'Ukázkový dům',
  poloha: { lat: 49.8, lon: 15.5, azimutSeveru: 0 }, // výkres má sever nahoře
  barvy: { ram: '#3b3e42' },

  podlazi: [
    { id: '1NP', nazev: '1. NP', uroven: P1, vyska: V1, strop: 0.25, obrys: DESKA },
    {
      id: '2NP', nazev: '2. NP', uroven: P2, vyska: V2, strop: 0.3, obrys: DESKA,
      otvoryVPodlaze: [[[4.26, 0.45], [7.5375, 0.45], [7.5375, 2.3], [6.55, 2.3], [6.55, 1.4], [4.26, 1.4]]], // nad schodištěm
    },
  ],

  steny: [
    // ── 1. NP ── hrany obvodu: 0 = horní (zleva doprava), 1 = pravá (shora dolů), 2 = dolní (zprava doleva), 3 = levá (zdola nahoru)
    ...obvod('1NP', OBVOD, {
      ...ZDIVO,
      otvory: {
        0: [okno(1.2, 1.2, 1.5), okno(6.6, 0.8, 0.8, 1.75, { popis: 'nad podestou' }), okno(8.5, 0.9, 0.9, 1.3)],
        1: [vstupni(2.8, 1.0, 2.1, { popis: 'vchod' }), okno(5.6, 1.2, 1.2, 1.0)],
        2: [okno(0.8, 1.5, 1.2, 1.1, { popis: 'nad linkou' }), posuvne(4.5, 3.0, 2.2, { popis: 'na terasu' })],
        3: [okno(1.5, 1.5, 1.5, 0.9), okno(5.5, 1.2, 1.5, 0.9)],
      },
    }),
    // nosná stěna v ose z = 4,6 (300 mm) – průchod z haly do obýváku
    stena('1NP', [0.45, 4.6], [10.55, 4.6], 0.3, [pruchod(3.55, 1.2, 2.2)], { popis: 'Nosná stěna' }),
    // příčky 125 mm
    stena('1NP', [3.5, 0.45], [3.5, 4.45], 0.125, [dvere(2.95, 0.8, { otevira: 'vpravo' })], { popis: 'Příčka' }),
    stena('1NP', [7.6, 0.45], [7.6, 4.45], 0.125, [dvere(2.6, 0.9, { otevira: 'vlevo' })], { popis: 'Příčka' }),
    stena('1NP', [7.6, 2.2], [10.55, 2.2], 0.125, [dvere(0.6, 0.7, { otevira: 'vlevo' })], { popis: 'Příčka' }),

    // ── 2. NP ──
    ...obvod('2NP', OBVOD, {
      ...ZDIVO,
      fasada: { tl: 0.15, material: 'omitkaBila' },
      otvory: {
        0: [okno(1.2, 1.2, 1.5), okno(6.5, 1.0, 1.0, 1.0, { popis: 'nad schodištěm' }), okno(8.5, 0.9, 0.9, 1.3)],
        1: [okno(1.5, 1.2, 1.2, 1.1), okno(5.6, 1.2, 1.5, 0.9)],
        2: [balkonove(2.0, 1.2, 2.2, { popis: 'na balkon' }), okno(7.5, 1.5, 1.5, 0.9)],
        3: [okno(1.7, 1.2, 1.5, 0.9), okno(5.5, 1.2, 1.5, 0.9)],
      },
    }),
    stena('2NP', [0.45, 4.6], [10.55, 4.6], 0.3, [dvere(3.55, 0.8), dvere(5.55, 0.8, { otevira: 'vpravo' })], { popis: 'Nosná stěna' }),
    stena('2NP', [3.5, 0.45], [3.5, 4.45], 0.125, [dvere(2.95, 0.8, { otevira: 'vpravo' })], { popis: 'Příčka' }),
    stena('2NP', [7.6, 0.45], [7.6, 4.45], 0.125, [dvere(2.9, 0.8, { otevira: 'vlevo' })], { popis: 'Příčka' }),
    stena('2NP', [5.5, 4.75], [5.5, 8.05], 0.125, [], { popis: 'Příčka' }),
  ],

  mistnosti: [
    { cislo: '101', nazev: 'Obývací pokoj + kuchyň', podlazi: '1NP', obrys: [0.45, 4.75, 10.55, 8.05], plocha: 33.33, podlaha: 'dlazbaVelka' },
    { cislo: '102', nazev: 'Pracovna', podlazi: '1NP', obrys: [0.45, 0.45, 3.4375, 4.45], plocha: 11.95, podlaha: 'drevo' },
    { cislo: '103', nazev: 'Hala', podlazi: '1NP', obrys: [3.5625, 0.45, 7.5375, 4.45], plocha: 15.9, podlaha: 'dlazbaVelka' },
    { cislo: '104', nazev: 'Koupelna', podlazi: '1NP', obrys: [7.6625, 0.45, 10.55, 2.1375], plocha: 4.87, podlaha: 'dlazba' },
    { cislo: '105', nazev: 'Zádveří', podlazi: '1NP', obrys: [7.6625, 2.2625, 10.55, 4.45], plocha: 6.32, podlaha: 'dlazbaTmava' },
    { cislo: '201', nazev: 'Pokoj', podlazi: '2NP', obrys: [0.45, 0.45, 3.4375, 4.45], plocha: 11.95 },
    { cislo: '202', nazev: 'Chodba', podlazi: '2NP', obrys: [3.5625, 0.45, 7.5375, 4.45], plocha: 15.9 },
    { cislo: '203', nazev: 'Koupelna', podlazi: '2NP', obrys: [7.6625, 0.45, 10.55, 4.45], plocha: 11.55, podlaha: 'dlazba' },
    { cislo: '204', nazev: 'Ložnice', podlazi: '2NP', obrys: [0.45, 4.75, 5.4375, 8.05], plocha: 16.46 },
    { cislo: '205', nazev: 'Pokoj', podlazi: '2NP', obrys: [5.5625, 4.75, 10.55, 8.05], plocha: 16.46 },
  ],

  schodiste: [{
    podlazi: '1NP',
    ramena: [
      { ...STUPEN, od: [7.0675, 2.65], smer: 'z-', stupnu: 6 },
      { ...STUPEN, od: [6.6, 0.9], smer: 'x-', stupnu: 10, y0: PODESTA },
    ],
    podesty: [{ obrys: [6.6, 0.45, 7.5375, 1.35], y: PODESTA }],
    material: 'drevoTmave',
  }],
  zabradli: [
    { podlazi: '2NP', body: [[4.26, 1.44], [6.51, 1.44], [6.51, 2.34], [7.5375, 2.34]] },
    { podlazi: '1NP', body: [[6.58, 2.65, 0.1], [6.58, 1.35, PODESTA]] },
    { podlazi: '2NP', body: [[7.05, 8.5], [7.05, 9.75], [9.85, 9.75], [9.85, 8.5]], druh: 'sklo' }, // balkon
  ],
  desky: [{ obrys: [7.0, 8.5, 9.9, 9.8], y: P2 - 0.02, tl: 0.2, material: 'beton', skupina: '2NP', popis: 'Balkon' }],

  strechy: [{ typ: 'sedlova', obdelnik: [0, 0, 11, 8.5], hreben: 'x', okap: P2 + V2 + 0.35, sklon: 35, presah: 0.6, presahStit: 0.4, material: 'taskaCerna', stity: { material: 'modrin' } }],

  teren: {
    // výškové body z situace vůči ±0,000 (pozemek mírně klesá doprava dolů)
    body: [[-8, -6, -0.15], [22, -6, -0.45], [-8, 22, -0.3], [22, 22, -0.8]],
    pozemek: [[-6, -5], [20, -5], [20, 20], [-6, 20]],
  },
  plochy: [
    { obrys: [1.5, 8.5, 9.9, 11.5], y: -0.02, tl: 0.2, material: 'paluby', popis: 'Terasa' },
    { obrys: [11, 2.3, 13.0, 4.3], material: 'dlazbaVenku', popis: 'Chodník ke vchodu' },
    { obrys: [13.0, -5.2, 18.0, 4.3], material: 'dlazbaVenku', popis: 'Příjezd a stání' },
    { obrys: [11.9, 4.3, 13.0, 11.5], material: 'strk', popis: 'Pěšina na zahradu' },
    { obrys: [9.9, 10.4, 11.9, 11.5], material: 'strk', popis: 'Pěšina na zahradu' },
  ],
  ploty: [
    { body: [[13.0, -5], [-6, -5]], vyska: 1.3, druh: 'latky' },
    { body: [[20, -5], [18, -5]], vyska: 1.3, druh: 'latky' },
    { body: [[-6, -5], [-6, 20], [20, 20], [20, -5]], vyska: 1.5, druh: 'pletivo' },
    { body: [[-5.3, 7.5], [-5.3, 19.3], [6, 19.3]], vyska: 1.8, druh: 'zivy' },
    { body: [[19.3, 6], [19.3, 13]], vyska: 1.8, druh: 'zivy' },
  ],
  kvadry: [
    { od: [7.0, 7.0, 3.2], do: [7.5, 9.3, 3.7], material: 'omitkaTmava', skupina: 'strecha', popis: 'Komín' },
    { od: [11.0, 2.45, 2.2], do: [12.4, 2.58, 4.4], material: 'plech', popis: 'Stříška nad vchodem' },
    ...PERGOLA,
  ],
  ulice: [{ body: [[-70, -9.6], [80, -9.6]], sirka: 5.5, chodnik: 1.6, hluk: 58, popis: 'Ulice' }],
  okoli: {
    stavby: [
      { obrys: [[-21, 0], [-11.5, 0], [-11.5, 9], [-21, 9]], vyska: 5.4, strecha: 'sedlova', sklon: 38, barva: '#e3d3b4', barvaStrechy: '#8f4a35', okna: { podlazi: 2, roztec: 3 }, popis: 'Soused vlevo' },
      { obrys: [[26, -1], [38, -1], [38, 8], [26, 8]], vyska: 3.2, strecha: 'valbova', sklon: 28, barva: '#e9e6de', barvaStrechy: '#55585b', okna: { podlazi: 1, roztec: 3.2 }, popis: 'Soused vpravo' },
      { obrys: [[-4, -27], [7, -27], [7, -18.5], [-4, -18.5]], vyska: 5.6, strecha: 'sedlova', sklon: 40, barva: '#cfd6cf', barvaStrechy: '#7c4433', okna: { podlazi: 2, roztec: 2.8 }, popis: 'Dům přes ulici' },
      { obrys: [[14, -28], [25, -28], [25, -19], [14, -19]], vyska: 5.6, strecha: 'sedlova', sklon: 35, barva: '#efe9dc', barvaStrechy: '#4a4c4f', okna: { podlazi: 2, roztec: 3 }, popis: 'Dům přes ulici' },
      { obrys: [[1, 31], [12, 31], [12, 40], [1, 40]], vyska: 3.4, strecha: 'sedlova', sklon: 42, barva: '#ddcdb8', barvaStrechy: '#8a4632', okna: { podlazi: 1, roztec: 2.8 }, popis: 'Soused za zahradou' },
    ],
  },

  // trasy instalací (vymyšlené) – vrstva Rozvody
  rozvody: [
    { druh: 'topeni', body: [[7.2, 0.4, 4.35], [7.2, -0.06, 4.35], [7.2, -0.06, 4.9], ...had(7.2, 4.95, 0.7, 7.85, -0.06)], popis: 'podlahové topení' },
    { druh: 'topeni', body: [[7.1, 0.4, 4.35], [7.1, -0.06, 4.35], [3.2, -0.06, 4.2], ...had(3.2, 0.7, 0.7, 4.2, -0.06).reverse()], popis: 'podlahové topení' },
    { druh: 'topeni', body: [[10.3, 0.6, -0.5], [10.3, -0.5, -0.5], [7.4, -0.5, 0.5], [7.4, -0.1, 4.35], [7.4, 0.5, 4.35]], prumer: 0.05, barva: '#f08a3c', popis: 'od tepelného čerpadla' },
    { druh: 'voda', body: [[9.0, -1.3, -9.6], [9.0, -1.3, 0.3], [9.0, -0.08, 0.6], [9.0, 0.6, 0.6]], popis: 'studená' },
    { druh: 'voda', body: [[9.0, -0.08, 0.6], [10.4, -0.08, 0.6], [10.4, -0.08, 7.9], [9.3, -0.08, 7.9], [9.3, 0.7, 7.9]], popis: 'studená' },
    { druh: 'voda', body: [[10.4, -0.08, 0.6], [10.4, P2 + 0.1, 0.6], [10.4, P2 + 0.1, 4.3], [9.6, P2 + 0.7, 4.3]], popis: 'studená' },
    { druh: 'voda', body: [[8.0, 0.5, 0.6], [8.0, -0.05, 0.7], [10.3, -0.05, 0.7], [10.3, -0.05, 7.8], [9.4, -0.05, 7.8], [9.4, 0.7, 7.9]], barva: '#d6453e', popis: 'teplá' },
    { druh: 'kanalizace', body: [[10.2, P2, 0.7], [10.2, -0.6, 0.7], [10.2, -1.2, -1.5], [10.2, -1.9, -9.0]], popis: 'splašková' },
    { druh: 'kanalizace', body: [[9.6, 0, 7.9], [9.6, -0.5, 7.9], [9.8, -0.7, 0.9], [10.2, -0.8, 0.5]], popis: 'splašková' },
    { druh: 'kanalizace', body: [[-0.1, P2 + 2.6, 8.6], [-0.1, -0.7, 8.6], [2.0, -1.1, 14.0]], barva: '#5b8f6a', popis: 'dešťová do vsaku' },
    { druh: 'elektro', body: [[13.4, -0.9, -5], [11.2, -0.9, 2.4], [10.6, -0.2, 2.4], [10.6, 1.5, 2.4]], popis: 'přípojka' },
    { druh: 'elektro', body: [[10.6, 1.5, 2.4], [10.5, 2.5, 2.4], [7.8, 2.5, 2.4], [7.8, 2.5, 4.6], [5.4, 2.55, 6.3]], popis: 'světla' },
    { druh: 'elektro', body: [[7.8, 2.5, 4.6], [9.3, 2.5, 7.95], [9.3, 1.1, 7.95]], popis: 'kuchyň' },
  ],

  nabytek: nabytek as Polozka[],

  // výkresy pod modelem (soubory ve složce vykresy/) – body zjistíš: npm run vykres -- vyrez …
  podklady: [
    // { soubor: 'pudorys-1np.pdf', podlazi: '1NP', body: [{ papir: [52.3, 41.0], model: [0, 0] }, { papir: [272.3, 211.0], model: [11, 8.5] }] },
  ],
}
