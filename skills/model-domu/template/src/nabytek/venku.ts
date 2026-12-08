// Venkovní kusy: ohniště, záhony, truhlík, popelnice, lavička, altán.
// Vše vycentrované v počátku, y = 0 je terén, „předek“ míří do +z.
import * as THREE from 'three'
import { b, cyl, drevoM, kuzel, m, nahoda } from './pomocne'

const V = {
  strk: m('#b9b3a7', { roughness: 1 }),
  kamen: [m('#8f8a82', { roughness: 0.95, flatShading: true }), m('#a09a90', { roughness: 0.95, flatShading: true })],
  popel: m('#4a4541', { roughness: 1 }),
  uhel: m('#2a2420', { roughness: 0.9 }),
  kura: m('#5e4a38', { roughness: 0.95 }),
  rez: drevoM('#d2b48a', 0.9), // čerstvě řezané dřevo
  beton: m('#a7a59f', { roughness: 0.95 }),
  mulc: m('#4a3626', { roughness: 1 }),
  hlina: m('#3e2f22', { roughness: 1 }),
  modrin: drevoM('#c08f5c', 0.9),
  sloupek: drevoM('#9c7448', 0.9),
  strecha: m('#4a4d50', { roughness: 0.7 }),
  trava: m('#b9b56c', { roughness: 0.9 }),
  keru: [m('#4d7d3a', { flatShading: true }), m('#5e8e44', { flatShading: true }), m('#6f8f45', { flatShading: true })],
  kvety: [m('#e6a0c0'), m('#e8d36a'), m('#b78ad8'), m('#f2f0e6')],
  salat: [m('#8cbf58', { flatShading: true }), m('#5d8f3a', { flatShading: true })],
  popelnice: [m('#d8b43a', { roughness: 0.6 }), m('#3d6ea8', { roughness: 0.6 }), m('#3f7a45', { roughness: 0.6 })],
  popelniceVicko: m('#2a2c2e', { roughness: 0.6 }),
}

/** Ohniště: štěrkový kruh s kamenným věncem, popelem a polenem, dvě lavice z půleného kmene a dva pařezy na sezení. */
export function ohniste(g: THREE.Group) {
  const strk = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.08, 0.03, 40), V.strk)
  strk.position.y = 0.015
  strk.receiveShadow = true
  g.add(strk)
  const rnd = nahoda(7)
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2
    const k = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13 + rnd() * 0.04, 0), V.kamen[i % 2])
    k.position.set(Math.cos(a) * 0.58, 0.09, Math.sin(a) * 0.58)
    k.scale.set(1.25, 0.75 + rnd() * 0.2, 1)
    k.rotation.set(rnd(), -a, rnd() * 0.5)
    k.castShadow = k.receiveShadow = true
    g.add(k)
  }
  const popel = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.03, 24), V.popel)
  popel.position.y = 0.04
  g.add(popel)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.3
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.62, 8), V.uhel)
    p.position.set(Math.cos(a) * 0.12, 0.12, Math.sin(a) * 0.12)
    p.rotation.set(0, -a, Math.PI / 2 - 0.35)
    p.castShadow = true
    g.add(p)
  }
  // lavice z půleného kmene na dvou špalcích
  const lavice = (x: number, z: number, podelX: boolean) => {
    const L = 1.6
    for (const t of [-0.55, 0.55]) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.26, 12), V.kura)
      sp.position.set(x + (podelX ? t : 0), 0.13, z + (podelX ? 0 : t))
      sp.castShadow = sp.receiveShadow = true
      g.add(sp)
    }
    const kmen = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, L, 16, 1, false, Math.PI / 2, Math.PI), V.kura)
    kmen.rotation.set(-Math.PI / 2, 0, Math.PI / 2) // osa podél X, půlkmen kůrou dolů, řez nahoře
    kmen.castShadow = kmen.receiveShadow = true
    const osa = new THREE.Group()
    osa.add(kmen)
    osa.position.set(x, 0.45, z)
    if (!podelX) osa.rotation.y = Math.PI / 2
    g.add(osa)
    b(g, podelX ? L : 0.36, 0.012, podelX ? 0.36 : L, x, 0.444, z, V.rez)
  }
  lavice(0, -1.6, true)
  lavice(1.6, 0, false)
  // pařezy
  for (const [x, z] of [[-1.5, 0.55], [-0.45, 1.55]] as const) {
    kuzel(g, 0.2, 0.23, 0.42, x, 0, z, V.kura, 14)
    cyl(g, 0.19, 0.012, x, 0.42, z, V.rez, 14)
  }
}

/** Záhon w × d s mulčem, keři, trávami a trvalkami (náhodně podle seedu). */
export function zahon(g: THREE.Group, w: number, d: number, seed: number) {
  const rnd = nahoda(seed)
  b(g, w, 0.05, d, 0, 0, 0, V.mulc, 0.01)
  const n = Math.max(4, Math.round(w * d * 1.8))
  for (let i = 0; i < n; i++) {
    const x = (rnd() - 0.5) * (w - 0.5)
    const z = (rnd() - 0.5) * (d - 0.5)
    const r = rnd()
    if (r < 0.42) {
      const R = 0.2 + rnd() * 0.2
      const k = new THREE.Mesh(new THREE.IcosahedronGeometry(R, 1), V.keru[i % 3])
      k.position.set(x, 0.05 + R * 0.8, z)
      k.scale.y = 0.85
      k.rotation.set(rnd() * 3, rnd() * 3, 0)
      k.castShadow = true
      g.add(k)
    } else if (r < 0.7) {
      // tráva: chomáč štíhlých kuželů
      const v = 0.5 + rnd() * 0.4
      for (let j = 0; j < 4; j++) {
        const a = (j / 4) * Math.PI * 2
        const t = new THREE.Mesh(new THREE.ConeGeometry(0.03, v, 5), V.trava)
        t.position.set(x + Math.cos(a) * 0.06, 0.05 + v / 2, z + Math.sin(a) * 0.06)
        t.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25)
        g.add(t)
      }
    } else {
      const v = 0.3 + rnd() * 0.3
      cyl(g, 0.006, v, x, 0.05, z, V.keru[0], 5)
      const kv = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), V.kvety[i % V.kvety.length])
      kv.position.set(x, 0.05 + v, z)
      g.add(kv)
    }
  }
}

/** Betonový truhlík s trávami (délka L, šířka 0,6 m, výška 0,5 m). */
export function truhlik(g: THREE.Group, L: number) {
  b(g, L, 0.5, 0.6, 0, 0, 0, V.beton, 0.01)
  const rnd = nahoda(Math.round(L * 10))
  for (let x = -L / 2 + 0.4; x < L / 2 - 0.15; x += 0.55) {
    for (let j = 0; j < 5; j++) {
      const a = (j / 5) * Math.PI * 2
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.75, 5), V.trava)
      t.position.set(x + Math.cos(a) * 0.08, 0.5 + 0.37, Math.sin(a) * 0.1)
      t.rotation.set(Math.sin(a) * 0.3, rnd(), -Math.cos(a) * 0.3)
      g.add(t)
    }
  }
}

/** Vyvýšený dřevěný záhon na zeleninu 2,4 × 1 m (v. 45 cm). */
export function vyvysenyZahon(g: THREE.Group) {
  const W = 2.4, D = 1, H = 0.45, t = 0.045
  b(g, W, H, t, 0, 0, -D / 2 + t / 2, V.modrin)
  b(g, W, H, t, 0, 0, D / 2 - t / 2, V.modrin)
  b(g, t, H, D - 2 * t, -W / 2 + t / 2, 0, 0, V.modrin)
  b(g, t, H, D - 2 * t, W / 2 - t / 2, 0, 0, V.modrin)
  b(g, W - 2 * t, 0.03, D - 2 * t, 0, H - 0.08, 0, V.hlina, 0.005)
  const rnd = nahoda(5)
  for (let i = 0; i < 6; i++) {
    // salátové růžice
    const k = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), V.salat[i % 2])
    k.position.set(-0.9 + i * 0.36, H - 0.02, -0.2 + (i % 2) * 0.35)
    k.scale.y = 0.55
    k.rotation.set(rnd() * 3, rnd() * 3, 0)
    k.castShadow = true
    g.add(k)
  }
}

/** Tři nádoby na tříděný odpad. */
export function popelnice(g: THREE.Group) {
  V.popelnice.forEach((mat, i) => {
    const x = (i - 1) * 0.68
    b(g, 0.6, 0.98, 0.7, x, 0, 0, mat, 0.03)
    b(g, 0.62, 0.05, 0.72, x, 0.98, 0, V.popelniceVicko, 0.02)
    b(g, 0.3, 0.03, 0.03, x, 0.9, 0.36, V.popelniceVicko, 0.008) // madlo
  })
}

/** Lavice z prken na betonových blocích (sedák 45 cm). */
export function lavice(g: THREE.Object3D, L: number, x: number, z: number, podelX: boolean, hloubka = 0.45) {
  const sk = new THREE.Group()
  sk.position.set(x, 0, z)
  if (!podelX) sk.rotation.y = Math.PI / 2
  const nb = Math.max(2, Math.round(L / 1.1) + 1)
  for (let i = 0; i < nb; i++) b(sk, 0.1, 0.41, hloubka - 0.04, -L / 2 + 0.15 + (i * (L - 0.3)) / (nb - 1), 0, 0, V.beton)
  const prken = 4
  const sir = (hloubka - (prken - 1) * 0.012) / prken
  for (let i = 0; i < prken; i++) b(sk, L, 0.04, sir, 0, 0.41, -hloubka / 2 + sir / 2 + i * (sir + 0.012), V.modrin)
  g.add(sk)
}

/** Altán 3 × 3 m: dřevěná podlaha, čtyři sloupky, jehlanová střecha, zábradlí na třech stranách, stůl a dvě lavice. Vstup z +z. */
export function altan(g: THREE.Group) {
  const S = 3, hS = 2.3
  b(g, S, 0.12, S, 0, 0, 0, V.modrin)
  const p = S / 2 - 0.08
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b(g, 0.12, hS, 0.12, sx * p, 0.12, sz * p, V.sloupek)
  // věnec a jehlanová střecha
  for (const sz of [-1, 1]) b(g, S, 0.16, 0.1, 0, 0.12 + hS - 0.16, sz * p, V.sloupek)
  for (const sx of [-1, 1]) b(g, 0.1, 0.16, S, sx * p, 0.12 + hS - 0.16, 0, V.sloupek)
  const r = ((S + 0.7) / 2) * Math.SQRT2
  const st = new THREE.Mesh(new THREE.ConeGeometry(r, 1.0, 4, 1), V.strecha)
  st.rotation.y = Math.PI / 4
  st.position.y = 0.12 + hS + 0.5
  st.castShadow = st.receiveShadow = true
  g.add(st)
  // zábradlí vzadu a po bocích (vstup zepředu)
  b(g, S - 0.24, 0.06, 0.06, 0, 0.12 + 0.85, -p, V.sloupek)
  for (const sx of [-1, 1]) b(g, 0.06, 0.06, S - 0.24, sx * p, 0.12 + 0.85, 0, V.sloupek)
  for (let i = 1; i < 12; i++) {
    const u = -p + (i * 2 * p) / 12
    b(g, 0.03, 0.85, 0.03, u, 0.12, -p, V.sloupek)
    for (const sx of [-1, 1]) if (u < p - 0.5) b(g, 0.03, 0.85, 0.03, sx * p, 0.12, u, V.sloupek)
  }
  const st0 = new THREE.Group()
  st0.position.y = 0.12
  g.add(st0)
  b(st0, 1.3, 0.04, 0.75, 0, 0.71, 0, V.modrin)
  for (const sx of [-1, 1]) b(st0, 0.08, 0.71, 0.6, sx * 0.55, 0, 0, V.sloupek)
  lavice(st0, 1.4, 0, -0.68, true, 0.4)
  lavice(st0, 1.4, 0, 0.68, true, 0.4)
}
