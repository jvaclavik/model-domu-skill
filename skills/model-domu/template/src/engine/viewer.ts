// Prohlížeč modelu: scéna, kamery, slunce, popisky, podklad výkresu, měření, procházka a úpravy nábytku.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js'
import type { Dum, Polozka } from './typy'
import { postavModel, VYSKA_REZU, type Model, type Volby } from './stavba'
import { osvetleni, polohaSlunce, smerKeSlunci, smerSever, type PolohaSlunce } from './slunce'
import { pozujKridlo } from './steny'
import { postavPodklad } from './podklad'
import { KATALOG, postavPolozku } from '../nabytek/katalog'
import { naBody, plocha, teziste } from './geometrie'

export type Pohled = 'perspektiva' | 'shora' | 'horni' | 'dolni' | 'leva' | 'prava'

export interface Udalosti {
  info?: (text: string) => void
  souradnice?: (text: string) => void
  vyber?: (p: Polozka | null) => void
  nabytekZmenen?: (list: Polozka[]) => void
  mereni?: (text: string) => void
  chuze?: (zap: boolean) => void
}

const POCATECNI_POLOHA = { lat: 49.8, lon: 15.5 } // střed ČR, když dům polohu nemá

export class Prohlizec {
  readonly renderer: THREE.WebGLRenderer
  readonly scena = new THREE.Scene()
  private persp: THREE.PerspectiveCamera
  private ortho: THREE.OrthographicCamera
  private kamera: THREE.Camera
  private ovladani: OrbitControls
  private popiskyR = new CSS2DRenderer()
  private slunce = new THREE.DirectionalLight('#fff', 2.5)
  private obloha = new THREE.HemisphereLight('#eef6ff', '#7a8a62', 1)
  private okolni = new THREE.AmbientLight('#fff8ee', 0.3)
  private koren = new THREE.Group()
  private nabytekG = new THREE.Group()
  private podkladG = new THREE.Group()
  private mrizka: THREE.Group | null = null
  private mereniG = new THREE.Group()
  private model: Model | null = null
  private dum: Dum | null = null
  private volby: Volby = { rezim: 'cely', rez: false, teren: true }
  private pohled: Pohled = 'perspektiva'
  private datum = new Date(new Date().getFullYear(), 5, 21, 15, 0)
  private popiskyZap = true
  private mrizkaZap = false
  private podkladZap = false
  private podkladPruhlednost = 0.6
  private ray = new THREE.Raycaster()
  private hodiny = new THREE.Clock()
  private dvere = new Map<string, { o: THREE.Object3D; cil: number }>()
  // nábytek
  private polozky: Polozka[] = []
  private upravy = false
  private vybrana: string | null = null
  private obrysVyberu: THREE.BoxHelper | null = null
  private tah: { id: string; dx: number; dz: number; y: number } | null = null
  // měření
  private meri = false
  private body: THREE.Vector3[] = []
  // procházka
  private chuze: { pos: THREE.Vector3; yaw: number; pitch: number; klavesy: Set<string> } | null = null
  private kompasEl: HTMLElement | null = null

  constructor(private el: HTMLElement, private on: Udalosti = {}) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    el.appendChild(this.renderer.domElement)
    this.popiskyR.domElement.className = 'popisky'
    el.appendChild(this.popiskyR.domElement)

    this.persp = new THREE.PerspectiveCamera(50, 1, 0.05, 2000)
    this.ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, -500, 500)
    this.kamera = this.persp
    this.ovladani = new OrbitControls(this.persp, this.renderer.domElement)
    this.ovladani.enableDamping = true
    this.ovladani.maxPolarAngle = Math.PI * 0.495

    this.slunce.castShadow = true
    this.slunce.shadow.mapSize.set(4096, 4096)
    this.slunce.shadow.bias = -0.0004
    this.slunce.shadow.normalBias = 0.02
    this.scena.add(this.slunce, this.slunce.target, this.obloha, this.okolni, this.koren, this.nabytekG, this.podkladG, this.mereniG)

    new ResizeObserver(() => this.velikost()).observe(el)
    this.velikost()
    this.udalostiMysi()
    this.renderer.setAnimationLoop(() => this.snimek())
  }

  // ─────────────── data a volby ───────────────
  nastavDum(d: Dum) {
    const prvni = !this.dum
    this.dum = d
    this.postav()
    if (prvni) this.nastavPohled('perspektiva')
  }

  nastavVolby(v: Partial<Volby>) {
    const stare = this.volby
    this.volby = { ...this.volby, ...v }
    if (stare.rezim !== this.volby.rezim || stare.rez !== this.volby.rez || stare.teren !== this.volby.teren) this.postav()
  }
  get aktualniVolby() {
    return this.volby
  }

  private postav() {
    if (!this.dum) return
    // uvolnit staré geometrie (materiály jsou sdílené)
    this.koren.traverse((o) => {
      if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose()
      if (o instanceof CSS2DObject) o.element.remove()
    })
    this.koren.clear()
    this.dvere.clear()
    this.model = postavModel(this.dum, this.volby)
    for (const g of this.model.skupiny.values()) this.koren.add(g)
    for (const p of this.model.popisky) {
      const el = document.createElement('div')
      el.className = 'popisek'
      el.innerHTML = `<b>${p.text}</b>${p.podtext ? `<span>${p.podtext}</span>` : ''}`
      const o = new CSS2DObject(el)
      o.position.copy(p.pozice)
      o.userData.popisek = true
      this.model.skupiny.get(p.skupina)?.add(o)
    }
    this.koren.traverse((o) => {
      if (o.userData.dvereId && (o.userData.smer !== undefined || o.userData.posuv !== undefined)) this.dvere.set(o.userData.dvereId, { o, cil: o.userData.k ?? 0 })
    })
    this.aktualizujPopisky()
    this.postavNabytek()
    this.obnovMrizku()
    void this.obnovPodklad()
    this.nastavSlunce()
  }

  /** Zobrazení podle URL / z konzole: viewer.nastav({ pohled: 'shora', rezim: '1NP', rez: true }) */
  nastav(o: { pohled?: Pohled; rezim?: string; rez?: boolean; popisky?: boolean; mrizka?: boolean; podklad?: boolean; cas?: string; teren?: boolean }) {
    const v: Partial<Volby> = {}
    if (o.rezim !== undefined) v.rezim = o.rezim
    if (o.rez !== undefined) v.rez = o.rez
    if (o.teren !== undefined) v.teren = o.teren
    this.nastavVolby(v)
    if (o.popisky !== undefined) this.nastavPopisky(o.popisky)
    if (o.mrizka !== undefined) this.nastavMrizku(o.mrizka)
    if (o.podklad !== undefined) this.nastavPodklad(o.podklad)
    if (o.cas) this.nastavCas(new Date(o.cas))
    if (o.pohled) this.nastavPohled(o.pohled)
  }

  // ─────────────── kamera ───────────────
  private velikost() {
    const w = this.el.clientWidth, h = this.el.clientHeight
    this.renderer.setSize(w, h)
    this.popiskyR.setSize(w, h)
    this.persp.aspect = w / h
    this.persp.updateProjectionMatrix()
    this.prizpusobOrtho()
  }
  private rozsahOrtho = 12
  private prizpusobOrtho() {
    const a = this.el.clientWidth / Math.max(1, this.el.clientHeight)
    const r = this.rozsahOrtho
    Object.assign(this.ortho, { left: -r * a, right: r * a, top: r, bottom: -r })
    this.ortho.updateProjectionMatrix()
  }

  nastavPohled(p: Pohled) {
    if (this.chuze) this.nastavChuzi(false)
    this.pohled = p
    const b = this.model?.obalka ?? new THREE.Box3(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 6, 5))
    const c = b.getCenter(new THREE.Vector3())
    const s = b.getSize(new THREE.Vector3())
    const r = Math.max(s.x, s.z, 6)
    const zobrazene = this.dum?.podlazi.find((x) => x.id === this.volby.rezim)
    const yPod = zobrazene ? zobrazene.uroven : 0
    this.ovladani.dispose()
    if (p === 'perspektiva') {
      this.kamera = this.persp
      this.persp.position.set(c.x - r * 1.1, yPod + r * 1.0, c.z + r * 1.6)
      this.ovladani = new OrbitControls(this.persp, this.renderer.domElement)
      this.ovladani.target.set(c.x, yPod + 1, c.z)
      this.ovladani.maxPolarAngle = Math.PI * 0.495
    } else {
      this.kamera = this.ortho
      this.rozsahOrtho = r * 0.65
      this.prizpusobOrtho()
      const d = 100
      const smer: Record<Exclude<Pohled, 'perspektiva'>, [number, number, number]> = { shora: [0, 1, 0], horni: [0, 0, -1], dolni: [0, 0, 1], leva: [-1, 0, 0], prava: [1, 0, 0] }
      const [dx, dy, dz] = smer[p]
      const cy = p === 'shora' ? yPod : c.y
      this.ortho.up.set(0, p === 'shora' ? 0 : 1, p === 'shora' ? -1 : 0)
      // ořez: v půdorysu patra nic nad ním (koruny stromů), u fasád nic mezi kamerou a domem (plot, auto)
      if (p === 'shora') this.ortho.near = zobrazene ? d - (zobrazene.uroven + 2.6 - cy) : -500
      else this.ortho.near = d - ((dx ? s.x : s.z) / 2 + 1.5)
      this.ortho.far = d + 500
      this.ortho.updateProjectionMatrix()
      this.ortho.position.set(c.x + dx * d, cy + dy * d, c.z + dz * d)
      this.ortho.lookAt(c.x, cy, c.z)
      this.ovladani = new OrbitControls(this.ortho, this.renderer.domElement)
      this.ovladani.target.set(c.x, cy, c.z)
      this.ovladani.enableRotate = false
      this.ovladani.screenSpacePanning = true
    }
    this.ovladani.enableDamping = true
    this.ovladani.mouseButtons = { LEFT: p === 'perspektiva' ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
    this.ovladani.update()
    this.obnovMrizku()
    this.podkladG.visible = this.podkladZap
  }
  get aktualniPohled() {
    return this.pohled
  }

  /** Popis světové strany pro stranu výkresu (podle azimutu severu). */
  svetovaStrana(strana: 'horni' | 'dolni' | 'leva' | 'prava') {
    if (!this.dum?.poloha) return ''
    const az = this.dum.poloha.azimutSeveru ?? 0
    const uhel = { horni: 0, prava: 90, dolni: 180, leva: 270 }[strana]
    const nazvy = ['sever', 'severovýchod', 'východ', 'jihovýchod', 'jih', 'jihozápad', 'západ', 'severozápad']
    return nazvy[Math.round((((az + uhel) % 360) + 360) % 360 / 45) % 8]
  }

  // ─────────────── slunce ───────────────
  nastavCas(d: Date) {
    this.datum = d
    this.nastavSlunce()
  }
  get cas() {
    return this.datum
  }
  private nastavSlunce(): PolohaSlunce {
    const pol = this.dum?.poloha ?? POCATECNI_POLOHA
    const p = polohaSlunce(this.datum, pol.lat, pol.lon)
    const o = osvetleni(p.vyska)
    const b = this.model?.obalka ?? new THREE.Box3(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 6, 5))
    const c = b.getCenter(new THREE.Vector3())
    const r = Math.max(b.getSize(new THREE.Vector3()).length(), 15) * 0.9
    const s = smerKeSlunci(p, this.dum?.poloha?.azimutSeveru ?? 0)
    this.slunce.position.copy(c).addScaledVector(s, r * 2)
    this.slunce.target.position.copy(c)
    this.slunce.intensity = o.slunceIntenzita
    this.slunce.color.copy(o.slunceBarva)
    const sc = this.slunce.shadow.camera
    Object.assign(sc, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 4 })
    sc.updateProjectionMatrix()
    this.obloha.intensity = o.oblohaIntenzita
    this.obloha.color.copy(o.oblohaBarva)
    this.obloha.groundColor.copy(o.zemeBarva)
    this.scena.background = o.obloha
    return p
  }
  polohaSlunce() {
    const pol = this.dum?.poloha ?? POCATECNI_POLOHA
    return polohaSlunce(this.datum, pol.lat, pol.lon)
  }
  nastavStiny(zap: boolean) {
    this.renderer.shadowMap.enabled = zap
    this.slunce.castShadow = zap
    this.scena.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined
      if (m) m.needsUpdate = true
    })
  }

  // ─────────────── vrstvy ───────────────
  nastavPopisky(zap: boolean) {
    this.popiskyZap = zap
    this.aktualizujPopisky()
  }
  private aktualizujPopisky() {
    this.koren.traverse((o) => {
      if (o.userData.popisek) {
        // u zobrazení jednoho patra ukazovat jen jeho popisky
        const sk = o.parent?.name
        o.visible = this.popiskyZap && sk === this.volby.rezim
      }
    })
  }
  nastavMrizku(zap: boolean) {
    this.mrizkaZap = zap
    this.obnovMrizku()
  }
  private obnovMrizku() {
    if (this.mrizka) {
      this.scena.remove(this.mrizka)
      this.mrizka.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
      this.mrizka.traverse((o) => o instanceof CSS2DObject && o.element.remove())
    }
    this.mrizka = null
    if (!this.mrizkaZap || !this.model) return
    const b = this.model.obalka
    const x0 = Math.floor(b.min.x) - 3, x1 = Math.ceil(b.max.x) + 3, z0 = Math.floor(b.min.z) - 3, z1 = Math.ceil(b.max.z) + 3
    const y = (this.dum?.podlazi.find((p) => p.id === this.volby.rezim)?.uroven ?? 0) + 0.03
    const g = new THREE.Group()
    const tenke: number[] = [], silne: number[] = []
    for (let x = x0; x <= x1; x++) (x % 5 === 0 ? silne : tenke).push(x, y, z0, x, y, z1)
    for (let z = z0; z <= z1; z++) (z % 5 === 0 ? silne : tenke).push(x0, y, z, x1, y, z)
    const cara = (pole: number[], barva: string, op: number) => {
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pole, 3))
      return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: barva, transparent: true, opacity: op, depthTest: false }))
    }
    g.add(cara(tenke, '#2266cc', 0.25), cara(silne, '#c0392b', 0.6))
    const stitek = (text: string, x: number, z: number) => {
      const el = document.createElement('div')
      el.className = 'stitek-mrizky'
      el.textContent = text
      const o = new CSS2DObject(el)
      o.position.set(x, y, z)
      g.add(o)
    }
    for (let x = Math.ceil(x0 / 5) * 5; x <= x1; x += 5) stitek(`x ${x}`, x, z0)
    for (let z = Math.ceil(z0 / 5) * 5; z <= z1; z += 5) stitek(`z ${z}`, x0, z)
    g.renderOrder = 10
    this.mrizka = g
    this.scena.add(g)
  }
  nastavPodklad(zap: boolean, pruhlednost = this.podkladPruhlednost) {
    this.podkladZap = zap
    this.podkladPruhlednost = pruhlednost
    void this.obnovPodklad()
  }
  private async obnovPodklad() {
    this.podkladG.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
    this.podkladG.clear()
    if (!this.podkladZap || !this.dum?.podklady?.length) return
    const rezim = this.volby.rezim
    const p = this.dum.podlazi.find((x) => x.id === rezim) ?? [...this.dum.podlazi].sort((a, b) => a.uroven - b.uroven)[0]
    for (const pk of this.dum.podklady.filter((x) => x.podlazi === p.id)) {
      try {
        const m = await postavPodklad(pk, p.uroven + (this.volby.rez ? VYSKA_REZU + 0.02 : 0.02), this.podkladPruhlednost)
        if (this.volby.rezim === rezim && this.podkladZap) this.podkladG.add(m)
      } catch (e) {
        console.warn('Podklad', pk.soubor, e)
        this.on.info?.(`Podklad ${pk.soubor} se nepodařilo načíst: ${(e as Error).message}`)
      }
    }
  }

  // ─────────────── myš: info, dveře, měření, nábytek ───────────────
  private ndc(e: PointerEvent | MouseEvent) {
    const r = this.renderer.domElement.getBoundingClientRect()
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
  }
  private zasahy(e: PointerEvent | MouseEvent, objekty: THREE.Object3D[]) {
    this.ray.setFromCamera(this.ndc(e), this.kamera)
    return this.ray.intersectObjects(objekty, true).filter((h) => this.viditelny(h.object) && !(h.object instanceof THREE.Line))
  }
  private viditelny(o: THREE.Object3D | null): boolean {
    for (let x = o; x; x = x.parent) if (!x.visible) return false
    return true
  }
  private bodNaRovine(e: PointerEvent | MouseEvent, y: number) {
    this.ray.setFromCamera(this.ndc(e), this.kamera)
    const p = new THREE.Vector3()
    return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), p) ? p : null
  }

  private udalostiMysi() {
    const c = this.renderer.domElement
    let dolu: { x: number; y: number } | null = null
    c.addEventListener('pointerdown', (e) => {
      dolu = { x: e.clientX, y: e.clientY }
      if (this.chuze) return
      if (this.upravy && e.button === 0) {
        const id = this.polozkaPod(e)
        if (id) {
          this.vyber(id)
          const it = this.polozky.find((p) => p.id === id)!
          const y = this.yPodlazi(it.podlazi, it.x, it.z)
          const b = this.bodNaRovine(e, y)
          if (b) this.tah = { id, dx: it.x - b.x, dz: it.z - b.z, y }
          this.ovladani.enabled = false
          c.setPointerCapture(e.pointerId)
        }
      }
    })
    c.addEventListener('pointermove', (e) => {
      if (this.tah) {
        const b = this.bodNaRovine(e, this.tah.y)
        if (b) {
          const it = this.polozky.find((p) => p.id === this.tah!.id)
          if (it) {
            it.x = Math.round((b.x + this.tah.dx) * 100) / 100
            it.z = Math.round((b.z + this.tah.dz) * 100) / 100
            this.umistiPolozku(it)
          }
        }
        return
      }
      if (this.chuze && dolu && e.buttons) {
        this.chuze.yaw -= e.movementX * 0.004
        this.chuze.pitch = Math.max(-1.3, Math.min(1.3, this.chuze.pitch - e.movementY * 0.004))
        return
      }
      const y = this.dum?.podlazi.find((p) => p.id === this.volby.rezim)?.uroven ?? 0
      const b = this.bodNaRovine(e, this.pohled === 'shora' ? y : y)
      if (b && this.pohled === 'shora') this.on.souradnice?.(`x ${b.x.toFixed(2).replace('.', ',')} · z ${b.z.toFixed(2).replace('.', ',')} m`)
      else {
        const h = this.zasahy(e, [this.koren])[0]
        this.on.souradnice?.(h ? `x ${h.point.x.toFixed(2).replace('.', ',')} · y ${h.point.y.toFixed(2).replace('.', ',')} · z ${h.point.z.toFixed(2).replace('.', ',')} m` : '')
      }
    })
    c.addEventListener('pointerup', (e) => {
      const klik = dolu && Math.hypot(e.clientX - dolu.x, e.clientY - dolu.y) < 5
      dolu = null
      if (this.tah) {
        this.tah = null
        this.ovladani.enabled = true
        this.ulozNabytek()
        return
      }
      if (!klik || this.chuze) return
      if (this.meri) return this.klikMereni(e)
      if (this.upravy) {
        const id = this.polozkaPod(e)
        if (!id) this.vyber(null)
        return
      }
      const h = this.zasahy(e, [this.koren, this.nabytekG])[0]
      if (!h) return this.on.info?.('')
      let o: THREE.Object3D | null = h.object
      while (o && !o.userData.info && !o.userData.polozka) o = o.parent
      const dvereId = h.object.userData.dvereId as string | undefined
      if (dvereId) this.prepniDvere(dvereId)
      if (o?.userData.polozka) {
        const it = this.polozky.find((p) => p.id === o!.userData.polozka)
        this.on.info?.(`${KATALOG[it?.typ ?? '']?.nazev ?? it?.typ} – [${it?.x.toFixed(2)}, ${it?.z.toFixed(2)}]${it?.popis ? ` – ${it.popis}` : ''}`)
      } else this.on.info?.((o?.userData.info as string) ?? '')
    })
    c.addEventListener('dblclick', (e) => {
      // dvojklik v perspektivě = přiblížit na bod
      if (this.pohled !== 'perspektiva' || this.chuze) return
      const h = this.zasahy(e, [this.koren])[0]
      if (h) this.ovladani.target.copy(h.point)
    })
    window.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement).closest('input, select, textarea')) return
      if (this.chuze) {
        this.chuze.klavesy.add(e.code)
        if (e.code === 'Escape') this.nastavChuzi(false)
        return
      }
      if (this.upravy && this.vybrana) {
        if (e.code === 'KeyR') this.otocVybranou(e.shiftKey ? -90 : 90)
        if (e.code === 'KeyQ') this.otocVybranou(-15)
        if (e.code === 'KeyE') this.otocVybranou(15)
        if (e.code === 'Delete' || e.code === 'Backspace') this.smazVybranou()
        const krok = e.shiftKey ? 0.01 : 0.05
        const posun: Record<string, [number, number]> = { ArrowLeft: [-krok, 0], ArrowRight: [krok, 0], ArrowUp: [0, -krok], ArrowDown: [0, krok] }
        if (posun[e.code]) {
          e.preventDefault()
          this.posunVybranou(...posun[e.code])
        }
      }
      if (e.code === 'Escape') {
        if (this.meri) this.smazMereni()
        this.vyber(null)
      }
    })
    window.addEventListener('keyup', (e) => this.chuze?.klavesy.delete(e.code))
  }

  prepniDvere(id: string) {
    const d = this.dvere.get(id)
    if (d) d.cil = d.cil > 0.5 ? 0 : 1
  }
  vsechnyDvere(otevrit: boolean) {
    for (const d of this.dvere.values()) d.cil = otevrit ? 1 : 0
  }

  // ─────────────── měření ───────────────
  nastavMereni(zap: boolean) {
    this.meri = zap
    if (!zap) this.smazMereni()
  }
  smazMereni() {
    this.body = []
    this.mereniG.traverse((o) => o instanceof CSS2DObject && o.element.remove())
    this.mereniG.clear()
    this.on.mereni?.('')
  }
  private klikMereni(e: PointerEvent) {
    const h = this.zasahy(e, [this.koren, this.nabytekG])[0]
    let p = h?.point.clone() ?? null
    if (!p) return
    // v půdorysu měříme ve vodorovné rovině
    if (this.pohled === 'shora' && this.body.length) p.y = this.body[0].y
    if (this.body.length >= 2) this.smazMereni()
    if (e.shiftKey && this.body.length === 1) {
      // Shift = jen ve směru osy
      const a = this.body[0]
      const d = p.clone().sub(a)
      const ax = Math.abs(d.x), ay = Math.abs(d.y), az = Math.abs(d.z)
      p = a.clone().add(ax >= ay && ax >= az ? new THREE.Vector3(d.x, 0, 0) : ay >= az ? new THREE.Vector3(0, d.y, 0) : new THREE.Vector3(0, 0, d.z))
    }
    this.body.push(p)
    const bod = new THREE.Mesh(new THREE.SphereGeometry(0.04), new THREE.MeshBasicMaterial({ color: '#e74c3c', depthTest: false }))
    bod.position.copy(p)
    bod.renderOrder = 20
    this.mereniG.add(bod)
    if (this.body.length === 2) {
      const [a, b] = this.body
      const cara = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: '#e74c3c', depthTest: false }))
      cara.renderOrder = 20
      this.mereniG.add(cara)
      const d = a.distanceTo(b)
      const el = document.createElement('div')
      el.className = 'stitek-mereni'
      el.textContent = `${Math.round(d * 1000)} mm`
      const o = new CSS2DObject(el)
      o.position.copy(a).add(b).multiplyScalar(0.5)
      this.mereniG.add(o)
      const f = (x: number) => Math.round(x * 1000)
      this.on.mereni?.(`${f(d)} mm (Δx ${f(b.x - a.x)}, Δy ${f(b.y - a.y)}, Δz ${f(b.z - a.z)})`)
    } else this.on.mereni?.('Klikni na druhý bod (Shift = jen podél osy)')
  }

  // ─────────────── procházka ───────────────
  /** Procházka: start v bodě [x, z], jinak uprostřed největší místnosti zobrazeného podlaží (nebo 1. NP). */
  nastavChuzi(zap: boolean, start?: [number, number], smerSt = 0) {
    if (zap && !this.chuze) {
      const P = this.dum?.podlazi ?? []
      const pod = P.find((p) => p.id === this.volby.rezim) ?? [...P].sort((a, b) => Math.abs(a.uroven) - Math.abs(b.uroven))[0]
      let [x, z] = start ?? [this.ovladani.target.x, this.ovladani.target.z]
      if (!start) {
        const m = (this.dum?.mistnosti ?? []).filter((r) => r.podlazi === pod?.id).map((r) => naBody(r.obrys)).sort((a, b) => plocha(b) - plocha(a))[0]
        if (m) [x, z] = teziste(m)
      }
      const yp = pod?.uroven ?? 0
      const y = this.zem(new THREE.Vector3(x, yp + 1.5, z)) ?? yp
      // řez by procházku rozbil – stěny musí být celé
      // při procházce celý dům (stropy, schody nahoru) a bez řezu
      if (this.volby.rez || this.volby.rezim !== 'cely') this.nastavVolby({ rez: false, rezim: 'cely' })
      this.okolni.intensity = 1.3 // uvnitř je jinak tma (slunce svítí jen okny)
      this.chuze = { pos: new THREE.Vector3(x, y, z), yaw: (-smerSt * Math.PI) / 180, pitch: 0, klavesy: new Set() }
      this.kamera = this.persp
      this.ovladani.enabled = false
    } else if (!zap && this.chuze) {
      this.chuze = null
      this.okolni.intensity = 0.3
      this.nastavPohled('perspektiva')
    }
    this.on.chuze?.(!!this.chuze)
  }
  private kolizni() {
    return [this.koren, this.nabytekG]
  }
  private zem(od: THREE.Vector3): number | null {
    this.ray.set(od, new THREE.Vector3(0, -1, 0))
    this.ray.far = 3
    // stojí se jen na stavbě a terénu – nábytek (pohovka, stůl) jen překáží v chůzi
    const h = this.ray.intersectObjects([this.koren], true).find((x) => this.viditelny(x.object) && !(x.object instanceof THREE.Line) && !((x.object as THREE.Mesh).material as THREE.Material)?.transparent)
    this.ray.far = Infinity
    return h ? h.point.y : null
  }
  private krokChuze(dt: number) {
    const ch = this.chuze!
    const k = ch.klavesy
    const v = (k.has('ShiftLeft') ? 3 : 1.4) * dt
    const vpred = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0)
    const bok = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0)
    if (k.has('ArrowLeft')) ch.yaw += 1.8 * dt
    if (k.has('ArrowRight')) ch.yaw -= 1.8 * dt
    const f = new THREE.Vector3(-Math.sin(ch.yaw), 0, -Math.cos(ch.yaw))
    const r = new THREE.Vector3(-f.z, 0, f.x)
    const d = f.multiplyScalar(vpred).add(r.multiplyScalar(bok))
    if (d.lengthSq() > 0) {
      d.normalize().multiplyScalar(v)
      // kolize v úrovni kolen a hrudníku (schod do 35 cm přejde)
      let volno = true
      for (const h of [0.45, 1.3]) {
        this.ray.set(ch.pos.clone().setY(ch.pos.y + h), d.clone().normalize())
        this.ray.far = v + 0.25
        if (this.ray.intersectObjects(this.kolizni(), true).some((x) => this.viditelny(x.object) && !(x.object instanceof THREE.Line))) volno = false
      }
      this.ray.far = Infinity
      if (volno) ch.pos.add(d)
    }
    const y = this.zem(ch.pos.clone().setY(ch.pos.y + 0.4))
    if (y !== null) ch.pos.y += (y - ch.pos.y) * Math.min(1, dt * 12)
    this.persp.position.set(ch.pos.x, ch.pos.y + 1.6, ch.pos.z)
    this.persp.rotation.set(ch.pitch, ch.yaw, 0, 'YXZ')
  }

  // ─────────────── nábytek ───────────────
  nastavNabytek(list: Polozka[]) {
    this.polozky = list.map((p, i) => ({ ...p, id: p.id ?? `n${i + 1}` }))
    this.postavNabytek()
  }
  get nabytek() {
    return this.polozky
  }
  private yPodlazi(podlazi: string, x: number, z: number) {
    if (podlazi === 'venku') return this.model?.terenY(x, z) ?? 0
    return this.dum?.podlazi.find((p) => p.id === podlazi)?.uroven ?? 0
  }
  private postavNabytek() {
    this.nabytekG.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
    this.nabytekG.clear()
    for (const it of this.polozky) {
      const pd = this.dum?.podlazi.find((x) => x.id === it.podlazi)
      const g = postavPolozku(it.typ, { seed: it.seed, strop: pd ? pd.vyska - (pd.strop ?? 0.3) : undefined })
      if (!g) continue
      const obal = new THREE.Group()
      obal.add(g)
      obal.userData.polozka = it.id
      obal.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true
          o.receiveShadow = true
        }
      })
      this.nabytekG.add(obal)
      this.umistiPolozku(it, obal)
    }
    this.viditelnostNabytku()
    this.obnovVyber()
  }
  private umistiPolozku(it: Polozka, o?: THREE.Object3D) {
    const obj = o ?? this.nabytekG.children.find((c) => c.userData.polozka === it.id)
    if (!obj) return
    const typ = KATALOG[it.typ]
    let y = this.yPodlazi(it.podlazi, it.x, it.z) + (it.y ?? 0)
    if (typ?.naStrop) {
      const p = this.dum?.podlazi.find((x) => x.id === it.podlazi)
      if (p) y = p.uroven + p.vyska - (p.strop ?? 0.3) + (it.y ?? 0)
    }
    obj.position.set(it.x, y, it.z)
    obj.rotation.y = (-(it.rot ?? 0) * Math.PI) / 180
    this.obrysVyberu?.update()
  }
  private viditelnostNabytku() {
    const P = this.dum?.podlazi ?? []
    const z = P.find((p) => p.id === this.volby.rezim)
    for (const o of this.nabytekG.children) {
      const it = this.polozky.find((p) => p.id === o.userData.polozka)
      const p = P.find((x) => x.id === it?.podlazi)
      o.visible = !z || it?.podlazi === 'venku' || (!!p && p.uroven <= z.uroven + 1e-6)
    }
  }
  nastavUpravy(zap: boolean) {
    this.upravy = zap
    if (!zap) this.vyber(null)
  }
  private polozkaPod(e: PointerEvent) {
    const h = this.zasahy(e, [this.nabytekG])[0]
    let o: THREE.Object3D | null = h?.object ?? null
    while (o && !o.userData.polozka) o = o.parent
    return (o?.userData.polozka as string) ?? null
  }
  vyber(id: string | null) {
    this.vybrana = id
    this.obnovVyber()
    this.on.vyber?.(this.polozky.find((p) => p.id === id) ?? null)
  }
  private obnovVyber() {
    if (this.obrysVyberu) {
      this.scena.remove(this.obrysVyberu)
      this.obrysVyberu.geometry.dispose()
      this.obrysVyberu = null
    }
    const o = this.nabytekG.children.find((c) => c.userData.polozka === this.vybrana)
    if (o) {
      this.obrysVyberu = new THREE.BoxHelper(o, '#ff8c00')
      this.scena.add(this.obrysVyberu)
    }
  }
  private zmenVybranou(f: (p: Polozka) => void) {
    const it = this.polozky.find((p) => p.id === this.vybrana)
    if (!it) return
    f(it)
    this.umistiPolozku(it)
    this.on.vyber?.(it)
    this.ulozNabytek()
  }
  otocVybranou(st: number) {
    this.zmenVybranou((p) => (p.rot = ((((p.rot ?? 0) + st) % 360) + 360) % 360))
  }
  posunVybranou(dx: number, dz: number) {
    this.zmenVybranou((p) => {
      p.x = Math.round((p.x + dx) * 1000) / 1000
      p.z = Math.round((p.z + dz) * 1000) / 1000
    })
  }
  smazVybranou() {
    this.polozky = this.polozky.filter((p) => p.id !== this.vybrana)
    this.vyber(null)
    this.postavNabytek()
    this.ulozNabytek()
  }
  duplikujVybranou() {
    const it = this.polozky.find((p) => p.id === this.vybrana)
    if (!it) return
    this.pridej({ ...it, x: it.x + 0.3, z: it.z + 0.3 })
  }
  /** Přidá položku; bez polohy doprostřed pohledu na zobrazeném podlaží. */
  pridej(p: Omit<Polozka, 'id' | 'x' | 'z'> & { id?: string; x?: number; z?: number }) {
    const id = `n${Date.now().toString(36)}`
    const t = this.ovladani.target
    const it: Polozka = { ...p, id, x: p.x ?? Math.round(t.x * 100) / 100, z: p.z ?? Math.round(t.z * 100) / 100 }
    this.polozky.push(it)
    this.postavNabytek()
    this.vyber(id)
    this.ulozNabytek()
  }
  private ulozNabytek() {
    this.on.nabytekZmenen?.(this.polozky)
  }

  // ─────────────── kompas a smyčka ───────────────
  nastavKompas(el: HTMLElement | null) {
    this.kompasEl = el
  }
  private snimek() {
    const dt = Math.min(0.05, this.hodiny.getDelta())
    if (this.chuze) this.krokChuze(dt)
    else this.ovladani.update()
    for (const d of this.dvere.values()) {
      const k = d.o.userData.k as number
      if (Math.abs(k - d.cil) > 1e-3) {
        d.o.userData.k = k + Math.sign(d.cil - k) * Math.min(Math.abs(d.cil - k), dt * 2.5)
        pozujKridlo(d.o, d.o.userData.k)
      }
    }
    this.viditelnostNabytku()
    if (this.kompasEl) {
      const f = new THREE.Vector3()
      this.kamera.getWorldDirection(f)
      if (this.pohled === 'shora') f.set(0, 0, -1)
      f.y = 0
      const s = smerSever(this.dum?.poloha?.azimutSeveru ?? 0)
      const uhel = Math.atan2(f.x * s.z - f.z * s.x, f.x * s.x + f.z * s.z)
      this.kompasEl.style.transform = `rotate(${(-uhel * 180) / Math.PI}deg)`
    }
    this.renderer.render(this.scena, this.kamera)
    this.popiskyR.render(this.scena, this.kamera)
  }

  /** PNG aktuálního pohledu (pro uložení obrázku). */
  snimekPng() {
    this.renderer.render(this.scena, this.kamera)
    return this.renderer.domElement.toDataURL('image/png')
  }
}
