// Obecný katalog nábytku, techniky, svítidel, rostlin, venkovních a zahradních prvků a stromů.
// Každá položka je procedurální 3D model vycentrovaný v počátku (x, z), y = 0 je podlaha (terén), „předek“ míří do +z.
// Klíč položky (např. `pohovka`, `postel180`, `wc`) je stabilní identifikátor – podle něj se položka ukládá do rozmístění.
import * as THREE from 'three'
import { postavAuto } from './auto'
import { kotlovyGril } from './gril'
import { drez, horniSkrinky, pracka, postel, rohovaSedacka, sedacka, spodniLinka, umyvadla, vanaGeo, varnaDeska } from './kusy'
import { b, C, cyl, kuzel, m, mekky, nohy } from './pomocne'
import { kvetinac, listy, monstera, olivovnik, potos, potosZavesny, sansevierie, strelicie } from './rostliny'
import { STROMY } from './stromy'
import { altan, lavice, ohniste, popelnice, truhlik, vyvysenyZahon, zahon } from './venku'

export interface ParametryPolozky {
  seed?: number // tvar rostlin a stromů (každý kus jiný)
  strop?: number // výška stropu nad podlahou (m) – svítidla a prvky, které sahají ke stropu
}

export interface TypNabytku {
  nazev: string // česky, pro člověka
  skupina: string // Obývání | Jídelna | Kuchyň | Ložnice | Pracovna | Koupelna | Technika | Světla | Rostliny | Venku | Zahrada | Stromy
  w: number // rozměr v ose x (při otočení 0°), m
  d: number // rozměr v ose z, m
  postav: (g: THREE.Group, p: ParametryPolozky) => void
  naStrop?: boolean // geometrie visí od stropu dolů (y = 0 je strop)
  /** Druh stromu z druhy.ts (roste a mění se podle období) a jeho výchozí stáří letos na jaře. */
  strom?: { druh: string; vek: number }
  /** Svítidlo: světelný tok (lm), kde je zdroj [x, y, z] a kam svítí. */
  svetlo?: { lm: number; bod: [number, number, number] }
  venku?: boolean // patří ven (stromy, keře, auto, zahradní nábytek)
}

const ZIDLE: TypNabytku['postav'] = (g) => {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const n = kuzel(g, 0.013, 0.01, 0.43, sx * 0.175, 0, 0.01 + sz * 0.175, C.dub, 10)
    n.rotation.set(sz * 0.05, 0, -sx * 0.05)
  }
  b(g, 0.39, 0.025, 0.39, 0, 0.41, 0.01, C.dub, 0.005)
  mekky(g, 0.41, 0.045, 0.41, 0, 0.43, 0.01, C.latkaZelena, 0.02, 0.1)
  // zadní nohy pokračují do opěradla, mezi nimi prohnutá dubová lať
  for (const sx of [-1, 1]) kuzel(g, 0.01, 0.012, 0.36, sx * 0.175, 0.44, -0.18, C.dub, 10).rotation.x = -0.1
  const op = b(g, 0.38, 0.11, 0.018, 0, 0.66, -0.215, C.dub, 0.006)
  op.rotation.x = -0.1
}

const KNIHY = (g: THREE.Group) => {
  const t = 0.022
  for (const x of [-0.5 + t / 2, 0.5 - t / 2]) b(g, t, 2.0, 0.35, x, 0, 0, C.drevoSv)
  b(g, 1.0, 2.0 - 0.05, 0.01, 0, 0.05, -0.17, C.drevoSv)
  for (let i = 0; i < 6; i++) b(g, 1.0 - 2 * t, t, 0.33, 0, 0.05 + i * 0.38, 0, C.drevoSv)
  let s = 7
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
  for (let i = 0; i < 5; i++) {
    let x = -0.47
    const y = 0.05 + i * 0.38 + t
    const konec = 0.47 - (i % 2 ? 0.25 : 0.08)
    while (x < konec) {
      const tl = 0.018 + r() * 0.03, v = 0.2 + r() * 0.1, hl = 0.17 + r() * 0.06
      if (x + tl > konec) break
      const k = b(g, tl, v, hl, x + tl / 2, y, 0.02 - (0.23 - hl) / 2, C.kniha[Math.floor(r() * C.kniha.length)], 0.002)
      if (r() < 0.06) k.rotation.z = 0.12
      x += tl + 0.002
    }
    if (i % 2) b(g, 0.12, 0.18, 0.12, 0.33, y, 0, C.keramika, 0.01)
  }
}

export const KATALOG: Record<string, TypNabytku> = {
  // ── obývání ──
  pohovka: {
    nazev: 'Pohovka (štíhlé područky)', skupina: 'Obývání', w: 2.2, d: 0.88,
    postav: (g) => sedacka(g, 2.2, 0.88, C.latka, { n: 3, a: 0.1, bd: 0.17 }),
  },
  pohovka2: {
    nazev: 'Pohovka dvojsed', skupina: 'Obývání', w: 1.6, d: 0.9,
    postav: (g) => sedacka(g, 1.6, 0.9, C.latkaSeda, { n: 2 }),
  },
  rohovaPohovka: {
    nazev: 'Rohová pohovka', skupina: 'Obývání', w: 2.8, d: 1.8,
    postav: (g) => rohovaSedacka(g, C.latka),
  },
  pohovkaL: {
    nazev: 'Rohová pohovka (světlá, s polštáři)', skupina: 'Obývání', w: 2.8, d: 1.8,
    postav: (g) => {
      rohovaSedacka(g, C.latkaSeda)
      const p1 = mekky(g, 0.45, 0.42, 0.14, 0.6, 0.48, -0.62, C.latkaZelena, 0.06, 0.2)
      p1.rotation.set(-0.25, 0.15, 0)
      const p2 = mekky(g, 0.42, 0.4, 0.13, -0.9, 0.48, -0.62, C.latkaBezova, 0.06, 0.2)
      p2.rotation.set(-0.25, -0.2, 0.05)
      b(g, 0.6, 0.02, 0.9, 0.85, 0.45, 0.25, C.deka, 0.008).rotation.y = 0.2
    },
  },
  lenoskaP: {
    nazev: 'Pohovka s lenoškou vpravo', skupina: 'Obývání', w: 2.6, d: 1.6,
    postav: (g) => sedacka(g, 2.6, 0.95, C.latka, { z: -0.325, n: 3, a: 0.14, lenoska: { i: 2, dl: 0.65 } }),
  },
  lenoskaL: {
    nazev: 'Pohovka s lenoškou vlevo', skupina: 'Obývání', w: 2.6, d: 1.6,
    postav: (g) => sedacka(g, 2.6, 0.95, C.latkaSeda, { z: -0.325, n: 3, a: 0.14, lenoska: { i: 0, dl: 0.65 } }),
  },
  relaxPohovka: {
    nazev: 'Relaxační pohovka (vysunutá podnožka)', skupina: 'Obývání', w: 2.3, d: 1.45,
    postav: (g) => sedacka(g, 2.3, 0.95, C.latkaSv, { z: -0.25, n: 3, a: 0.17, podnozka: 2 }),
  },
  kreslo: {
    nazev: 'Křeslo', skupina: 'Obývání', w: 0.74, d: 0.8,
    postav: (g) => sedacka(g, 0.74, 0.8, C.latkaSv, { n: 1, a: 0.09, bd: 0.16 }),
  },
  konferencniStolek: {
    nazev: 'Konferenční stolek kulatý', skupina: 'Obývání', w: 0.7, d: 0.7,
    postav: (g) => {
      cyl(g, 0.35, 0.025, 0, 0.405, 0, C.dub, 48)
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2
        const n = kuzel(g, 0.016, 0.012, 0.41, Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22, C.cerna, 10)
        n.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12)
      }
      b(g, 0.22, 0.03, 0.16, -0.08, 0.43, 0.05, C.kniha[3], 0.003).rotation.y = 0.3
      kuzel(g, 0.05, 0.04, 0.12, 0.12, 0.43, -0.08, C.keramika, 20)
    },
  },
  tvStolek: {
    nazev: 'TV stolek + TV', skupina: 'Obývání', w: 1.8, d: 0.45,
    postav: (g) => {
      b(g, 1.8, 0.4, 0.45, 0, 0.1, 0, C.drevo)
      for (const x of [-0.45, 0.45]) b(g, 0.894, 0.36, 0.006, x, 0.12, 0.226, C.drevo, 0.001)
      nohy(g, 1.7, 0.38, 0.1, C.cerna, 0.03)
      b(g, 1.45, 0.84, 0.03, 0, 0.75, -0.05, C.cerna, 0.004)
      b(g, 1.42, 0.81, 0.002, 0, 0.765, -0.034, C.tabule)
      b(g, 0.3, 0.012, 0.18, 0, 0.5, -0.05, C.cerna)
      b(g, 0.05, 0.25, 0.03, 0, 0.5, -0.06, C.cerna)
    },
  },
  tvStena: {
    nazev: 'TV stěna s dubovými lamelami', skupina: 'Obývání', w: 2.4, d: 0.45,
    postav: (g) => {
      b(g, 2.4, 2.15, 0.02, 0, 0, -0.21, C.tabule)
      for (let x = -1.18; x <= 1.18; x += 0.07) b(g, 0.04, 2.15, 0.025, x, 0, -0.19, C.dub, 0.003)
      b(g, 2.4, 0.4, 0.4, 0, 0.07, 0.0, C.bila)
      for (let i = 0; i < 4; i++) b(g, 0.596, 0.396, 0.018, -0.9 + i * 0.6, 0.072, 0.209, C.bila, 0.0015)
      b(g, 2.36, 0.07, 0.36, 0, 0, -0.02, C.tmava)
      b(g, 1.45, 0.84, 0.03, 0, 1.0, -0.15, C.cerna, 0.004)
      b(g, 1.42, 0.81, 0.002, 0, 1.015, -0.134, C.tabule)
      kuzel(g, 0.06, 0.08, 0.25, -0.8, 0.47, 0.0, C.keramika, 24)
      b(g, 0.3, 0.04, 0.22, 0.75, 0.47, 0.02, C.kniha[1], 0.003)
      b(g, 0.28, 0.035, 0.2, 0.75, 0.51, 0.02, C.kniha[2], 0.003)
    },
  },
  knihovna: {
    nazev: 'Knihovna', skupina: 'Obývání', w: 1.0, d: 0.35,
    postav: KNIHY,
  },
  koberec: { nazev: 'Koberec', skupina: 'Obývání', w: 2.0, d: 3.0, postav: (g) => { b(g, 2.0, 0.012, 3.0, 0, 0.002, 0, C.koberec, 0.005) } },
  krb: {
    nazev: 'Krbová kamna', skupina: 'Obývání', w: 0.6, d: 0.5,
    postav: (g) => {
      b(g, 0.6, 1.1, 0.5, 0, 0, 0, C.cerna, 0.015)
      b(g, 0.42, 0.38, 0.01, 0, 0.42, 0.25, C.sklo)
      b(g, 0.4, 0.33, 0.02, 0, 0.44, 0.235, m('#d9752b', { emissive: '#7a2c06' }))
      cyl(g, 0.075, 1.35, 0, 1.1, -0.05, C.cerna, 20)
    },
  },
  krbRohovy: {
    nazev: 'Rohový krb – betonová stěrka (komín až ke stropu)', skupina: 'Obývání', w: 1.0, d: 0.75,
    postav: (g, p) => {
      b(g, 0.55, p.strop ?? 2.5, 0.55, -0.225, 0, -0.1, C.stěrka) // komínové těleso až do stropu
      b(g, 1.0, 0.3, 0.75, 0, 0, 0, C.stěrka) // podstavec
      b(g, 1.0, 0.4, 0.75, 0, 0.85, 0, C.stěrka) // nadpraží topeniště
      b(g, 0.05, 0.55, 0.75, -0.475, 0.3, 0, C.stěrka)
      b(g, 0.9, 0.5, 0.6, 0.02, 0.32, -0.05, C.cerna) // topeniště
      b(g, 0.6, 0.3, 0.05, 0.05, 0.36, 0.2, C.plamen)
      b(g, 0.05, 0.3, 0.4, 0.42, 0.36, 0.0, C.plamen)
      b(g, 0.92, 0.55, 0.01, 0.025, 0.3, 0.37, C.sklo)
      b(g, 0.01, 0.55, 0.7, 0.495, 0.3, 0.0, C.sklo)
      b(g, 0.45, 0.04, 0.75, 0.275, 1.25, 0, C.stěrkaTm) // police
      cyl(g, 0.09, 0.3, 0.3, 1.29, 0.05, C.latkaBezova, 16)
    },
  },
  kosDrevo: {
    nazev: 'Koš na dřevo', skupina: 'Obývání', w: 0.5, d: 0.35,
    postav: (g) => {
      b(g, 0.5, 0.3, 0.35, 0, 0, 0, C.dubTmavy)
      for (let i = 0; i < 6; i++) {
        const p = cyl(g, 0.05, 0.42, -0.15 + (i % 3) * 0.15, 0.3 + Math.floor(i / 3) * 0.09, -0.05 + (i % 2) * 0.08, C.drevo, 8)
        p.rotation.z = Math.PI / 2
      }
    },
  },
  zaves: {
    nazev: 'Závěs (zelený, od podlahy ke stropu)', skupina: 'Obývání', w: 0.5, d: 0.14,
    postav: (g, p) => {
      // řasený závěs: vlnitá plocha (vlna 9 cm, hloubka 7 cm), dole mírně rozevřená
      const W = 0.5, H = (p.strop ?? 2.5) - 0.07
      const geo = new THREE.PlaneGeometry(W, H, 60, 8)
      const pos = geo.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i)
        const dole = 1 + (0.5 - (y + H / 2) / H) * 0.25
        pos.setX(i, x * dole)
        pos.setZ(i, Math.sin((x / 0.088) * Math.PI * 2) * 0.035 * dole)
      }
      geo.computeVertexNormals()
      const mat = (C.zaves as THREE.MeshPhysicalMaterial).clone()
      mat.side = THREE.DoubleSide
      const z = new THREE.Mesh(geo, mat)
      z.position.y = 0.03 + H / 2
      z.castShadow = true
      z.receiveShadow = true
      g.add(z)
      b(g, 0.56, 0.02, 0.02, 0, H + 0.05, 0, C.cerna, 0.006)
    },
  },
  obrazy: {
    nazev: 'Obrazy (galerie na stěnu)', skupina: 'Obývání', w: 1.5, d: 0.04,
    postav: (g) => {
      const motivy = ['#c9a27a', '#7d8f86', '#d9cdb6', '#5f6f7a', '#b8826a']
      ;[[-0.5, 1.15, 0.4, 0.55], [0, 1.25, 0.35, 0.7], [0.45, 1.2, 0.4, 0.5], [0.45, 1.75, 0.4, 0.3], [-0.5, 1.75, 0.4, 0.3]].forEach(([x, y, w, h], i) => {
        b(g, w, h, 0.025, x, y, 0, i % 2 ? C.cerna : C.dub, 0.002)
        b(g, w - 0.03, h - 0.03, 0.004, x, y + 0.015, 0.012, C.plakat)
        b(g, w - 0.12, h - 0.12, 0.002, x, y + 0.06, 0.0145, m(motivy[i], { roughness: 0.9 }))
        b(g, w - 0.03, h - 0.03, 0.002, x, y + 0.015, 0.0155, C.sklo)
      })
    },
  },
  rostlina: {
    nazev: 'Květina v květináči', skupina: 'Obývání', w: 0.45, d: 0.45,
    postav: (g) => {
      kvetinac(g, 0.17, 0.38)
      listy(g, [[0, 0.62, 0, 0.18], [0.06, 0.78, -0.04, 0.14], [-0.07, 0.72, 0.05, 0.15]], 70, [0.12, 0.2], 13, 0.55)
    },
  },
  fikus: {
    nazev: 'Velká květina (fíkus)', skupina: 'Obývání', w: 0.7, d: 0.7,
    postav: (g) => {
      kvetinac(g, 0.2, 0.4, C.porcelan)
      const kmen = (x: number, z: number, h: number, nx: number, nz: number) => {
        const k = kuzel(g, 0.012, 0.022, h, x, 0.38, z, C.drevo, 8)
        k.rotation.set(nz, 0, -nx)
      }
      kmen(0, 0, 1.25, 0.05, 0.02)
      kmen(0.03, 0.02, 0.9, -0.15, 0.1)
      kmen(-0.02, 0.01, 1.05, 0.12, -0.12)
      listy(g, [[0.04, 1.5, 0, 0.3], [0.2, 1.15, 0.1, 0.24], [-0.18, 1.28, -0.12, 0.26], [0.05, 1.78, 0.08, 0.2], [-0.05, 0.95, 0.05, 0.18]], 260, [0.09, 0.15], 31, 0.62)
    },
  },

  // ── jídelna ──
  stul: {
    nazev: 'Jídelní stůl 1,8 × 0,9', skupina: 'Jídelna', w: 1.8, d: 0.9,
    postav: (g) => { b(g, 1.8, 0.035, 0.9, 0, 0.705, 0, C.drevoSv, 0.006); b(g, 1.6, 0.07, 0.7, 0, 0.635, 0, C.drevoSv); nohy(g, 1.72, 0.82, 0.705, C.tmava, 0.05) },
  },
  stulKulaty: {
    nazev: 'Jídelní stůl kulatý Ø 1,2 m', skupina: 'Jídelna', w: 1.2, d: 1.2,
    postav: (g) => {
      cyl(g, 0.6, 0.035, 0, 0.705, 0, C.dub, 64)
      kuzel(g, 0.595, 0.585, 0.01, 0, 0.695, 0, C.dub, 64) // zkosená spodní hrana desky
      kuzel(g, 0.15, 0.3, 0.69, 0, 0.005, 0, C.dub, 40)
      kuzel(g, 0.3, 0.31, 0.012, 0, 0, 0, C.dubTmavy, 40)
    },
  },
  stulKulatyMaly: {
    nazev: 'Jídelní stůl kulatý Ø 0,9 m', skupina: 'Jídelna', w: 0.9, d: 0.9,
    postav: (g) => {
      cyl(g, 0.45, 0.032, 0, 0.708, 0, C.dub, 56)
      kuzel(g, 0.445, 0.435, 0.01, 0, 0.698, 0, C.dub, 56)
      kuzel(g, 0.11, 0.24, 0.693, 0, 0.005, 0, C.dub, 36)
      kuzel(g, 0.24, 0.25, 0.012, 0, 0, 0, C.dubTmavy, 36)
    },
  },
  zidle: { nazev: 'Židle (štíhlá, čalouněný sedák)', skupina: 'Jídelna', w: 0.42, d: 0.46, postav: ZIDLE },

  // ── kuchyň ──
  linka: {
    nazev: 'Kuchyňská linka 2,4 m', skupina: 'Kuchyň', w: 2.4, d: 0.62,
    postav: (g) => {
      spodniLinka(g, 2.4)
      b(g, 2.42, 0.04, 0.62, 0, 0.86, 0, C.tmava, 0.003)
      drez(g, 0.5, 0, 0.9)
      horniSkrinky(g, 2.4, 1.45, 0.7, 0.35, -0.135, C.bila)
    },
  },
  linkaKratka: {
    nazev: 'Kuchyňská linka 1,2 m', skupina: 'Kuchyň', w: 1.2, d: 0.62,
    postav: (g) => { spodniLinka(g, 1.2); b(g, 1.22, 0.04, 0.62, 0, 0.86, 0, C.dub, 0.003) },
  },
  linkaPodOknem: {
    nazev: 'Kuchyňská linka 2,25 m (dubová deska, bez horních skříněk)', skupina: 'Kuchyň', w: 2.25, d: 0.62,
    postav: (g) => {
      spodniLinka(g, 2.25, { moduly: ['s', 'd', 's', 'd'] })
      b(g, 2.27, 0.04, 0.62, 0, 0.86, 0, C.dub, 0.003)
    },
  },
  kuchynLinka: {
    nazev: 'Kuchyňská linka 2,4 m s horními skříňkami (dubová deska)', skupina: 'Kuchyň', w: 2.4, d: 0.62,
    postav: (g) => {
      spodniLinka(g, 2.4, { moduly: ['d', 's', 'd', 's'] })
      b(g, 2.42, 0.04, 0.62, 0, 0.86, 0, C.dub, 0.003)
      drez(g, -0.3, 0.02, 0.9)
      horniSkrinky(g, 2.4, 1.55, 0.6, 0.35, -0.135, C.dub)
      b(g, 1.2, 0.03, 0.25, 0.6, 1.3, -0.185, C.dub, 0.003)
      // drobnosti na desce a polici
      mekky(g, 0.28, 0.3, 0.2, -0.9, 0.9, -0.15, C.nerez, 0.03, 0)
      kuzel(g, 0.07, 0.08, 0.2, 0.75, 0.9, -0.2, C.keramika, 24)
      for (const [x, h] of [[0.35, 0.12], [0.45, 0.16], [0.95, 0.1]]) kuzel(g, 0.04, 0.045, h, x, 1.33, -0.2, C.keramika, 20)
    },
  },
  kuchynVysoke: {
    nazev: 'Kuchyň – vysoké skříně s troubou a lednicí', skupina: 'Kuchyň', w: 1.25, d: 0.62,
    postav: (g) => {
      const zf = 0.3
      b(g, 1.25, 0.1, 0.54, 0, 0, -0.04, C.tmava)
      b(g, 1.25, 2.35, 0.6, 0, 0.1, -0.01, C.kuchyn)
      const front = (x: number, y: number, w: number, h: number, uchytka: 'h' | 'v' | '') => {
        b(g, w - 0.004, h - 0.004, 0.018, x, y + 0.002, zf, C.kuchyn, 0.0015)
        if (uchytka === 'h') b(g, Math.min(0.3, w * 0.55), 0.012, 0.018, x, y + h - 0.045, zf + 0.018, C.cerna, 0.004)
        if (uchytka === 'v') b(g, 0.012, 0.45, 0.018, x - w / 2 + 0.05, y + 0.75, zf + 0.018, C.cerna, 0.004)
      }
      // levý sloupec: šuplíky, trouba, mikrovlnka, horní dvířka
      const xl = -0.31
      front(xl, 0.1, 0.62, 0.36, 'h')
      front(xl, 0.46, 0.62, 0.36, 'h')
      b(g, 0.596, 0.58, 0.02, xl, 0.84, zf, C.cerna, 0.004) // trouba – černé sklo
      b(g, 0.5, 0.012, 0.03, xl, 1.35, zf + 0.03, C.nerez, 0.005)
      b(g, 0.4, 0.3, 0.002, xl, 0.92, zf + 0.011, C.tabule)
      b(g, 0.596, 0.38, 0.02, xl, 1.44, zf, C.cerna, 0.004) // mikrovlnka
      b(g, 0.36, 0.24, 0.002, xl - 0.06, 1.51, zf + 0.011, C.tabule)
      front(xl, 1.84, 0.62, 0.61, '')
      // pravý sloupec: lednice s mrazákem
      const xp = 0.3125
      front(xp, 0.1, 0.625, 1.25, 'v')
      front(xp, 1.35, 0.625, 1.1, '')
      b(g, 0.012, 0.45, 0.018, xp - 0.2625, 1.4, zf + 0.018, C.cerna, 0.004)
    },
  },
  ostruvek: {
    nazev: 'Kuchyňský ostrůvek s varnou deskou', skupina: 'Kuchyň', w: 2.4, d: 1.0,
    postav: (g) => { spodniLinka(g, 2.4, { D: 0.98 }); b(g, 2.45, 0.04, 1.05, 0, 0.86, 0, C.tmava, 0.003); varnaDeska(g, -0.5, 0, 0.9, 0.6, 0.5) },
  },
  ostruvekBeton: {
    nazev: 'Ostrůvek s varnou deskou a barem (dubová deska)', skupina: 'Kuchyň', w: 1.9, d: 1.0,
    postav: (g) => {
      spodniLinka(g, 1.8, { z: -0.175, D: 0.65, otocit: true, moduly: ['s', 'd', 's'] })
      b(g, 1.8, 0.76, 0.02, 0, 0.1, 0.16, C.kuchyn) // zadní čelo k baru
      b(g, 1.9, 0.05, 1.0, 0, 0.86, 0, C.dub, 0.004)
      varnaDeska(g, -0.3, -0.2, 0.91, 0.6, 0.5)
      b(g, 0.3, 0.02, 0.2, 0.5, 0.91, -0.15, C.dub, 0.004)
      kuzel(g, 0.09, 0.07, 0.08, 0.55, 0.91, 0.2, C.keramika, 28)
    },
  },
  lednice: {
    nazev: 'Lednice (vestavná skříň)', skupina: 'Kuchyň', w: 0.62, d: 0.62,
    postav: (g) => {
      b(g, 0.62, 0.1, 0.54, 0, 0, -0.04, C.tmava)
      b(g, 0.62, 2.1, 0.6, 0, 0.1, -0.01, C.bila)
      for (const [y, h] of [[0.1, 1.25], [1.35, 0.85]]) b(g, 0.616, h - 0.004, 0.018, 0, y + 0.002, 0.299, C.bila, 0.0015)
      b(g, 0.012, 0.5, 0.02, 0.26, 0.9, 0.318, C.cerna, 0.004)
    },
  },
  barovaZidle: {
    nazev: 'Barová židle', skupina: 'Kuchyň', w: 0.45, d: 0.45,
    postav: (g) => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const n = kuzel(g, 0.015, 0.012, 0.66, sx * 0.17, 0, sz * 0.16, C.dub, 10)
        n.rotation.set(sz * 0.04, 0, -sx * 0.04)
      }
      for (const sz of [-1, 1]) b(g, 0.36, 0.02, 0.02, 0, 0.24, sz * 0.165, C.dub, 0.005)
      for (const sx of [-1, 1]) b(g, 0.02, 0.02, 0.33, sx * 0.18, 0.24, 0, C.dub, 0.005)
      mekky(g, 0.42, 0.06, 0.4, 0, 0.65, 0, C.latkaZelena, 0.025, 0.1)
      const op = mekky(g, 0.4, 0.22, 0.045, 0, 0.75, -0.19, C.latkaZelena, 0.02, 0.08)
      op.rotation.x = -0.12
    },
  },

  // ── ložnice ──
  postel180: {
    nazev: 'Postel 180 × 200', skupina: 'Ložnice', w: 1.8, d: 2.1,
    postav: (g) => postel(g, 1.8, 2.1, C.latka, 2),
  },
  postel90: {
    nazev: 'Postel 90 × 200', skupina: 'Ložnice', w: 0.95, d: 2.05,
    postav: (g) => postel(g, 0.95, 2.05, C.drevo, 1),
  },
  nocniStolek: {
    nazev: 'Noční stolek s lampičkou', skupina: 'Ložnice', w: 0.45, d: 0.4,
    postav: (g) => {
      b(g, 0.45, 0.36, 0.4, 0, 0.14, 0, C.drevoSv)
      b(g, 0.43, 0.15, 0.006, 0, 0.34, 0.201, C.drevoSv, 0.001)
      kuzel(g, 0.012, 0.012, 0.02, 0, 0.415, 0.21, C.cerna, 10).rotation.x = Math.PI / 2
      nohy(g, 0.4, 0.35, 0.14, C.cerna, 0.02)
      kuzel(g, 0.05, 0.06, 0.18, 0.1, 0.5, -0.05, C.keramika, 20)
      kuzel(g, 0.09, 0.12, 0.14, 0.1, 0.66, -0.05, C.latkaBezova, 24)
    },
  },
  skrin: {
    nazev: 'Skříň 1,2 m', skupina: 'Ložnice', w: 1.2, d: 0.6,
    postav: (g) => {
      b(g, 1.2, 2.3, 0.58, 0, 0, -0.01, C.drevoSv)
      for (const x of [-0.3, 0.3]) b(g, 0.596, 2.296, 0.018, x, 0.002, 0.29, C.drevoSv, 0.0015)
      for (const x of [-0.03, 0.03]) b(g, 0.012, 0.4, 0.02, x, 0.95, 0.31, C.cerna, 0.004)
    },
  },
  satniSkrin: {
    nazev: 'Šatní skříň 2,0 m', skupina: 'Ložnice', w: 2.0, d: 0.62,
    postav: (g) => {
      b(g, 2.0, 0.08, 0.56, 0, 0, -0.03, C.tmava)
      b(g, 2.0, 2.32, 0.6, 0, 0.08, -0.01, C.bila)
      for (let i = 0; i < 4; i++) b(g, 0.496, 2.316, 0.018, -0.75 + i * 0.5, 0.082, 0.3, C.bila, 0.0015)
    },
  },
  komoda: {
    nazev: 'Komoda / toaletní stolek', skupina: 'Ložnice', w: 1.2, d: 0.5,
    postav: (g) => {
      b(g, 1.2, 0.8, 0.46, 0, 0.12, -0.01, C.drevoSv)
      for (const x of [-0.3, 0.3]) for (let i = 0; i < 3; i++) {
        b(g, 0.596, 0.262, 0.018, x, 0.122 + i * 0.2667, 0.23, C.drevoSv, 0.0015)
        kuzel(g, 0.012, 0.012, 0.02, x, 0.25 + i * 0.2667, 0.25, C.cerna, 10).rotation.x = Math.PI / 2
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) kuzel(g, 0.018, 0.012, 0.12, sx * 0.55, 0, sz * 0.19, C.cerna, 10)
    },
  },

  // ── pracovna ──
  psaciStul: {
    nazev: 'Psací stůl', skupina: 'Pracovna', w: 1.4, d: 0.7,
    postav: (g) => {
      b(g, 1.4, 0.03, 0.7, 0, 0.72, 0, C.drevoSv, 0.004)
      nohy(g, 1.35, 0.65, 0.72, C.tmava, 0.035)
      b(g, 0.62, 0.36, 0.02, 0, 0.92, -0.2, C.cerna, 0.004)
      b(g, 0.6, 0.34, 0.002, 0, 0.93, -0.189, C.tabule)
      b(g, 0.05, 0.18, 0.02, 0, 0.75, -0.215, C.kov)
      b(g, 0.2, 0.01, 0.15, 0, 0.75, -0.215, C.kov, 0.004)
      b(g, 0.44, 0.012, 0.14, 0, 0.75, 0.05, C.seda, 0.004)
    },
  },
  kancelarskaZidle: {
    nazev: 'Kancelářská židle', skupina: 'Pracovna', w: 0.6, d: 0.6,
    postav: (g) => {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2
        const r = b(g, 0.3, 0.03, 0.04, Math.cos(a) * 0.15, 0.05, Math.sin(a) * 0.15, C.cerna, 0.01)
        r.rotation.y = -a
        const k = cyl(g, 0.025, 0.03, Math.cos(a) * 0.29, 0.0, Math.sin(a) * 0.29, C.cerna, 10)
        k.rotation.x = Math.PI / 2
        k.position.y = 0.025
      }
      cyl(g, 0.025, 0.36, 0, 0.08, 0, C.kov, 12)
      mekky(g, 0.5, 0.08, 0.48, 0, 0.43, 0.02, C.tmava, 0.03, 0.1)
      const op = mekky(g, 0.46, 0.55, 0.06, 0, 0.56, -0.24, C.tmava, 0.03, 0.08)
      op.rotation.x = -0.08
    },
  },
  lavice: {
    nazev: 'Sedák / lavice čalouněná', skupina: 'Pracovna', w: 2.0, d: 0.5,
    postav: (g) => { b(g, 2.0, 0.42, 0.5, 0, 0, 0, C.drevoSv); b(g, 2.0, 0.08, 0.5, 0, 0.42, 0, C.latkaSv) },
  },

  // ── koupelna ──
  vana: {
    nazev: 'Vana volně stojící', skupina: 'Koupelna', w: 1.7, d: 0.8,
    postav: (g) => {
      const v = new THREE.Mesh(vanaGeo(), C.porcelan)
      v.castShadow = v.receiveShadow = true
      g.add(v)
      cyl(g, 0.025, 0.006, 0.55, 0.125, 0, C.nerez, 16) // výpusť
      // volně stojící baterie u hlavy vany
      kuzel(g, 0.018, 0.018, 0.95, 0.98, 0, 0, C.cerna, 12)
      const v2 = b(g, 0.2, 0.022, 0.022, 0.9, 0.9, 0, C.cerna, 0.006)
      v2.rotation.z = -0.25
      b(g, 0.03, 0.12, 0.03, 0.98, 0.72, 0.05, C.cerna, 0.008) // ruční sprška
    },
  },
  sprcha: {
    nazev: 'Sprchový kout 90 × 90', skupina: 'Koupelna', w: 0.9, d: 0.9,
    postav: (g) => {
      b(g, 0.9, 0.03, 0.9, 0, 0, 0, C.porcelan, 0.006)
      b(g, 0.9, 2.0, 0.008, 0, 0.03, 0.446, C.sklo)
      b(g, 0.008, 2.0, 0.9, -0.446, 0.03, 0, C.sklo)
      b(g, 0.9, 0.02, 0.02, 0, 2.03, 0.446, C.cerna)
      b(g, 0.02, 0.02, 0.9, -0.446, 2.03, 0, C.cerna)
      cyl(g, 0.12, 0.012, 0, 2.05, -0.25, C.cerna, 32)
      b(g, 0.02, 0.02, 0.2, 0, 2.06, -0.37, C.cerna)
      b(g, 0.02, 1.0, 0.02, 0.3, 0.9, -0.44, C.cerna)
    },
  },
  wc: {
    nazev: 'WC závěsné', skupina: 'Koupelna', w: 0.4, d: 0.75,
    postav: (g) => {
      b(g, 0.45, 1.15, 0.2, 0, 0, -0.275, m('#ece9e3', { roughness: 0.6 }))
      b(g, 0.22, 0.14, 0.005, 0, 1.0, -0.172, C.bila, 0.002)
      mekky(g, 0.36, 0.34, 0.52, 0, 0.06, 0.08, C.porcelan, 0.14, 0.02)
      mekky(g, 0.37, 0.03, 0.5, 0, 0.4, 0.085, C.porcelan, 0.014, 0)
    },
  },
  umyvadlo: {
    nazev: 'Umyvadlo se skříňkou a zrcadlem', skupina: 'Koupelna', w: 0.6, d: 0.46,
    postav: (g) => umyvadla(g, 0.6, 0.46, [0]),
  },
  dvojumyvadlo: {
    nazev: 'Dvojumyvadlo se zrcadlem', skupina: 'Koupelna', w: 1.2, d: 0.5,
    postav: (g) => umyvadla(g, 1.2, 0.5, [-0.3, 0.3]),
  },
  pracka: { nazev: 'Pračka', skupina: 'Koupelna', w: 0.6, d: 0.6, postav: (g) => pracka(g, C.seda) },
  susicka: { nazev: 'Sušička', skupina: 'Koupelna', w: 0.6, d: 0.6, postav: (g) => pracka(g, C.tmava) },

  // ── technika a dílna ──
  zasobnik: {
    nazev: 'Tepelné čerpadlo – vnitřní jednotka + zásobník', skupina: 'Technika', w: 0.6, d: 0.65,
    postav: (g) => { b(g, 0.6, 1.85, 0.65, 0, 0, 0, C.bila); b(g, 0.3, 0.15, 0.01, 0, 1.4, 0.33, C.cerna) },
  },
  tcVenkovni: {
    nazev: 'Tepelné čerpadlo – venkovní jednotka', skupina: 'Technika', w: 1.1, d: 0.45, venku: true,
    postav: (g) => { b(g, 1.1, 0.12, 0.5, 0, 0, 0, C.beton); b(g, 1.1, 0.9, 0.42, 0, 0.12, 0, C.seda); cyl(g, 0.33, 0.02, -0.15, 0.55, 0.21, C.cerna).rotation.x = Math.PI / 2 },
  },
  nadrz200: {
    nazev: 'Akumulační nádrž 200 l (v izolaci)', skupina: 'Technika', w: 0.65, d: 0.65,
    postav: (g) => {
      const plast = m('#b7bcc2', { roughness: 0.55 })
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2
        b(g, 0.04, 0.12, 0.04, Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22, C.tmava)
      }
      cyl(g, 0.31, 1.25, 0, 0.1, 0, plast, 32)
      kuzel(g, 0.18, 0.31, 0.08, 0, 1.35, 0, plast, 32)
      cyl(g, 0.19, 0.02, 0, 1.43, 0, C.tmava, 24)
      // připojovací hrdla s izolací a teploměr
      for (const y of [0.3, 0.6, 0.9, 1.2]) {
        const h = cyl(g, 0.03, 0.14, 0, 0, 0, C.cerna, 12)
        h.rotation.x = Math.PI / 2
        h.position.set(y < 0.7 ? -0.12 : 0.12, y, 0.36)
      }
      const tep = cyl(g, 0.035, 0.015, 0, 0, 0, C.bila, 16)
      tep.rotation.x = Math.PI / 2
      tep.position.set(0, 0.75, 0.315)
      b(g, 0.16, 0.06, 0.004, 0, 1.05, 0.31, C.bila, 0.002)
    },
  },
  rack: { nazev: 'Datový rack', skupina: 'Technika', w: 0.6, d: 0.6, postav: (g) => { b(g, 0.6, 1.2, 0.6, 0, 0, 0, C.cerna) } },
  ponk: {
    nazev: 'Ponk / pracovní stůl (dílna)', skupina: 'Technika', w: 2.0, d: 0.7,
    postav: (g) => { b(g, 2.0, 0.06, 0.7, 0, 0.84, 0, C.drevoSv); nohy(g, 1.95, 0.65, 0.84, C.seda, 0.06); b(g, 1.9, 0.03, 0.6, 0, 0.2, 0, C.drevo) },
  },
  deskaNaradi: {
    nazev: 'Děrovaná deska na nářadí (na stěnu)', skupina: 'Technika', w: 1.2, d: 0.05,
    postav: (g) => {
      b(g, 1.2, 0.8, 0.02, 0, 1.0, 0.01, m('#c9b089'))
      for (const [x, y, w, h, mat] of [[-0.4, 1.35, 0.06, 0.3, C.cervena], [-0.2, 1.4, 0.25, 0.04, C.seda], [0.1, 1.25, 0.04, 0.35, C.zluta], [0.35, 1.3, 0.2, 0.2, C.tmava]] as [number, number, number, number, THREE.Material][]) b(g, w, h, 0.03, x, y, 0.035, mat)
    },
  },
  regal: {
    nazev: 'Kovový regál (dílna, sklad)', skupina: 'Technika', w: 1.2, d: 0.5,
    postav: (g) => { for (let i = 0; i < 5; i++) b(g, 1.2, 0.03, 0.5, 0, i * 0.48, 0, C.seda); nohy(g, 1.2, 0.5, 1.95, C.kov, 0.03); b(g, 0.4, 0.3, 0.35, -0.3, 0.5, 0, C.zluta); b(g, 0.5, 0.25, 0.4, 0.25, 0.99, 0, C.cervena) },
  },
  skrinDilna: {
    nazev: 'Plechová skříň 1,0 m (dvoudveřová)', skupina: 'Technika', w: 1.0, d: 0.5,
    postav: (g) => {
      const plech = m('#c4c8cc', { roughness: 0.45, metalness: 0.3 })
      b(g, 1.0, 0.06, 0.46, 0, 0, -0.01, C.tmava)
      b(g, 1.0, 1.89, 0.5, 0, 0.06, 0, plech, 0.006)
      for (const x of [-0.25, 0.25]) {
        b(g, 0.492, 1.86, 0.012, x, 0.075, 0.253, plech, 0.004)
        for (let i = 0; i < 4; i++) b(g, 0.2, 0.008, 0.004, x, 1.62 + i * 0.03, 0.26, C.tmava) // větrací štěrbiny
      }
      b(g, 0.02, 0.22, 0.03, -0.03, 0.95, 0.27, C.cerna, 0.006)
      b(g, 0.02, 0.22, 0.03, 0.03, 0.95, 0.27, C.cerna, 0.006)
    },
  },
  zasuvkovaSkrin: {
    nazev: 'Dílenská zásuvková skříň 0,7 m (6 zásuvek)', skupina: 'Technika', w: 0.7, d: 0.5,
    postav: (g) => {
      const plech = m('#5d6b78', { roughness: 0.45, metalness: 0.3 })
      b(g, 0.7, 0.95, 0.5, 0, 0, 0, plech, 0.006)
      b(g, 0.72, 0.03, 0.52, 0, 0.95, 0, C.drevoSv, 0.004)
      let y = 0.92
      for (const h of [0.1, 0.1, 0.12, 0.15, 0.18, 0.22]) {
        y -= h + 0.01
        b(g, 0.66, h, 0.012, 0, y, 0.253, plech, 0.003)
        b(g, 0.4, 0.015, 0.02, 0, y + h - 0.03, 0.265, C.kov, 0.004)
      }
    },
  },

  // ── světla ──
  lampaKoule: {
    nazev: 'Závěsné svítidlo – koule', skupina: 'Světla', w: 0.45, d: 0.45, naStrop: true, svetlo: { lm: 1100, bod: [0, -0.94, 0] },
    postav: (g) => {
      cyl(g, 0.003, 0.75, 0, -0.75, 0, C.cerna, 6)
      cyl(g, 0.06, 0.025, 0, -0.025, 0, C.cerna, 24)
      cyl(g, 0.025, 0.06, 0, -0.75, 0, C.cerna, 16)
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.22, 48, 32), C.svitidlo)
      k.position.y = -0.94
      g.add(k)
    },
  },
  svetloStropni: {
    nazev: 'Stropní světlo', skupina: 'Světla', w: 0.45, d: 0.45, naStrop: true, svetlo: { lm: 1800, bod: [0, -0.12, 0] },
    postav: (g) => { cyl(g, 0.2, 0.05, 0, -0.05, 0, C.svitidlo, 32) },
  },
  svetloBodove: {
    nazev: 'Bodové světlo do podhledu', skupina: 'Světla', w: 0.1, d: 0.1, naStrop: true, svetlo: { lm: 450, bod: [0, -0.06, 0] },
    postav: (g) => { cyl(g, 0.045, 0.02, 0, -0.02, 0, C.svitidlo, 16) },
  },
  lustr: {
    nazev: 'Lustr – 6 ramen (spodní hrana ~2,1 m)', skupina: 'Světla', w: 0.8, d: 0.8, svetlo: { lm: 2400, bod: [0, 2.05, 0] },
    postav: (g, p) => {
      const strop = p.strop ?? 2.6
      cyl(g, 0.07, 0.03, 0, strop - 0.03, 0, C.mosaz, 20)
      cyl(g, 0.008, Math.max(0.05, strop - 2.2), 0, 2.2, 0, C.mosaz, 8)
      cyl(g, 0.04, 0.1, 0, 2.12, 0, C.mosaz, 16)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2, x = Math.cos(a) * 0.3, z = Math.sin(a) * 0.3
        const r = b(g, 0.3, 0.014, 0.014, x / 2, 2.15, z / 2, C.mosaz)
        r.rotation.y = -a
        cyl(g, 0.025, 0.04, x, 2.16, z, C.mosaz, 12)
        const zar = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), C.zarovka)
        zar.position.set(x, 2.24, z)
        g.add(zar)
      }
    },
  },
  lampaStojaci: {
    nazev: 'Stojací lampa s látkovým stínidlem', skupina: 'Světla', w: 0.4, d: 0.4, svetlo: { lm: 800, bod: [0, 1.4, 0] },
    postav: (g) => {
      kuzel(g, 0.15, 0.16, 0.025, 0, 0, 0, C.cerna, 32)
      cyl(g, 0.011, 1.3, 0, 0.025, 0, C.mosaz, 10)
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.26, 40, 1, true), C.stinidlo)
      st.position.y = 1.42
      st.castShadow = true
      g.add(st)
      const z = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), C.zarovka)
      z.position.y = 1.36
      g.add(z)
    },
  },
  lampaStolni: {
    nazev: 'Stolní lampa (na stůl nastavte výšku)', skupina: 'Světla', w: 0.28, d: 0.28, svetlo: { lm: 400, bod: [0, 0.42, 0] },
    postav: (g) => {
      kuzel(g, 0.07, 0.09, 0.02, 0, 0, 0, C.cerna, 24)
      cyl(g, 0.009, 0.32, 0, 0.02, 0, C.mosaz, 8)
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.16, 32, 1, true), C.stinidlo)
      st.position.y = 0.4
      st.castShadow = true
      g.add(st)
      const z = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), C.zarovka)
      z.position.y = 0.36
      g.add(z)
    },
  },
  svetloNastenne: {
    nazev: 'Nástěnné svítidlo do interiéru (výška 1,8 m)', skupina: 'Světla', w: 0.2, d: 0.16, svetlo: { lm: 400, bod: [0, 1.85, 0.06] },
    postav: (g) => {
      b(g, 0.11, 0.11, 0.015, 0, 1.7, -0.07, C.mosaz, 0.004) // destička na stěnu
      b(g, 0.018, 0.018, 0.09, 0, 1.76, -0.025, C.mosaz)
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.13, 28, 1, true), C.stinidlo)
      st.position.set(0, 1.82, 0.03)
      st.castShadow = true
      g.add(st)
      const z = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), C.zarovka)
      z.position.set(0, 1.79, 0.03)
      g.add(z)
    },
  },
  svetloFasada: {
    nazev: 'Venkovní nástěnné světlo (na fasádu)', skupina: 'Světla', w: 0.12, d: 0.12, venku: true, svetlo: { lm: 500, bod: [0, -0.2, 0.12] },
    postav: (g) => { b(g, 0.1, 0.2, 0.1, 0, -0.15, 0.05, C.cerna); b(g, 0.08, 0.02, 0.08, 0, -0.17, 0.06, C.svitidlo) },
  },
  sloupekZahradni: {
    nazev: 'Zahradní sloupkové světlo (0,6 m)', skupina: 'Světla', w: 0.14, d: 0.14, venku: true, svetlo: { lm: 300, bod: [0, 0.52, 0] },
    postav: (g) => {
      b(g, 0.12, 0.46, 0.12, 0, 0, 0, C.cerna, 0.01)
      const z = b(g, 0.1, 0.1, 0.1, 0, 0.46, 0, C.zarovka, 0.01)
      z.castShadow = false
      b(g, 0.14, 0.03, 0.14, 0, 0.56, 0, C.cerna, 0.01)
    },
  },
  svetloZemni: {
    nazev: 'Zapuštěné světlo v zemi (nasvícení stromu, fasády)', skupina: 'Světla', w: 0.12, d: 0.12, venku: true, svetlo: { lm: 300, bod: [0, 0.1, 0] },
    postav: (g) => {
      cyl(g, 0.06, 0.012, 0, 0, 0, C.kov, 24)
      cyl(g, 0.04, 0.004, 0, 0.012, 0, C.zarovka, 20)
    },
  },

  // ── pokojové rostliny ──
  monstera: { nazev: 'Monstera', skupina: 'Rostliny', w: 0.9, d: 0.9, postav: (g, p) => monstera(g, p.seed ?? 7) },
  sansevierie: { nazev: 'Tchyňský jazyk (sansevierie)', skupina: 'Rostliny', w: 0.35, d: 0.35, postav: (g, p) => sansevierie(g, p.seed ?? 3) },
  potos: {
    nazev: 'Potos (na polici, splývá dopředu)', skupina: 'Rostliny', w: 0.3, d: 0.3,
    postav: (g, p) => potos(g, p.seed ?? 5, 0, 0.6, true),
  },
  potosZavesny: {
    nazev: 'Potos v závěsném květináči', skupina: 'Rostliny', w: 0.35, d: 0.35, naStrop: true,
    postav: (g, p) => potosZavesny(g, p.seed ?? 9),
  },
  strelicie: { nazev: 'Strelície', skupina: 'Rostliny', w: 0.8, d: 0.8, postav: (g, p) => strelicie(g, p.seed ?? 11) },
  olivovnik: { nazev: 'Olivovník v květináči', skupina: 'Rostliny', w: 0.7, d: 0.7, postav: (g, p) => olivovnik(g, p.seed ?? 17) },

  // ── venku ──
  auto: {
    nazev: 'Auto – kompaktní MPV', skupina: 'Venku', w: 1.86, d: 4.5,
    postav: (g) => postavAuto(g),
  },
  zahradniStul: {
    nazev: 'Zahradní stůl + 6 židlí', skupina: 'Venku', w: 2.2, d: 1.9,
    postav: (g, p) => {
      b(g, 2.2, 0.04, 0.95, 0, 0.72, 0, C.drevo); nohy(g, 2.1, 0.85, 0.72, C.tmava, 0.05)
      for (const x of [-0.7, 0, 0.7]) for (const s of [-1, 1]) {
        const z = new THREE.Group()
        ZIDLE(z, p)
        z.position.set(x, 0, s * 0.72)
        z.rotation.y = s > 0 ? Math.PI : 0
        g.add(z)
      }
    },
  },
  gril: { nazev: 'Kotlový gril se stolkem', skupina: 'Venku', w: 1.14, d: 0.68, postav: (g) => kotlovyGril(g) },
  lehatko: {
    nazev: 'Lehátko', skupina: 'Venku', w: 0.7, d: 1.95,
    postav: (g) => {
      // dubový rám s latěmi, polohovací opěradlo a čalouněná matrace
      for (const x of [-0.31, 0.31]) b(g, 0.05, 0.07, 1.95, x, 0.25, 0, C.dub, 0.006)
      for (const x of [-0.31, 0.31]) for (const z of [-0.8, 0.8]) b(g, 0.05, 0.25, 0.06, x, 0, z, C.dub, 0.006)
      for (let z = -0.2; z < 0.95; z += 0.1) b(g, 0.6, 0.018, 0.07, 0, 0.3, z, C.dub, 0.003)
      mekky(g, 0.6, 0.08, 1.2, 0, 0.32, 0.34, C.latkaBezova, 0.03, 0.06)
      const o = new THREE.Group()
      o.position.set(0, 0.32, -0.25)
      o.rotation.x = 0.72
      g.add(o)
      b(o, 0.6, 0.025, 0.72, 0, -0.02, -0.36, C.dub, 0.004)
      mekky(o, 0.6, 0.08, 0.72, 0, 0, -0.36, C.latkaBezova, 0.03, 0.06)
      mekky(o, 0.42, 0.07, 0.2, 0, 0.08, -0.56, C.latkaZelena, 0.03, 0.12)
    },
  },
  slunecnik: {
    nazev: 'Slunečník Ø 3 m', skupina: 'Venku', w: 3, d: 3,
    postav: (g) => {
      cyl(g, 0.26, 0.06, 0, 0, 0, C.beton, 28)
      cyl(g, 0.024, 2.55, 0, 0.05, 0, C.dub, 14)
      const p = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.5, 8, 1, true), C.platno)
      p.position.y = 2.42
      p.castShadow = p.receiveShadow = true
      g.add(p)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, r = b(g, 1.56, 0.014, 0.018, Math.sin(a) * 0.75, 2.38, Math.cos(a) * 0.75, C.dub)
        r.rotation.set(0, a + Math.PI / 2, 0)
        r.rotateZ(-0.31 * (1))
      }
    },
  },
  ohniste: {
    nazev: 'Ohniště s posezením (2 lavice z kmene, 2 pařezy)', skupina: 'Venku', w: 3.9, d: 3.9,
    postav: (g) => ohniste(g),
  },
  popelnice: { nazev: 'Nádoby na tříděný odpad (3 ks)', skupina: 'Venku', w: 2.0, d: 0.7, postav: (g) => popelnice(g) },

  // ── zahrada ──
  zahonMaly: { nazev: 'Záhon s keři, trávami a trvalkami 1,6 × 0,95 m', skupina: 'Zahrada', w: 1.6, d: 0.95, postav: (g, p) => zahon(g, 1.6, 0.95, p.seed ?? 13) },
  zahonVelky: { nazev: 'Záhon s keři, trávami a trvalkami 3,5 × 1 m', skupina: 'Zahrada', w: 3.5, d: 1.0, postav: (g, p) => zahon(g, 3.5, 1.0, p.seed ?? 11) },
  truhlikBeton: { nazev: 'Betonový truhlík s trávami 2,4 m', skupina: 'Zahrada', w: 2.4, d: 0.6, postav: (g) => truhlik(g, 2.4) },
  vyvysenyZahon: { nazev: 'Vyvýšený záhon na zeleninu 2,4 × 1 m', skupina: 'Zahrada', w: 2.4, d: 1.0, postav: (g) => vyvysenyZahon(g) },
  lavickaZahradni: { nazev: 'Zahradní lavička 1,5 × 0,5 m (sedák 45 cm)', skupina: 'Zahrada', w: 1.5, d: 0.5, postav: (g) => lavice(g, 1.5, 0, 0, true, 0.5) },
  altan: { nazev: 'Altán 3 × 3 m se stolem a lavicemi', skupina: 'Zahrada', w: 3, d: 3, postav: (g) => altan(g) },

  // ── stromy a keře ──
  ...STROMY,
}

// Co je venku, dostane příznak `venku` automaticky podle skupiny (kromě technických kusů označených výslovně).
for (const t of Object.values(KATALOG)) if (t.skupina === 'Venku' || t.skupina === 'Zahrada' || t.skupina === 'Stromy') t.venku = true

/** Postaví model položky: vycentrovaný v počátku, y = 0 podlaha, „předek“ míří do +z. Neznámý typ → null. */
export function postavPolozku(typ: string, p: ParametryPolozky = {}): THREE.Group | null {
  const t = KATALOG[typ]
  if (!t) return null
  const g = new THREE.Group()
  t.postav(g, p)
  return g
}
