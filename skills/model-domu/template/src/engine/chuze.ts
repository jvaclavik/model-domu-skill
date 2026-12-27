// Procházka: chodec s kolizemi, schody, skokem a během; rozhlížení zachycenou myší nebo tažením.
import * as THREE from 'three'
import type { Vyska } from './teren'

const OCI = 1.62, OCI_SKRCEN = 0.95
const MAX_SCHOD = 0.4
const VYSKY_PAPRSKU = [0.45, 1.0, 1.55]
/** U kotníků je chodec užší – jinak by na strmých schodech narážel do hrany stupně o dva výš. */
const polomer = (vy: number) => (vy < 0.5 ? 0.12 : 0.25)
export const RYCHLOST = { krceni: 0.9, chuze: 1.9, beh: 4, sprint: 12 }

export interface MistoChuze { x: number; y: number; z: number; /** směr pohledu v radiánech, 0 = nahoru po výkrese */ yaw: number }
export interface ProstrediChuze {
  kamera: THREE.PerspectiveCamera
  /** Kořeny, do kterých se naráží (dům, nábytek, okolí). */
  prekazky: () => THREE.Object3D[]
  teren: Vyska
  vDome: (x: number, z: number) => boolean
}

const DOLU = new THREE.Vector3(0, -1, 0), NAHORU = new THREE.Vector3(0, 1, 0)

export class Chodec {
  readonly pos: THREE.Vector3
  yaw: number
  pitch = -0.05
  readonly klavesy = new Set<string>()
  joystick = { x: 0, y: 0 }
  private oko: number
  private vy = 0
  private naZemi = false
  private skrcen = false
  private ray = new THREE.Raycaster()
  private kolize: { mesh: THREE.Mesh; box: THREE.Box3 }[] = []
  private kandidati: THREE.Mesh[] = []
  private neplatne = true

  constructor(private p: ProstrediChuze, m: MistoChuze) {
    this.pos = new THREE.Vector3(m.x, m.y, m.z)
    this.yaw = m.yaw
    this.pos.y = this.zemPod(new THREE.Vector3(m.x, m.y + MAX_SCHOD, m.z)) ?? m.y
    this.oko = this.pos.y + OCI
  }
  /** Po přestavbě domu, přesunu nábytku nebo pohybu dveří. */
  zneplatni() {
    this.neplatne = true
  }
  rozhled(dx: number, dy: number, citlivost: number) {
    this.yaw -= dx * citlivost
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * citlivost))
  }
  skok() {
    if (this.naZemi && !this.skrcen) (this.vy = 3.6), (this.naZemi = false)
  }

  private obnov() {
    this.neplatne = false
    this.kolize = pevneMeshe(this.p.prekazky()).map((mesh) => {
      mesh.updateWorldMatrix(true, false)
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
      return { mesh, box: mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld) }
    })
  }
  private vyberKandidaty(dolu = 1.5) {
    if (this.neplatne) this.obnov()
    const { x, y, z } = this.pos, b = new THREE.Box3(new THREE.Vector3(x - 1.5, y - dolu, z - 1.5), new THREE.Vector3(x + 1.5, y + 2.2, z + 1.5))
    this.kandidati = this.kolize.filter((k) => k.box.intersectsBox(b)).map((k) => k.mesh)
  }
  private zasah(od: THREE.Vector3, smer: THREE.Vector3, delka: number) {
    this.ray.set(od, smer)
    this.ray.far = delka
    return this.ray.intersectObjects(this.kandidati, false)[0] ?? null
  }
  /** Nejvyšší plocha pod bodem; mimo dům aspoň terén. */
  private zemPod(b: THREE.Vector3): number | null {
    this.vyberKandidaty(30)
    const h = this.zasah(b, DOLU, 30)?.point.y ?? null, t = this.p.vDome(b.x, b.z) ? null : this.p.teren(b.x, b.z)
    if (t === null || t > b.y) return h
    return h === null ? t : Math.max(h, t)
  }
  /** Vodorovný posun s klouzáním podél překážek. */
  private posun(d: THREE.Vector3) {
    let krok = d.clone()
    for (let pokus = 0; pokus < 3 && krok.lengthSq() > 1e-10; pokus++) {
      const len = krok.length(), smer = krok.clone().divideScalar(len)
      let nej: THREE.Intersection | null = null, volno = Infinity
      for (const vy of this.skrcen ? VYSKY_PAPRSKU.slice(0, 1) : VYSKY_PAPRSKU) {
        const h = this.zasah(new THREE.Vector3(this.pos.x, this.pos.y + vy, this.pos.z), smer, len + polomer(vy))
        if (h && h.distance - polomer(vy) < volno) (nej = h), (volno = h.distance - polomer(vy))
      }
      if (!nej) {
        this.pos.add(krok)
        return
      }
      const k = Math.max(0, volno - 0.01)
      this.pos.addScaledVector(smer, k)
      const n = nej.face ? nej.face.normal.clone().transformDirection(nej.object.matrixWorld).setY(0) : smer.clone().negate()
      if (n.lengthSq() < 1e-6) n.copy(smer).negate()
      n.normalize()
      if (n.dot(smer) > 0) n.negate()
      const zbyva = krok.clone().setLength(Math.max(0, len - k))
      krok = zbyva.addScaledVector(n, -zbyva.dot(n))
    }
  }
  krok(dt: number) {
    const k = this.klavesy, omez = (v: number) => Math.max(-1, Math.min(1, v)), c = this.pos
    this.vyberKandidaty()
    const vpred = omez((k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) + this.joystick.y)
    const bok = omez((k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) + this.joystick.x)
    const sila = Math.min(1, Math.hypot(vpred, bok))
    // C (držet) = přikrčit se; postaví se, až je nad hlavou místo
    if (k.has('KeyC')) this.skrcen = true
    else if (this.skrcen) this.skrcen = !!this.zasah(c.clone().setY(c.y + 0.5), NAHORU, OCI + 0.12 - 0.5)
    if (sila > 0.01) {
      const v = this.skrcen ? RYCHLOST.krceni : k.has('AltLeft') || k.has('AltRight') ? RYCHLOST.sprint : k.has('ShiftLeft') || k.has('ShiftRight') ? RYCHLOST.beh : RYCHLOST.chuze
      const d = new THREE.Vector3(-Math.sin(this.yaw) * vpred + Math.cos(this.yaw) * bok, 0, -Math.cos(this.yaw) * vpred - Math.sin(this.yaw) * bok).normalize().multiplyScalar(v * sila * dt)
      const n = Math.max(1, Math.ceil(d.length() / 0.08))
      d.divideScalar(n)
      for (let i = 0; i < n; i++) this.posun(d)
    }
    const zem = this.zemPod(c.clone().setY(c.y + MAX_SCHOD))
    const stoj = (y: number) => {
      c.y = y
      this.vy = 0
      this.naZemi = true
    }
    if (this.vy <= 0 && zem !== null && (zem >= c.y - 1e-3 || (this.naZemi && c.y - zem < 0.4))) stoj(zem) // schod nahoru i dolů
    else if (zem !== null || this.vy > 0) {
      this.vy -= 9.81 * dt
      if (this.vy > 0 && this.zasah(c.clone().setY(c.y + 1), NAHORU, OCI - 0.88 + this.vy * dt)) this.vy = 0 // strop nad hlavou
      c.y += this.vy * dt
      this.naZemi = false
      if (zem !== null && c.y <= zem) stoj(zem)
    }
    // v prudkém svahu nepropadnout pod terén
    if (!this.p.vDome(c.x, c.z)) {
      const t = this.p.teren(c.x, c.z)
      if (c.y < t - 0.05) stoj(t)
    }
    this.oko += (c.y + (this.skrcen ? OCI_SKRCEN : OCI) - this.oko) * Math.min(1, dt * 12) // schody bez cukání
    this.p.kamera.position.set(c.x, this.oko, c.z)
    this.p.kamera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
  }
}

/** Viditelné plochy, na kterých jde stát a do kterých se naráží (bez terénu a stromů okolí). */
export function pevneMeshe(koreny: THREE.Object3D[]): THREE.Mesh[] {
  const out: THREE.Mesh[] = []
  const projdi = (o: THREE.Object3D) => {
    if (!o.visible) return
    const m = o as THREE.Mesh
    if (m.isMesh && !(o instanceof THREE.InstancedMesh) && !o.userData.pruchozi && !o.userData.teren) out.push(m)
    for (const d of o.children) projdi(d)
  }
  koreny.forEach(projdi)
  return out
}
