// Kamera nad krajinou: zoom a posun podle skutečné vzdálenosti země, mlha na obzoru, ochrana proti zapadnutí pod terén.
import * as THREE from 'three'
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Vyska } from './teren'

/** Nejdál, kam se dá odletět od domu (m). */
const MAX_ODSTUP = 8000

/** Průsečík paprsku s terénem (krokováním, až na okraj krajiny). */
export function bodTerenu(r: THREE.Ray, teren: Vyska, stred: THREE.Vector3, okraj: number): THREE.Vector3 | null {
  const p = new THREE.Vector3()
  const nad = (t: number) => {
    r.at(t, p)
    return p.y - teren(p.x, p.z)
  }
  let t0 = 0
  if (nad(0) <= 0) return null
  for (let i = 0; i < 2000 && t0 < okraj * 1.5; i++) {
    const t1 = t0 + Math.max(0.25, nad(t0) * 0.6, t0 * 0.004)
    if (nad(t1) <= 0) {
      let a = t0, b = t1
      for (let k = 0; k < 24; k++) {
        const m = (a + b) / 2
        if (nad(m) > 0) a = m
        else b = m
      }
      r.at(b, p)
      if (Math.max(Math.abs(p.x - stred.x), Math.abs(p.z - stred.z)) > okraj) return null
      p.y = teren(p.x, p.z)
      return p
    }
    t0 = t1
  }
  return null
}

export interface Scena {
  kamera: THREE.PerspectiveCamera
  ovladani: () => OrbitControls
  platno: HTMLElement
  /** Ovládá se právě volná kamera v perspektivě? */
  aktivni: () => boolean
  teren: Vyska
  dum: () => THREE.Box3
  /** Kam sahá krajina od domu (m). */
  okraj: () => number
}

/**
 * OrbitControls odvozují krok zoomu i posunu od vzdálenosti k cíli. Při přibližování ke kurzoru ale cíl zůstane viset ve vzduchu
 * těsně před kamerou a kroky se zmenší skoro na nulu. Proto se cíl předem posune po ose pohledu (obraz neposkočí) do skutečné
 * vzdálenosti toho, na co se míří.
 */
export class KameraVKrajine {
  private ray = new THREE.Raycaster()
  constructor(private s: Scena) {
    s.platno.addEventListener('wheel', this.priblizeni, { capture: true, passive: true })
    s.platno.addEventListener('pointerdown', this.uchop, { capture: true })
  }
  private stred() {
    return this.s.dum().getCenter(new THREE.Vector3())
  }
  private priblizeni = (e: WheelEvent) => {
    if (!this.s.aktivni()) return
    const o = this.s.ovladani()
    o.screenSpacePanning = true
    o.zoomSpeed = 1.2
    if (this.zVysky()) o.zoomSpeed += 1.8 * THREE.MathUtils.smoothstep(this.srovnejCil(e.clientX, e.clientY, false), 40, 400) // z dálky rychleji
  }
  private uchop = (e: PointerEvent) => {
    if (!this.s.aktivni()) return
    const posun = e.pointerType === 'touch' ? !e.isPrimary : e.button === 2 || (e.button === 0 && (e.ctrlKey || e.metaKey || e.shiftKey)), vysoko = this.zVysky()
    this.s.ovladani().screenSpacePanning = !(posun && vysoko) // z výšky posouvat vodorovně nad krajinou jako mapu
    if (!(posun ? vysoko : this.cilVisi())) return
    const r = this.s.platno.getBoundingClientRect()
    if (posun && e.pointerType !== 'touch') this.srovnejCil(e.clientX, e.clientY, true)
    else this.srovnejCil(r.left + r.width / 2, r.top + r.height / 2, true)
  }
  private cilVisi() {
    const t = this.s.ovladani().target
    return Math.abs(t.y - this.s.teren(t.x, t.z)) > 15
  }
  private zVysky() {
    return this.s.kamera.position.distanceTo(this.stred()) > 40 || this.cilVisi()
  }
  /** Posune cíl do vzdálenosti domu / terénu pod daným místem obrazovky; vrací tu vzdálenost. */
  private srovnejCil(clientX: number, clientY: number, hloubka: boolean) {
    const { kamera, platno, teren } = this.s, r = platno.getBoundingClientRect(), k = kamera.position
    kamera.updateMatrixWorld()
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), kamera)
    const osa = kamera.getWorldDirection(new THREE.Vector3())
    const bod = this.ray.ray.intersectBox(this.s.dum(), new THREE.Vector3()) ?? bodTerenu(this.ray.ray, teren, this.stred(), this.s.okraj())
    const strop = Math.max(60, (k.y - teren(k.x, k.z)) * 5) // obloha nebo obzor: podle výšky nad zemí, ať kamera neuletí
    let d = bod ? bod.distanceTo(k) : strop
    if (hloubka) d *= osa.dot(this.ray.ray.direction)
    d = THREE.MathUtils.clamp(d, 2, Math.min(strop, this.s.ovladani().maxDistance))
    this.s.ovladani().target.copy(k).addScaledVector(osa, d)
    return d
  }
  /** Po každém pohybu kamery: ne pod kopce, ne do vesmíru, přední rovina podle dálky (jinak vzdálené plochy blikají). */
  snimek(krajina: boolean, chuze: boolean) {
    const k = this.s.kamera, p = k.position, stred = this.stred(), odstup = chuze ? 0 : p.distanceTo(stred)
    if (krajina && !chuze) {
      if (odstup > 60) p.y = Math.max(p.y, this.s.teren(p.x, p.z) + 3)
      if (odstup > MAX_ODSTUP) {
        const zpet = stred.sub(p).multiplyScalar(1 - MAX_ODSTUP / odstup)
        p.add(zpet)
        this.s.ovladani().target.add(zpet)
      }
    }
    const near = chuze ? (Math.hypot(p.x - stred.x, p.z - stred.z) > 40 ? 0.15 : 0.05) : Math.min(20, Math.max(0.05, Math.min((odstup - 40) * 0.01, (p.y - this.s.teren(p.x, p.z)) * 0.2))), far = krajina ? 24000 : 2000
    if (Math.abs(near - k.near) > k.near * 0.1 || far !== k.far) {
      k.near = near
      k.far = far
      k.updateProjectionMatrix()
    }
    return odstup
  }
}
