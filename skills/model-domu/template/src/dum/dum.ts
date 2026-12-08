// ═══════════════════════════════════════════════════════════════════════════════
//  DATA DOMU – tento soubor popisuje celý dům. Ostatní kód z něj jen staví model.
//  Teď je tu UKÁZKOVÝ dům (vymyšlený). Při stavbě vlastního domu se přepíše podle výkresů.
//
//  Souřadnice v metrech jako na výkrese půdorysu: x doprava, z dolů, y nahoru.
//  [0, 0] = levý horní vnější roh domu. ±0,000 = čistá podlaha 1. NP.
//  Kóty z výkresu jsou v mm → děl tisícem (nebo použij kota(1250, 300) = 1,55).
// ═══════════════════════════════════════════════════════════════════════════════
import type { Dum, Polozka } from '../engine/typy'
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
const ZDIVO = { tl: 0.45, fasada: { tl: 0.15, material: 'omitka', odY: -0.3 } }
// vnitřní líc obvodových stěn: x 0,45 … 10,55; z 0,45 … 8,05
// obrys podlaží (desky) = vnější líc zdiva bez zateplení
const DESKA = obdelnik(0.15, 0.15, 10.85, 8.35)

export const DUM: Dum = {
  nazev: 'Ukázkový dům',
  poloha: { lat: 49.8, lon: 15.5, azimutSeveru: 0 }, // výkres má sever nahoře
  barvy: { ram: '#3b3e42' },

  podlazi: [
    { id: '1NP', nazev: '1. NP', uroven: P1, vyska: V1, strop: 0.25, obrys: DESKA },
    {
      id: '2NP', nazev: '2. NP', uroven: P2, vyska: V2, strop: 0.3, obrys: DESKA,
      otvoryVPodlaze: [obdelnik(4.3, 0.45, 7.54, 1.4)], // nad schodištěm
    },
  ],

  steny: [
    // ── 1. NP ── hrany obvodu: 0 = horní (zleva doprava), 1 = pravá (shora dolů), 2 = dolní (zprava doleva), 3 = levá (zdola nahoru)
    ...obvod('1NP', OBVOD, {
      ...ZDIVO,
      otvory: {
        0: [okno(1.2, 1.2, 1.5), okno(5.0, 1.0, 1.0, 1.5), okno(8.5, 0.9, 0.9, 1.3)],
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
      fasada: { tl: 0.15, material: 'omitka' },
      otvory: {
        0: [okno(1.2, 1.2, 1.5), okno(5.0, 1.0, 1.0, 1.0), okno(8.5, 0.9, 0.9, 1.3)],
        2: [balkonove(2.0, 1.2, 2.2), okno(7.5, 1.5, 1.5, 0.9)],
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

  // přímé schodiště 16 × 178,75 / 260 podél horní stěny haly, stoupá doprava
  schodiste: [{ podlazi: '1NP', ramena: [{ od: [3.6, 0.9], smer: 'x+', sirka: 0.9, stupnu: 16, vyskaStupne: V1 / 16, hloubkaStupne: 0.26 }] }],
  zabradli: [{ podlazi: '2NP', body: [[4.3, 1.4], [7.54, 1.4]] }],

  strechy: [{ typ: 'sedlova', obdelnik: [0, 0, 11, 8.5], hreben: 'x', okap: P2 + V2 + 0.35, sklon: 35, presah: 0.6, presahStit: 0.4, material: 'taskaCerna' }],

  teren: {
    // výškové body z situace vůči ±0,000 (pozemek mírně klesá doprava dolů)
    body: [[-8, -6, -0.15], [22, -6, -0.45], [-8, 22, -0.3], [22, 22, -0.8]],
    pozemek: [[-6, -5], [20, -5], [20, 20], [-6, 20]],
  },
  plochy: [
    { obrys: [1.5, 8.5, 8.5, 11.5], y: -0.02, tl: 0.2, material: 'paluby', popis: 'Terasa' },
    { obrys: [11, 2.3, 13.0, 4.3], material: 'dlazbaVenku', popis: 'Chodník ke vchodu' },
    { obrys: [13.0, -5, 18.0, 4.3], material: 'dlazbaVenku', popis: 'Příjezd a stání' },
  ],
  ploty: [{ body: [[13.0, -5], [-6, -5], [-6, 20], [20, 20], [20, -5], [18, -5]], vyska: 1.5, druh: 'pletivo' }],
  kvadry: [{ od: [7.0, 7.0, 3.2], do: [7.5, 9.3, 3.7], material: 'omitkaTmava', skupina: 'strecha', popis: 'Komín' }],

  nabytek: nabytek as Polozka[],

  // výkresy pod modelem (soubory ve složce vykresy/) – body zjistíš: npm run vykres -- vyrez …
  podklady: [
    // { soubor: 'pudorys-1np.pdf', podlazi: '1NP', body: [{ papir: [52.3, 41.0], model: [0, 0] }, { papir: [272.3, 211.0], model: [11, 8.5] }] },
  ],
}
