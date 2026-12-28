// Složitější kusy nábytku, ze kterých se skládá katalog: sedačky, postel, kuchyňské skříňky, koupelna.
import * as THREE from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { b, C, cyl, KOLIZE, kuzel, MEKKE, mekky } from './pomocne'

/** Čalouněná pohovka / křeslo: rám, područky, opěrák, sedáky a zádové polštáře zvlášť, nízké dřevěné nožky.
 *  `lenoska` prodlouží jedno místo (index `i`) dopředu o `dl` – sedák na natažené nohy;
 *  `podnozka` u jednoho místa vysune relaxační podnožku (jako u polohovací pohovky). */
export function sedacka(g: THREE.Group, w: number, d: number, mat: THREE.Material, o: { x?: number; z?: number; leva?: boolean; prava?: boolean; n?: number; nohy?: THREE.Material; a?: number; bd?: number; lenoska?: { i: number; dl: number }; podnozka?: number } = {}) {
  const { x = 0, z = 0, leva = true, prava = true } = o
  const a = o.a ?? 0.19 // šířka područky
  const bd = o.bd ?? 0.2 // hloubka opěráku
  const wi = w - a * (+leva + +prava)
  const xi = x - w / 2 + (leva ? a : 0)
  const n = o.n ?? Math.max(1, Math.round(wi / 0.75))
  const cw = wi / n
  const nm = o.nohy ?? C.dubTmavy
  const L = o.lenoska
  const li = L ? Math.min(n - 1, Math.max(0, L.i)) : -1
  const dl = L?.dl ?? 0
  b(g, w, 0.62, d, x, 0, z, KOLIZE)
  b(g, w, 0.22, d, x, 0.08, z, mat, 0.03)
  const ra = Math.min(0.075, a * 0.42)
  // područka u lenošky jde až dopředu
  const podrucka = (sx: -1 | 1, ma: boolean) => {
    if (!ma) return
    const kLen = L && ((sx < 0 && li === 0) || (sx > 0 && li === n - 1))
    const dd = kLen ? d + dl : d
    b(g, a, 0.58, dd, x + sx * (w / 2 - a / 2), 0.08, z + (dd - d) / 2, mat, ra)
  }
  podrucka(-1, leva)
  podrucka(1, prava)
  b(g, wi + 0.02, 0.52, bd, xi + wi / 2, 0.28, z - d / 2 + bd / 2, mat, 0.06)
  if (L) {
    // rám lenošky před daným místem (u krajního místa včetně područky)
    const x0 = li === 0 ? x - w / 2 : xi + cw * li
    const x1 = li === n - 1 ? x + w / 2 : xi + cw * (li + 1)
    const zl = z + d / 2 + dl / 2
    b(g, x1 - x0, 0.62, dl, (x0 + x1) / 2, 0, zl, KOLIZE)
    b(g, x1 - x0 - (li === 0 && leva ? a : 0) - (li === n - 1 && prava ? a : 0) + 0.01, 0.22, dl + 0.01, xi + cw * (li + 0.5), 0.08, zl - 0.005, mat, 0.03)
    for (const xx of [x0 + 0.07, x1 - 0.07]) kuzel(g, 0.022, 0.016, 0.08, xx, 0, z + d / 2 + dl - 0.07, nm, 10)
  }
  for (let i = 0; i < n; i++) {
    const cx = xi + cw * (i + 0.5)
    const ext = i === li ? dl : 0
    mekky(g, cw - 0.012, 0.15, d - bd - 0.015 + ext, cx, 0.3, z + bd / 2 + 0.005 + ext / 2, mat, 0.05, 0.12)
    const zp = mekky(g, cw - 0.03, 0.46, 0.17, cx, 0.43, z - d / 2 + bd + 0.07, mat, 0.07, 0.14)
    zp.rotation.x = -0.16
  }
  if (o.podnozka !== undefined) {
    // vysunutá podnožka: čalouněná deska na kovových ramenech, mírně skloněná
    const i = Math.min(n - 1, Math.max(0, o.podnozka))
    const cx = xi + cw * (i + 0.5)
    const p = new THREE.Group()
    p.position.set(cx, 0.32, z + d / 2 + 0.03)
    p.rotation.x = -0.1 // špička mírně nahoru
    mekky(p, cw - 0.04, 0.11, 0.48, 0, -0.03, 0.27, mat, 0.04, 0.1)
    g.add(p)
    // nůžkový mechanismus: dvě překřížená ramena na každé straně
    for (const sx of [-1, 1]) {
      const xr = cx + sx * (cw / 2 - 0.14)
      for (const [z0, y0, z1, y1] of [[0.0, 0.12, 0.42, 0.3], [0.0, 0.3, 0.42, 0.14]]) {
        const dz = z1 - z0, dy = y1 - y0
        const r = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.025, Math.hypot(dz, dy)), C.cerna)
        r.position.set(xr, (y0 + y1) / 2, z + d / 2 + (z0 + z1) / 2)
        r.rotation.x = -Math.atan2(dy, dz)
        r.castShadow = true
        g.add(r)
      }
    }
    b(g, cw, 0.4, 0.5, cx, 0, z + d / 2 + 0.27, KOLIZE)
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kuzel(g, 0.022, 0.016, 0.08, x + sx * (w / 2 - 0.07), 0, z + sz * (d / 2 - 0.07), nm, 10)
}

/** Rohová pohovka 2,8 × 1,8 m: dlouhé rameno vzadu, krátké rameno vpravo dopředu. */
export function rohovaSedacka(g: THREE.Group, mat: THREE.Material) {
  sedacka(g, 2.8, 0.95, mat, { z: -0.425, prava: false, n: 3 })
  b(g, 0.95, 0.62, 0.85, 0.925, 0, 0.475, KOLIZE)
  b(g, 0.95, 0.22, 0.85, 0.925, 0.08, 0.475, mat, 0.03)
  mekky(g, 0.93, 0.15, 0.85, 0.925, 0.3, 0.47, mat, 0.05, 0.12)
  for (const sx of [-1, 1]) kuzel(g, 0.022, 0.016, 0.08, 0.925 + sx * 0.4, 0, 0.83, C.dubTmavy, 10)
}

/** Kuchyňské spodní skříňky: sokl, korpus, dvířka a šuplíky se spárami 3 mm, černé úchytky. Předek do +z. */
export function spodniLinka(g: THREE.Group, W: number, o: { x?: number; z?: number; D?: number; mat?: THREE.Material; moduly?: ('d' | 's')[]; otocit?: boolean } = {}) {
  const { x = 0, z = 0, D = 0.6, mat = C.kuchyn } = o
  const k = new THREE.Group()
  k.position.set(x, 0, z)
  if (o.otocit) k.rotation.y = Math.PI
  g.add(k)
  b(k, W - 0.01, 0.1, D - 0.08, 0, 0, -0.04, C.tmava) // sokl
  b(k, W, 0.76, D - 0.02, 0, 0.1, -0.01, mat) // korpus
  const n = Math.max(1, Math.round(W / 0.6))
  const mw = W / n
  const zf = D / 2 - 0.02 + 0.009
  const front = (cx: number, y0: number, h: number, sirka: number) => {
    b(k, sirka - 0.004, h - 0.004, 0.018, cx, y0 + 0.002, zf, mat, 0.0015)
    const L = Math.min(0.32, sirka * 0.55)
    b(k, L, 0.012, 0.018, cx, y0 + h - 0.045, zf + 0.018, C.cerna, 0.004)
  }
  for (let i = 0; i < n; i++) {
    const cx = -W / 2 + mw * (i + 0.5)
    const typ = o.moduly?.[i] ?? (i % 2 ? 's' : 'd')
    if (typ === 's') {
      let y = 0.1
      for (const h of [0.2, 0.26, 0.3]) {
        front(cx, y, h, mw)
        y += h
      }
    } else {
      front(cx, 0.1, 0.56, mw)
      front(cx, 0.66, 0.2, mw)
    }
  }
}

/** Horní skříňky bez úchytek (otevírání tlakem) – dvířka se spárami. y = spodní hrana. */
export function horniSkrinky(g: THREE.Group, W: number, y: number, h: number, D: number, z: number, mat: THREE.Material) {
  b(g, W, h, D - 0.02, 0, y, z - 0.01, mat, 0.002)
  const n = Math.max(1, Math.round(W / 0.6))
  const mw = W / n
  for (let i = 0; i < n; i++) b(g, mw - 0.004, h - 0.004, 0.018, -W / 2 + mw * (i + 0.5), y + 0.002, z + D / 2 - 0.02 + 0.009, mat, 0.0015)
}

/** Podstavný dřez (kompozit) s pákovou baterií. y = horní plocha desky. */
export function drez(g: THREE.Group, x: number, z: number, y: number, w = 0.55, d = 0.42) {
  b(g, w, 0.006, d, x, y, z, C.tmava, 0.002)
  b(g, w - 0.06, 0.003, d - 0.06, x, y + 0.004, z + 0.005, C.cerna, 0.001)
  const zb = z - d / 2 - 0.04
  kuzel(g, 0.022, 0.025, 0.05, x, y, zb, C.cerna, 16)
  kuzel(g, 0.012, 0.012, 0.28, x, y + 0.05, zb, C.cerna, 12)
  const oblouk = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 8, 20, Math.PI), C.cerna)
  oblouk.rotation.y = Math.PI / 2
  oblouk.position.set(x, y + 0.33, zb + 0.085)
  g.add(oblouk)
  kuzel(g, 0.013, 0.012, 0.07, x, y + 0.26, zb + 0.17, C.cerna, 12)
  const paka = b(g, 0.012, 0.012, 0.1, x + 0.03, y + 0.2, zb - 0.03, C.cerna, 0.004)
  paka.rotation.x = 0.4
}

/** Indukční deska – černé sklo s naznačenými zónami. */
export function varnaDeska(g: THREE.Group, x: number, z: number, y: number, w = 0.58, d = 0.5) {
  b(g, w, 0.006, d, x, y, z, C.cerna, 0.002)
  for (const [dx, dz, r] of [[-0.14, -0.11, 0.1], [0.14, -0.11, 0.08], [-0.14, 0.11, 0.08], [0.14, 0.11, 0.1]]) {
    const k = new THREE.Mesh(new THREE.RingGeometry(r - 0.004, r, 40), C.seda)
    k.rotation.x = -Math.PI / 2
    k.position.set(x + dx * (w / 0.58), y + 0.0065, z + dz)
    g.add(k)
  }
}

/** Postel: rám, čelo, matrace, peřina přes boky, přehnutý lem a polštáře. */
export function postel(g: THREE.Group, w: number, L: number, celo: THREE.Material, polstaru: number) {
  const ram = MEKKE.has(celo) ? celo : C.drevo
  b(g, w + 0.06, 0.62, L, 0, 0, 0, KOLIZE)
  b(g, w + 0.05, 0.22, L, 0, 0.06, 0, ram, MEKKE.has(celo) ? 0.025 : 0.006)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kuzel(g, 0.02, 0.016, 0.06, sx * (w / 2 - 0.05), 0, sz * (L / 2 - 0.08), C.dubTmavy, 10)
  b(g, w + 0.05, w > 1.2 ? 0.75 : 0.5, 0.08, 0, 0.28, -L / 2 + 0.04, celo, MEKKE.has(celo) ? 0.035 : 0.006)
  b(g, w - 0.02, 0.2, L - 0.1, 0, 0.27, 0.03, C.povleceni, 0.05) // matrace s prostěradlem
  const z0 = -L / 2 + 0.55, z1 = L / 2 + 0.005
  const Ld = z1 - z0, zc = (z0 + z1) / 2
  mekky(g, w + 0.06, 0.07, Ld, 0, 0.44, zc, C.deka, 0.03, 0.12)
  for (const sx of [-1, 1]) b(g, 0.03, 0.2, Ld, sx * (w / 2 + 0.015), 0.27, zc, C.deka, 0.012)
  b(g, w + 0.06, 0.2, 0.03, 0, 0.27, z1, C.deka, 0.012)
  mekky(g, w + 0.065, 0.06, 0.2, 0, 0.47, z0 + 0.1, C.povleceni, 0.03, 0.15) // přehnutý lem povlečení
  const pw = Math.min(0.7, (w - 0.1) / polstaru)
  for (let i = 0; i < polstaru; i++) {
    // opřené o čelo postele (zadní hrana výš)
    const p = mekky(g, pw - 0.04, 0.16, 0.46, (i - (polstaru - 1) / 2) * pw, 0.5, -L / 2 + 0.33, C.povleceni, 0.05, 0.16)
    p.rotation.x = 0.38
  }
  if (polstaru > 1) mekky(g, 0.5, 0.11, 0.34, 0, 0.6, -L / 2 + 0.55, C.latkaBezova, 0.04, 0.18).rotation.x = 1.05
}

/** Volně stojící vana: oválný (superelipsa) půdorys 1,7 × 0,8 m, tenký zaoblený okraj, prohloubený vnitřek. */
export function vanaGeo() {
  const A = 0.85, B = 0.4, N = 3.2, SEG = 72
  // profil (odsazení od obrysu, výška): zespodu ven, nahoru, přes okraj a dovnitř na dno
  const prof: [number, number][] = [
    [B - 0.002, 0], [0.12, 0], [0.07, 0.015], [0.035, 0.08], [0.012, 0.25], [0.002, 0.45], [0, 0.56], [0.004, 0.59],
    [0.016, 0.602], [0.03, 0.598], [0.04, 0.585], [0.045, 0.55], [0.06, 0.38], [0.085, 0.22], [0.12, 0.15], [0.17, 0.125], [B - 0.002, 0.12],
  ]
  const pos: number[] = []
  for (const [d, y] of prof)
    for (let i = 0; i < SEG; i++) {
      const t = (i / SEG) * Math.PI * 2
      const c = Math.cos(t), sn = Math.sin(t)
      const ex = Math.sign(c) * Math.abs(c) ** (2 / N), ez = Math.sign(sn) * Math.abs(sn) ** (2 / N)
      pos.push(ex * (A - d), y, ez * (B - d))
    }
  const idx: number[] = []
  for (let r = 0; r < prof.length - 1; r++)
    for (let i = 0; i < SEG; i++) {
      const a = r * SEG + i, b2 = r * SEG + ((i + 1) % SEG), c = a + SEG, d = b2 + SEG
      idx.push(a, c, b2, b2, c, d)
    }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/** Skutečné zrcadlo (odraz scény). Překresluje se jen z blízka a bez zrcadlení v zrcadle. */
let vOdrazu = false
function zrcadlo(g: THREE.Group, w: number, h: number, x: number, y: number, z: number) {
  const r = new Reflector(new THREE.PlaneGeometry(w, h), { textureWidth: 1024, textureHeight: Math.round((1024 * h) / w), color: 0xc9cfd1, multisample: 4 })
  r.position.set(x, y + h / 2, z)
  r.userData.zrcadlo = true
  const puvodni = r.onBeforeRender
  const p = new THREE.Vector3()
  r.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
    if (vOdrazu) return
    r.getWorldPosition(p)
    if (p.distanceTo(camera.position) > 7) return
    vOdrazu = true
    try {
      puvodni.call(this, renderer, scene, camera, geometry, material, group)
    } finally {
      vOdrazu = false
    }
  }
  g.add(r)
  return r
}

/** Umyvadlo na desku – soustružená oválná mísa. y = horní plocha desky. */
const misaGeo = (() => {
  const body = [[0.001, 0], [0.09, 0], [0.16, 0.04], [0.195, 0.1], [0.2, 0.125], [0.188, 0.13], [0.18, 0.1], [0.15, 0.05], [0.08, 0.022], [0.001, 0.02]].map(([x, y]) => new THREE.Vector2(x, y))
  return new THREE.LatheGeometry(body, 48)
})()
function misa(g: THREE.Group, x: number, y: number, z: number) {
  const mm = new THREE.Mesh(misaGeo, C.porcelan)
  mm.scale.set(1.05, 1, 0.85)
  mm.position.set(x, y, z)
  mm.castShadow = true
  mm.receiveShadow = true
  g.add(mm)
  kuzel(g, 0.02, 0.02, 0.004, x, y + 0.02, z, C.nerez, 16) // výpusť
}

/** Závěsná skříňka s deskou, umyvadly na desku, baterií a zrcadlem. */
export function umyvadla(g: THREE.Group, w: number, d: number, xs: number[]) {
  b(g, w, 0.45, d - 0.02, 0, 0.35, -0.01, C.drevoSv)
  for (const x of xs.length > 1 ? [-w / 4, w / 4] : [0]) b(g, w / (xs.length > 1 ? 2 : 1) - 0.004, 0.446, 0.018, x, 0.352, d / 2 - 0.011, C.drevoSv, 0.0015)
  b(g, w, 0.025, d, 0, 0.8, 0, C.porcelan, 0.004)
  for (const x of xs) {
    misa(g, x, 0.825, 0.03)
    kuzel(g, 0.012, 0.014, 0.3, x, 0.825, -d / 2 + 0.06, C.cerna, 12)
    b(g, 0.018, 0.018, 0.14, x, 1.1, -d / 2 + 0.12, C.cerna, 0.006)
  }
  const zw = Math.min(w - 0.1, 1.1)
  b(g, zw + 0.02, 0.72, 0.012, 0, 1.12, -d / 2 + 0.006, C.cerna, 0.004)
  zrcadlo(g, zw, 0.7, 0, 1.13, -d / 2 + 0.0135)
}

/** Pračka / sušička: bílé tělo, ovládací panel, kulatá dvířka s průzorem. */
export function pracka(g: THREE.Group, ram: THREE.Material) {
  b(g, 0.6, 0.85, 0.58, 0, 0, -0.01, C.bila, 0.012)
  b(g, 0.16, 0.05, 0.004, -0.12, 0.76, 0.281, C.tabule, 0.002)
  const kn = cyl(g, 0.025, 0.02, 0.15, 0.76, 0.29, C.seda, 20)
  kn.rotation.x = Math.PI / 2
  const d = cyl(g, 0.2, 0.035, 0, 0.42, 0.29, ram, 40)
  d.rotation.x = Math.PI / 2
  d.position.set(0, 0.42, 0.29)
  const s = cyl(g, 0.145, 0.01, 0, 0.42, 0.31, C.tabule, 40)
  s.rotation.x = Math.PI / 2
  s.position.set(0, 0.42, 0.31)
}
