// Kotlový gril se stolkem (skupina „Venku“).
import * as THREE from 'three'
import { b, C, cyl, drevoM, kuzel, m } from './pomocne'
import { slouc } from './rostliny'

const SMALT = m('#17191b', { roughness: 0.16, side: THREE.DoubleSide }) // lesklý černý smalt kotle a poklopu
const PALUBA = drevoM('#a07a52', 0.9)
const PYTEL = m('#b9946a', { roughness: 0.95 })
const LAHEV = m('#4f7d3a', { roughness: 0.4 })

/** Kotlový gril na dřevěné uhlí (Ø 57 cm): zavřený poklop s teploměrem, vpravo stolek s náčiním. */
export function kotlovyGril(g: THREE.Group) {
  const X = -0.25, R = 0.285, Y = 0.76 // střed kotle, poloměr, výška okraje
  const sit = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => geo.translate(x, y, z)
  const tyc = (a: [number, number, number], c: [number, number, number], r: number) => {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...c).sub(A)
    const geo = new THREE.CylinderGeometry(r, r, d.length(), 8)
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()))
    const p = A.addScaledVector(d, 0.5)
    return geo.translate(p.x, p.y, p.z)
  }
  const kruh = (r: number, t: number, x: number, y: number, z: number) => sit(new THREE.TorusGeometry(r, t, 8, 56).rotateX(Math.PI / 2), x, y, z)
  // profil polokoule: t = 0 u okraje, 1 na ose
  const profil = (h: number, r = R) => Array.from({ length: 19 }, (_, i) => {
    const a = (i / 18) * (Math.PI / 2)
    return new THREE.Vector2(Math.max(0.0005, r * Math.cos(a)), h * Math.sin(a))
  })
  const kusy: [THREE.BufferGeometry, THREE.Material][] = []

  // kotel, okraj, popelník a páka větrání
  kusy.push([sit(new THREE.LatheGeometry(profil(-0.235).reverse(), 56), X, Y, 0), SMALT])
  kusy.push([kruh(R + 0.002, 0.007, X, Y, 0), SMALT])
  kusy.push([sit(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 32), X, Y - 0.29, 0), C.nerez])
  kusy.push([kruh(0.1, 0.005, X, Y - 0.35, 0), C.kov])
  kusy.push([tyc([X, Y - 0.25, 0.09], [X, Y - 0.27, 0.27], 0.005), C.kov], [tyc([X, Y - 0.268, 0.25], [X, Y - 0.28, 0.33], 0.012), C.cerna])
  // tři nohy: vpředu jedna, vzadu dvě s kolečky
  const pata = (a: number, r: number): [number, number] => [X + Math.sin(a) * r, Math.cos(a) * r]
  const uhly = [0, (2 * Math.PI) / 3, (-2 * Math.PI) / 3]
  uhly.forEach((a, i) => {
    const [x0, z0] = pata(a, 0.2), [x1, z1] = pata(a, 0.3), dole = i ? 0.09 : 0.012
    kusy.push([tyc([x0, Y - 0.16, z0], [x1, dole, z1], 0.013), C.nerez])
    if (!i) kusy.push([sit(new THREE.SphereGeometry(0.018, 12, 8), x1, 0.018, z1), C.cerna])
    else {
      const ven = x1 + Math.sign(x1 - X) * 0.012
      kusy.push([sit(new THREE.TorusGeometry(0.07, 0.02, 12, 36).rotateY(Math.PI / 2), ven, 0.09, z1), C.cerna])
      kusy.push([sit(new THREE.CylinderGeometry(0.06, 0.06, 0.016, 28).rotateZ(Math.PI / 2), ven, 0.09, z1), C.seda])
      kusy.push([sit(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 14).rotateZ(Math.PI / 2), ven, 0.09, z1), C.nerez])
    }
  })
  const osa = uhly.slice(1).map((a) => pata(a, 0.3))
  kusy.push([tyc([osa[0][0], 0.09, osa[0][1]], [osa[1][0], 0.09, osa[1][1]], 0.007), C.kov])
  // drátěná police mezi nohama
  const police = uhly.map((a) => pata(a, 0.272))
  police.forEach(([x, z], i) => { const [x2, z2] = police[(i + 1) % 3]; kusy.push([tyc([x, 0.24, z], [x2, 0.24, z2], 0.006), C.kov]) })
  for (let i = 1; i < 9; i++) {
    const t = i / 9, [a, l, p] = police // příčky od přední nohy dozadu
    kusy.push([tyc([a[0] + (l[0] - a[0]) * t, 0.24, a[1] + (l[1] - a[1]) * t], [a[0] + (p[0] - a[0]) * t, 0.24, a[1] + (p[1] - a[1]) * t], 0.003), C.kov])
  }

  // stolek vpravo: ocelový rám, modřínové latě, spodní police
  const xa = 0.075, xb = 0.55, za = -0.24, zb = 0.24, yS = 0.8
  for (const x of [xa + 0.015, xb - 0.015]) for (const z of [za + 0.015, zb - 0.015]) b(g, 0.025, yS, 0.025, x, 0, z, C.cerna, 0.003)
  for (const y of [yS - 0.03, 0.22]) {
    for (const z of [za + 0.015, zb - 0.015]) b(g, xb - xa - 0.05, 0.025, 0.02, (xa + xb) / 2, y, z, C.cerna, 0.003)
    for (const x of [xa + 0.015, xb - 0.015]) b(g, 0.02, 0.025, zb - za - 0.05, x, y, 0, C.cerna, 0.003)
  }
  const lati = 6, sl = (zb - za) / lati
  for (let i = 0; i < lati; i++) {
    b(g, xb - xa, 0.024, sl - 0.006, (xa + xb) / 2, yS, za + sl * (i + 0.5), PALUBA, 0.003)
    b(g, xb - xa - 0.03, 0.018, sl - 0.008, (xa + xb) / 2, 0.245, za + sl * (i + 0.5), PALUBA, 0.003)
  }
  // na stolku prkénko, talíř a lahvička oleje; dole pytel uhlí
  const yD = yS + 0.024
  b(g, 0.2, 0.02, 0.3, 0.2, yD, 0.03, C.dubTmavy, 0.006)
  b(g, 0.022, 0.004, 0.17, 0.25, yD + 0.02, 0.0, C.nerez, 0.001)
  b(g, 0.024, 0.016, 0.1, 0.25, yD + 0.02, 0.13, C.cerna, 0.005)
  kuzel(g, 0.11, 0.07, 0.016, 0.42, yD, 0.1, C.porcelan, 36)
  cyl(g, 0.028, 0.13, 0.4, yD, -0.14, LAHEV, 20)
  kuzel(g, 0.01, 0.028, 0.035, 0.4, yD + 0.13, -0.14, LAHEV, 20)
  cyl(g, 0.011, 0.04, 0.4, yD + 0.165, -0.14, C.cerna, 14)
  cyl(g, 0.024, 0.09, 0.48, yD, -0.14, C.dubTmavy, 18) // mlýnek
  b(g, 0.32, 0.4, 0.2, 0.31, 0.263, 0, PYTEL, 0.05)
  // háčky s náčiním na přední hraně: kleště, obracečka, kartáč
  const zH = zb + 0.012
  for (const x of [0.18, 0.31, 0.44]) kusy.push([tyc([x, yS - 0.015, zb - 0.005], [x, yS - 0.02, zH + 0.012], 0.003), C.kov])
  for (const o of [-1, 1]) kusy.push([tyc([0.18, yS - 0.02, zH], [0.18 + o * 0.022, yS - 0.4, zH], 0.005), C.nerez])
  kusy.push([tyc([0.31, yS - 0.02, zH], [0.31, yS - 0.17, zH], 0.01), C.dub], [tyc([0.31, yS - 0.17, zH], [0.31, yS - 0.31, zH], 0.004), C.nerez])
  kusy.push([tyc([0.44, yS - 0.02, zH], [0.44, yS - 0.24, zH], 0.01), C.dub])
  b(g, 0.075, 0.11, 0.004, 0.31, yS - 0.41, zH, C.nerez, 0.001)
  b(g, 0.05, 0.08, 0.025, 0.44, yS - 0.32, zH, C.cerna, 0.004)
  slouc(g, kusy)

  // poklop
  {
    const v: [THREE.BufferGeometry, THREE.Material][] = []
    v.push([sit(new THREE.LatheGeometry(profil(0.215, R + 0.006), 56), X, Y + 0.012, 0), SMALT])
    v.push([kruh(R + 0.006, 0.005, X, Y + 0.012, 0), SMALT])
    // madlo s nerezovými držáky, větrací klapka, teploměr
    for (const x of [-0.075, 0.075]) v.push([tyc([X + x, Y + 0.15, 0.2], [X + x, Y + 0.185, 0.265], 0.005), C.nerez])
    v.push([tyc([X - 0.1, Y + 0.185, 0.265], [X + 0.1, Y + 0.185, 0.265], 0.014), C.cerna])
    v.push([sit(new THREE.CylinderGeometry(0.042, 0.042, 0.006, 32), X, Y + 0.23, 0), C.nerez])
    v.push([sit(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 14), X, Y + 0.24, 0), C.cerna])
    const smer = new THREE.Vector3(0.62, 0.62, 0.48).normalize()
    const bod = new THREE.Vector3(smer.x / (R + 0.006) ** 2, smer.y / 0.215 ** 2, smer.z / (R + 0.006) ** 2) // jen směr normály elipsoidu
    const nq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), bod.normalize())
    const t = 1 / Math.sqrt((smer.x ** 2 + smer.z ** 2) / (R + 0.006) ** 2 + smer.y ** 2 / 0.215 ** 2)
    const p = smer.clone().multiplyScalar(t)
    for (const [r, h, mat] of [[0.034, 0.02, C.nerez], [0.029, 0.023, C.bila]] as [number, number, THREE.Material][]) v.push([sit(new THREE.CylinderGeometry(r, r, h, 28).applyQuaternion(nq), X + p.x, Y + 0.012 + p.y, p.z), mat])
    v.push([sit(new THREE.BoxGeometry(0.003, 0.002, 0.036).translate(0, 0.0125, 0.006).rotateY(0.7).applyQuaternion(nq), X + p.x, Y + 0.012 + p.y, p.z), C.cervena])
    slouc(g, v)
  }
  b(g, 0.09, 0.03, 0.02, X, Y - 0.01, -R - 0.012, C.nerez, 0.003) // pant
}
