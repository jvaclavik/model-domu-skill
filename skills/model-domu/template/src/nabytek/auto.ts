// Auto: kompaktní MPV s vysokou střechou (4,50 × 1,86 × 1,84 m, rozvor 2,75 m). Předek míří do +z.
import * as THREE from 'three'
import { b, m } from './pomocne'

const AUTO = {
  lak: new THREE.MeshPhysicalMaterial({ color: '#9aa1a8', metalness: 0.6, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 }),
  sklo: new THREE.MeshPhysicalMaterial({ color: '#141a1f', metalness: 0.2, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 }),
  plast: m('#1d1f21', { roughness: 0.7 }),
  pneu: m('#1a1a1a', { roughness: 0.9 }),
  disk: m('#b7bcc1', { metalness: 0.9, roughness: 0.3 }),
  svetlo: m('#e9eef2', { roughness: 0.15, emissive: '#cfe4ff', emissiveIntensity: 0.15 }),
  zadni: m('#8e1c1c', { roughness: 0.25, emissive: '#5a0808', emissiveIntensity: 0.4 }),
  chrom: m('#d7dbdf', { metalness: 1, roughness: 0.18 }),
  spz: m('#f4f4f0', { roughness: 0.6 }),
}

/** Plocha ve svislé rovině boku auta (x = konst.) z bodů [z, y]. */
function bokPlocha(g: THREE.Group, body: [number, number][], x: number, mat: THREE.Material, ven: 1 | -1) {
  // ShapeGeometry má líc vždy do +z; zrcadlením tvaru a otočením míří líc ven z boku auta
  const sh = new THREE.Shape(body.map(([z, y]) => new THREE.Vector2(ven * -z, y)))
  const geo = new THREE.ShapeGeometry(sh)
  geo.rotateY((ven * Math.PI) / 2)
  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.x = x
  g.add(mesh)
  return mesh
}

export function postavAuto(g: THREE.Group) {
  const L = 4.5, W = 1.84, H = 1.84
  const zr = -L / 2, zf = L / 2
  // boční profil karoserie (z dozadu → dopředu, y nahoru); dole nad koly
  const profil: [number, number][] = [
    [zr + 0.06, 0.3], [zr, 0.42], [zr - 0.02, 0.62], [zr + 0.01, 1.05], [zr + 0.05, 1.62], [zr + 0.12, 1.78], [zr + 0.25, H - 0.02],
    [0.45, H - 0.02], [0.62, 1.78], [1.32, 1.17], [1.45, 1.12], [2.0, 1.0], [zf - 0.08, 0.93], [zf, 0.8], [zf + 0.01, 0.55], [zf - 0.05, 0.3],
  ]
  const bev = 0.07
  // zkosení hran (bevel) tvar rozšíří o `bev` do všech stran → profil o tolik zmenšit
  const body = profil.map(([z, y]) => new THREE.Vector2(z * ((L / 2 - bev) / (L / 2)), 0.3 + bev + ((y - 0.3) * (H - 0.3 - 2 * bev)) / (H - 0.3)))
  // podběhy: oblouky nad koly ve spodní hraně (spodní hrana vede zepředu dozadu)
  const R = 0.4 + bev
  for (const zw of [1.3, -1.45]) {
    const t0 = Math.asin(Math.min(1, (0.3 + bev - 0.33) / R))
    for (let i = 0; i <= 16; i++) {
      const t = t0 + ((Math.PI - 2 * t0) * i) / 16
      body.push(new THREE.Vector2(zw + R * Math.cos(t), 0.33 + R * Math.sin(t)))
    }
  }
  const sh = new THREE.Shape(body)
  const geo = new THREE.ExtrudeGeometry(sh, { depth: W - 2 * bev, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 4, curveSegments: 8 })
  geo.rotateY(-Math.PI / 2)
  geo.translate((W - 2 * bev) / 2, 0, 0)
  geo.computeVertexNormals()
  const karos = new THREE.Mesh(geo, AUTO.lak)
  karos.castShadow = true
  karos.receiveShadow = true
  g.add(karos)
  const xb = W / 2 + 0.004 // povrch boku (bok je svislý, zaoblené jsou jen hrany)
  // boční okna: přední (ve dveřích), posuvné dveře, zadní pevné
  const okna: [number, number][][] = [
    [[0.32, 1.14], [1.22, 1.14], [0.62, 1.7], [0.32, 1.7]],
    [[-0.98, 1.12], [0.2, 1.12], [0.2, 1.72], [-0.98, 1.72]],
    [[-2.05, 1.1], [-1.1, 1.1], [-1.1, 1.72], [-1.98, 1.72], [-2.08, 1.55]],
  ]
  for (const ven of [1, -1] as const) {
    const x = ven * xb
    for (const o of okna) bokPlocha(g, o, x, AUTO.sklo, ven)
    // černé sloupky B a C, lišta posuvných dveří, kliky
    bokPlocha(g, [[0.2, 1.1], [0.32, 1.1], [0.32, 1.72], [0.2, 1.72]], x + ven * 0.001, AUTO.plast, ven)
    bokPlocha(g, [[-1.1, 1.08], [-0.98, 1.08], [-0.98, 1.72], [-1.1, 1.72]], x + ven * 0.001, AUTO.plast, ven)
    bokPlocha(g, [[-1.98, 1.02], [-0.98, 1.02], [-0.98, 1.035], [-1.98, 1.035]], x + ven * 0.001, AUTO.plast, ven)
    for (const z of [0.15, -0.9]) b(g, 0.025, 0.025, 0.16, ven * (xb + 0.012), 1.0, z, AUTO.plast, 0.008)
    // spodní plastový lem
    bokPlocha(g, [[zr + 0.1, 0.3], [zf - 0.1, 0.3], [zf - 0.1, 0.4], [zr + 0.1, 0.4]], x + ven * 0.001, AUTO.plast, ven)
    // zrcátko
    b(g, 0.2, 0.13, 0.1, ven * (W / 2 + 0.1), 1.12, 1.2, AUTO.lak, 0.03)
    b(g, 0.17, 0.1, 0.005, ven * (W / 2 + 0.1), 1.135, 1.145, AUTO.plast)
    // střešní ližiny
    b(g, 0.04, 0.05, 2.5, ven * 0.66, H - 0.02, -0.75, AUTO.plast, 0.012)
  }
  // čelní sklo (šikmé) a zadní okno v pátých dveřích
  const cs = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, Math.hypot(0.7, 0.61)), AUTO.sklo)
  cs.rotation.x = -Math.atan2(0.7, 0.61)
  // nad plochu karoserie (zaoblené hrany ji o pár cm „nafouknou“)
  cs.position.set(0, (1.17 + 1.78) / 2, (1.32 + 0.62) / 2).addScaledVector(new THREE.Vector3(0, Math.sin(-cs.rotation.x), Math.cos(cs.rotation.x)), 0.03)
  g.add(cs)
  const zo = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.26, 0.6), AUTO.sklo)
  zo.position.set(0, 1.4, zr + 0.02)
  zo.rotation.set(0.05, Math.PI, 0)
  g.add(zo)
  // příď: úzká maska s chromovou lištou mezi světlomety, spodní mřížka, nárazník
  b(g, 0.98, 0.1, 0.03, 0, 0.82, zf - 0.005, AUTO.plast, 0.01)
  b(g, 0.98, 0.012, 0.01, 0, 0.87, zf + 0.012, AUTO.chrom)
  for (const sx of [-1, 1]) {
    const sv = b(g, 0.34, 0.08, 0.06, sx * 0.67, 0.83, zf - 0.04, AUTO.svetlo, 0.015)
    sv.rotation.y = sx * 0.25
  }
  b(g, 1.3, 0.16, 0.04, 0, 0.42, zf - 0.005, AUTO.plast, 0.02)
  b(g, 1.84, 0.08, 0.1, 0, 0.3, zf - 0.07, AUTO.plast, 0.02)
  b(g, 0.52, 0.11, 0.01, 0, 0.6, zf + 0.012, AUTO.spz, 0.004)
  // záď: svislá světla v rozích, nárazník, SPZ, klika páté dveře
  for (const sx of [-1, 1]) b(g, 0.06, 0.5, 0.05, sx * (W / 2 - 0.05), 0.95, zr - 0.005, AUTO.zadni, 0.012)
  b(g, 1.84, 0.16, 0.08, 0, 0.3, zr + 0.03, AUTO.plast, 0.02)
  b(g, 0.52, 0.11, 0.01, 0, 0.82, zr - 0.012, AUTO.spz, 0.004)
  b(g, 0.3, 0.025, 0.02, 0, 1.02, zr - 0.012, AUTO.chrom, 0.006)
  // kola 205/60 R16 s disky z lehké slitiny
  for (const sx of [-1, 1]) for (const z of [-1.45, 1.3]) {
    const k = new THREE.Group()
    k.position.set(sx * (W / 2 - 0.12), 0.33, z)
    k.rotation.z = Math.PI / 2
    const pn = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.205, 32), AUTO.pneu)
    pn.castShadow = true
    k.add(pn)
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.01, 32), AUTO.disk)
    d.position.y = sx * 0.103
    k.add(d)
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.19), AUTO.plast)
      p.position.set(0, sx * 0.106, 0)
      p.rotation.y = (i / 5) * Math.PI
      k.add(p)
    }
    g.add(k)
    // tmavý podběh nad kolem
    const pb = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.03, 6, 24, Math.PI), AUTO.plast)
    pb.rotation.y = Math.PI / 2
    pb.position.set(sx * (W / 2 + 0.005), 0.33, z)
    g.add(pb)
  }
  // tmavé „vnitřky“ podběhů, aby nebyla vidět karoserie skrz kola
  for (const z of [-1.45, 1.3]) b(g, W - 0.5, 0.45, 0.9, 0, 0.3, z, AUTO.plast, 0.02).castShadow = false
}
