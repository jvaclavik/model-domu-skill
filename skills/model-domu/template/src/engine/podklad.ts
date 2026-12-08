// Výkres (PDF) jako podklad pod modelem: stránka se vykreslí do textury a položí do roviny podlaží.
// Poloha se určí ze dvou bodů, které známe na papíře (mm od levého horního rohu stránky) i v modelu (m).
import * as THREE from 'three'
import * as pdfjs from 'pdfjs-dist'
import pracovnik from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { Podklad } from './typy'

pdfjs.GlobalWorkerOptions.workerSrc = pracovnik
const MM = 72 / 25.4 // bodů PDF na milimetr
const cache = new Map<string, Promise<{ tex: THREE.Texture; w: number; h: number }>>()

async function vykresli(soubor: string, strana: number) {
  const doc = await pdfjs.getDocument(`/vykresy/${soubor}`).promise
  const page = await doc.getPage(strana)
  const vp1 = page.getViewport({ scale: 1 })
  // nejvýš 4096 px na delší stranu (bezpečný limit textur i na slabší grafice; při 1:50 ≈ 1 cm na pixel)
  const meritko = Math.min(150 / 72, 4096 / Math.max(vp1.width, vp1.height))
  const vp = page.getViewport({ scale: meritko })
  const c = document.createElement('canvas')
  c.width = Math.round(vp.width)
  c.height = Math.round(vp.height)
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, c.width, c.height)
  await page.render({ canvasContext: g, viewport: vp }).promise
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return { tex, w: vp1.width / MM, h: vp1.height / MM }
}

export async function postavPodklad(p: Podklad, y: number, pruhlednost: number) {
  const klic = `${p.soubor}#${p.strana ?? 1}`
  if (!cache.has(klic)) cache.set(klic, vykresli(p.soubor, p.strana ?? 1))
  const { tex, w, h } = await cache.get(klic)!
  // podobnost papír → model: m = a·p + b (komplexní čísla [x, z])
  const [A, B] = p.body
  const dp = [B.papir[0] - A.papir[0], B.papir[1] - A.papir[1]]
  const dm = [B.model[0] - A.model[0], B.model[1] - A.model[1]]
  const n = dp[0] ** 2 + dp[1] ** 2
  const ar = (dm[0] * dp[0] + dm[1] * dp[1]) / n
  const ai = (dm[1] * dp[0] - dm[0] * dp[1]) / n
  const br = A.model[0] - (ar * A.papir[0] - ai * A.papir[1])
  const bi = A.model[1] - (ai * A.papir[0] + ar * A.papir[1])
  const geo = new THREE.PlaneGeometry(w, h)
  // rovina XY → leží na zemi: (x, y) papíru s y dolů; vrchol (u, v) roviny = papír (u + w/2, h/2 − v)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i) + w / 2, py = h / 2 - pos.getY(i)
    pos.setXYZ(i, ar * px - ai * py + br, y, ai * px + ar * py + bi)
  }
  geo.computeVertexNormals()
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: pruhlednost, depthWrite: false, side: THREE.DoubleSide }))
  m.renderOrder = 5
  m.userData.info = `Podklad: ${p.soubor}`
  return m
}
