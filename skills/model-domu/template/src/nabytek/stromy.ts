// Stromy a keře (skupina „Stromy“). Listnaté druhy umí růst a měnit se podle ročního období (viz druhy.ts),
// jehličnany a živý plot jsou stálezelené. Rozměry w/d jsou přibližná šířka koruny; y = 0 je terén.
import * as THREE from 'three'
import { nahoda } from './pomocne'
import { DRUHY_STROMU, materialListi, postavStrom, prirozenaKoruna, rozmery, type TvarListu } from './druhy'
import type { TypNabytku } from './katalog'

const KURA = new THREE.MeshStandardMaterial({ color: '#5d4636', roughness: 0.95 })
const PLOCHA = new THREE.PlaneGeometry(1, 1)
const listi = new Map<TvarListu, ReturnType<typeof materialListi>>()

/** Olistění: mnoho natočených „větviček“ v zadaných bodech [x, y, z, velikost]; barvy se střídají. */
export function olisteni(g: THREE.Object3D, body: [number, number, number, number][], tvar: TvarListu, barvy: string[], seed: number, sklon?: (x: number, y: number, z: number) => THREE.Quaternion) {
  if (!listi.has(tvar)) listi.set(tvar, materialListi(tvar))
  const M = listi.get(tvar)!, r = nahoda(seed + 5)
  const im = new THREE.InstancedMesh(PLOCHA, M.list, body.length)
  im.customDepthMaterial = M.hloubka
  im.castShadow = im.receiveShadow = true
  im.userData.pruchozi = true
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), e = new THREE.Euler(), c = new THREE.Color()
  body.forEach(([x, y, z, v], i) => {
    if (sklon) q.copy(sklon(x, y, z))
    else q.setFromEuler(e.set(-0.5 + r() * 1.4, r() * Math.PI * 2, (r() - 0.5) * 1.2, 'YXZ'))
    im.setMatrixAt(i, m.compose(p.set(x, y, z), q, s.setScalar(v)))
    im.setColorAt(i, c.set(barvy[Math.floor(r() * barvy.length) % barvy.length]).multiplyScalar(0.85 + r() * 0.3))
  })
  im.computeBoundingSphere()
  g.add(im)
  return im
}

/** Textura jehličí: větvička s hustými jehlicemi do obou stran. */
let jehlici: { list: THREE.MeshLambertMaterial; hloubka: THREE.MeshDepthMaterial } | null = null
function matJehlici() {
  if (jehlici) return jehlici
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')!, r = nahoda(77)
  const vetev = (ax: number, ay: number, uh: number, L: number, j: number) => {
    x.save()
    x.translate(ax, ay)
    x.rotate(uh)
    x.strokeStyle = '#8b7a62'
    x.lineWidth = 2.5
    x.beginPath()
    x.moveTo(0, 0)
    x.lineTo(0, -L)
    x.stroke()
    for (let i = 0; i < L; i += 1.6) {
      const t = i / L, l = j * (1 - t * 0.55)
      for (const k of [-1, 1]) {
        const v = 190 + r() * 65
        x.strokeStyle = `rgb(${v * 0.9},${v},${v * 0.9})`
        x.lineWidth = 2
        x.beginPath()
        x.moveTo(0, -i)
        x.lineTo(k * l, -i - l * 0.55)
        x.stroke()
      }
    }
    x.restore()
  }
  vetev(64, 126, 0, 118, 15)
  for (const k of [-1, 1]) for (const [y, L] of [[104, 56], [78, 46], [52, 32]]) vetev(64, y, k * 0.85, L, 11)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return (jehlici = {
    list: new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.4, side: THREE.DoubleSide }),
    hloubka: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: 0.4 }),
  })
}

/** Jehličnan: přesleny větví s jehličím od země ke špičce. */
function jehlicnan(g: THREE.Group, seed: number, H: number, R: number, dole: number, strme: number) {
  const r = nahoda(seed + 3), M = matJehlici()
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.02, H * 0.021 + 0.03, H * 0.97, 9), KURA)
  k.position.y = H * 0.485
  k.castShadow = k.receiveShadow = true
  g.add(k)
  const kusy: { m: THREE.Matrix4; c: THREE.Color }[] = []
  const e = new THREE.Euler(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion()
  for (let y = dole; y < H - 0.1; ) {
    const t = (y - dole) / (H - dole), polomer = R * Math.pow(1 - t, 0.85) + 0.1
    const n = Math.max(5, Math.round(5 + polomer * 7)), f = r() * 6.28
    for (let i = 0; i < n; i++) {
      const a = f + (i / n) * Math.PI * 2 + (r() - 0.5) * 0.3, L = polomer * (0.82 + r() * 0.3), sklon = strme + t * 0.5 + (r() - 0.5) * 0.12
      // rovina větve leží po délce od kmene ven; každá větev = dvě plochy křížem, ať má objem
      for (const nat of [0.35, -0.55]) {
        const m = new THREE.Matrix4()
        const smer = new THREE.Vector3(Math.cos(a) * Math.cos(sklon), Math.sin(sklon), Math.sin(a) * Math.cos(sklon))
        q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), smer)
        q2.setFromAxisAngle(smer, nat + a)
        q.premultiply(q2)
        const s = new THREE.Vector3(Math.min(L * 0.75, 0.95), L, 1)
        m.compose(smer.clone().multiplyScalar(L / 2).setY(y + (smer.y * L) / 2 - t * 0.02), q, s)
        kusy.push({ m, c: new THREE.Color(['#3f6b42', '#4a7a4a', '#365f3c'][i % 3]).multiplyScalar(0.8 + r() * 0.35 + t * 0.15) })
      }
    }
    y += 0.16 + polomer * 0.13
  }
  // špička
  kusy.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(0, H - 0.18, 0), q.setFromEuler(e.set(0, 0, 0)), new THREE.Vector3(0.28, 0.5, 1)), c: new THREE.Color('#5a8a55') })
  kusy.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(0, H - 0.18, 0), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2), new THREE.Vector3(0.28, 0.5, 1)), c: new THREE.Color('#5a8a55') })
  const im = new THREE.InstancedMesh(PLOCHA, M.list, kusy.length)
  im.customDepthMaterial = M.hloubka
  im.castShadow = im.receiveShadow = true
  im.userData.pruchozi = true
  kusy.forEach((x, i) => (im.setMatrixAt(i, x.m), im.setColorAt(i, x.c)))
  im.computeBoundingSphere()
  g.add(im)
}

const HABR = ['#5a8a3c', '#4c7a34', '#6b9a48', '#567f38']
const JADRO = new THREE.MeshStandardMaterial({ color: '#2f4a24', roughness: 1 })
/** Stříhaný živý plot jako hustá stěna listí: délka L (podél x), hloubka D, výška H. */
export function zivaStena(g: THREE.Object3D, L: number, D: number, H: number, seed: number, konce = true) {
  const r = nahoda(seed + 9), body: [number, number, number, number][] = []
  const jadro = new THREE.Mesh(new THREE.BoxGeometry(L - (konce ? 0.16 : 0), H - 0.1, D - 0.16), JADRO)
  jadro.position.y = (H - 0.1) / 2
  jadro.castShadow = jadro.receiveShadow = true
  g.add(jadro)
  const nahodne = (a: number, b: number) => a + r() * (b - a)
  const pocet = (plocha: number) => Math.round(plocha * 62)
  for (const s of [-1, 1]) for (let i = pocet(L * H); i--; ) body.push([nahodne(-L / 2, L / 2), nahodne(0.04, H), s * (D / 2 - 0.06 + r() * 0.05), nahodne(0.16, 0.25)])
  for (let i = pocet(L * D); i--; ) body.push([nahodne(-L / 2, L / 2), H - 0.06 + r() * 0.06, nahodne(-D / 2, D / 2), nahodne(0.16, 0.25)])
  if (konce) for (const s of [-1, 1]) for (let i = pocet(D * H); i--; ) body.push([s * (L / 2 - 0.05), nahodne(0.04, H), nahodne(-D / 2, D / 2), nahodne(0.16, 0.25)])
  olisteni(g, body, 'vejcity', HABR, seed)
}

/** Listnatý strom nebo keř z druhy.ts: `vek` = výchozí stáří letos na jaře. */
const druh = (klic: string, vek: number, nazev = DRUHY_STROMU[klic].nazev): TypNabytku => {
  const D = DRUHY_STROMU[klic], w = Math.round(Math.max(0.6, prirozenaKoruna(D, rozmery(D, vek).H)) * 10) / 10
  return { nazev, skupina: 'Stromy', w, d: w, venku: true, strom: { druh: klic, vek }, postav: (g, p) => g.add(postavStrom(klic, p.seed ?? 1)) }
}
const stalezeleny = (nazev: string, w: number, postav: (g: THREE.Group, seed: number) => void): TypNabytku => ({
  nazev, skupina: 'Stromy', w, d: w, venku: true, postav: (g, p) => postav(g, p.seed ?? 1),
})

export const STROMY: Record<string, TypNabytku> = {
  listnatyStrom: druh('lipa', 16, 'Listnatý strom (lípa)'),
  dub: druh('dub', 18),
  briza: druh('briza', 10),
  javorJaponsky: druh('javorJaponsky', 14),
  orech: druh('orech', 14),
  ginkgo: druh('ginkgo', 16),
  ovocnyStrom: druh('jablon', 11, 'Ovocný strom (jabloň)'),
  svestka: druh('svestka', 10),
  tresen: druh('tresen', 11),
  hruska: druh('hruska', 11),
  broskev: druh('broskev', 7),
  jehlicnan: stalezeleny('Jehličnan (smrk) – výška ~6,5 m', 3.0, (g, s) => jehlicnan(g, s, 6.5, 1.55, 0.35, -0.12)),
  tuje: stalezeleny('Tuje – sloupovitý jehličnan, výška 3,4 m', 1, (g, s) => jehlicnan(g, s, 3.4, 0.42, 0.06, 0.85)),
  ker: druh('habr', 7, 'Keř (habr, ~2 m)'),
  kerKvetouci: druh('tavolnik', 6, 'Keř kvetoucí (tavolník, ~1 m)'),
  serik: druh('serik', 8),
  rybiz: druh('rybiz', 5),
  rakytnik: druh('rakytnik', 7),
  zivyPlot1: { nazev: 'Živý plot – blok 1 m (v. 1,6 m)', skupina: 'Stromy', w: 1, d: 0.6, venku: true, postav: (g, p) => zivaStena(g, 1, 0.6, 1.6, p.seed ?? 1, false) },
}
