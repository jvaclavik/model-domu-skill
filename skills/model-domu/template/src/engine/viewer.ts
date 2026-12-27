// Prohlížeč modelu: scéna, kamery, slunce, popisky, podklad výkresu, měření, procházka a úpravy nábytku.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js'
import type { Dum, Polozka } from './typy'
import { postavModel, VYSKA_REZU, type Model, type Volby } from './stavba'
import { osvetleni, polohaSlunce, smerKeSlunci, smerSever, vychodZapad, type PolohaSlunce } from './slunce'
import { pozujKridlo } from './steny'
import { postavPodklad } from './podklad'
import { KATALOG, postavPolozku } from '../nabytek/katalog'
import { naBody, plocha, teziste, uvnitr } from './geometrie'
import { obrysDomu } from './teren'
import { nactiOkoli, postavStavbyOkoli, uvolni, type Okoli } from './okoli'
import { KameraVKrajine, bodTerenu } from './vyska'
import { Chodec, pevneMeshe, type MistoChuze } from './chuze'

export type Pohled = 'perspektiva' | 'shora' | 'horni' | 'dolni' | 'leva' | 'prava'

export interface Udalosti {
  info?: (text: string) => void
  souradnice?: (text: string) => void
  vyber?: (p: Polozka | null) => void
  nabytekZmenen?: (list: Polozka[]) => void
  mereni?: (text: string) => void
  chuze?: (zap: boolean) => void
  /** Nápověda pod zaměřovačem při procházce (dveře na dosah…), a zda je zachycená myš. */
  cilChuze?: (text: string, zachyceno: boolean) => void
  okoli?: (o: Okoli) => void
}

/** Popisky v modelu: společný vypínač a jednotlivé druhy. */
export interface Popisky { vse: boolean; mistnosti: boolean; objekty: boolean; slunce: boolean }

const NAHORU = new THREE.Vector3(0, 1, 0)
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
  private volby: Volby = { rezim: 'cely', rez: false, teren: true, okoli: true }
  private pohled: Pohled = 'perspektiva'
  private datum = new Date(new Date().getFullYear(), 5, 21, 15, 0)
  private popisky: Popisky = { vse: true, mistnosti: true, objekty: false, slunce: true }
  private okoli: Okoli | null = null
  private okoliG = new THREE.Group()
  private stavbyG = new THREE.Group()
  private drahaG = new THREE.Group()
  private drahaZap = true
  private vyska: KameraVKrajine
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
  private chuze: Chodec | null = null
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
    this.vyska = new KameraVKrajine({
      kamera: this.persp,
      ovladani: () => this.ovladani,
      platno: this.renderer.domElement,
      aktivni: () => this.pohled === 'perspektiva' && !this.chuze,
      teren: (x, z) => this.model?.terenY(x, z) ?? 0,
      dum: () => this.model?.obalka ?? new THREE.Box3(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 6, 5)),
      okraj: () => (this.krajina ? 14000 : 300),
    })
    this.ovladani = this.ovladaniPersp()

    this.slunce.castShadow = true
    this.slunce.shadow.mapSize.set(4096, 4096)
    this.slunce.shadow.bias = -0.0004
    this.slunce.shadow.normalBias = 0.02
    this.scena.add(this.slunce, this.slunce.target, this.obloha, this.okolni, this.koren, this.nabytekG, this.podkladG, this.mereniG, this.okoliG, this.stavbyG, this.drahaG)

    new ResizeObserver(() => this.velikost()).observe(el)
    this.velikost()
    this.udalostiMysi()
    this.renderer.setAnimationLoop(() => this.snimek())
  }

  private ovladaniPersp() {
    const o = new OrbitControls(this.persp, this.renderer.domElement)
    o.maxPolarAngle = Math.PI * 0.495
    o.minDistance = 0.3
    o.maxDistance = this.krajina ? 5000 : 300
    o.zoomToCursor = true // přibližuje se tam, kam míří myš
    return o
  }
  /** Kreslí se právě skutečné okolí? */
  private get krajina() {
    return !!this.okoli && this.volby.okoli && this.volby.teren
  }

  // ─────────────── data a volby ───────────────
  /** Dočte skutečné okolí (public/okoli/), pokud ho projekt má. */
  async nactiOkoli() {
    const o = await nactiOkoli()
    if (!o) return
    this.okoli = o
    this.okoliG.add(o.group)
    this.postav()
    this.on.okoli?.(o)
  }
  nastavDum(d: Dum) {
    const prvni = !this.dum
    this.dum = d
    this.postav()
    if (prvni) this.nastavPohled('perspektiva')
  }

  nastavVolby(v: Partial<Volby>) {
    const stare = this.volby
    this.volby = { ...this.volby, ...v }
    if (stare.okoli !== this.volby.okoli || stare.rezim !== this.volby.rezim || stare.rez !== this.volby.rez || stare.teren !== this.volby.teren) this.postav()
  }
  get maOkoli() {
    return !!this.okoli
  }
  get maVybranou() {
    return this.vybrana !== null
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
    this.model = postavModel(this.dum, this.volby, this.krajina ? this.okoli : null)
    this.obnovOkoli()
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
    this.postavNabytek()
    this.aktualizujPopisky()
    this.chuze?.zneplatni()
    this.obnovMrizku()
    void this.obnovPodklad()
    this.nastavSlunce()
  }

  private osazeno: Dum | null = null
  private obnovOkoli() {
    if (this.okoli && this.krajina && this.osazeno !== this.dum) {
      this.okoli.osad(this.model!.terenY)
      this.osazeno = this.dum
    }
    uvolni(this.stavbyG)
    if (this.dum && this.model) this.stavbyG.add(postavStavbyOkoli(this.dum, this.model.terenY))
    this.ovladani.maxDistance = this.krajina ? 5000 : 300
    this.viditelnostOkoli()
  }
  /** Okolí jen ve 3D pohledu a při procházce – půdorysy a fasády zůstávají čisté jako výkres. */
  private viditelnostOkoli() {
    const perspektiva = this.kamera === this.persp
    this.okoliG.visible = this.krajina && perspektiva
    this.stavbyG.visible = this.volby.teren && this.volby.okoli && perspektiva
    this.scena.fog = this.okoliG.visible ? new THREE.Fog((this.scena.background as THREE.Color) ?? '#cfe2ee', 300, 14000) : null
    this.obnovDrahu()
  }

  /** Zobrazení podle URL / z konzole: viewer.nastav({ pohled: 'shora', rezim: '1NP', rez: true }) */
  nastav(o: { pohled?: Pohled; rezim?: string; rez?: boolean; popisky?: boolean; mrizka?: boolean; podklad?: boolean; cas?: string; teren?: boolean; okoli?: boolean }) {
    const v: Partial<Volby> = {}
    if (o.rezim !== undefined) v.rezim = o.rezim
    if (o.rez !== undefined) v.rez = o.rez
    if (o.teren !== undefined) v.teren = o.teren
    if (o.okoli !== undefined) v.okoli = o.okoli
    this.nastavVolby(v)
    if (o.popisky !== undefined) this.nastavPopisky({ vse: o.popisky })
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
      this.ovladani = this.ovladaniPersp()
      this.ovladani.target.set(c.x, yPod + 1, c.z)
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
    this.viditelnostOkoli()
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
    if (this.scena.fog) this.scena.fog.color.copy(o.obloha)
    this.obnovDrahu()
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

  // ─────────────── dráha slunce na obloze ───────────────
  nastavDrahu(zap: boolean) {
    this.drahaZap = zap
    this.obnovDrahu()
  }
  private drahaKlic = ''
  private slunceKoule: THREE.Mesh | null = null
  private obnovDrahu() {
    const ukaz = this.drahaZap && this.kamera === this.persp && !!this.model && !!this.dum?.poloha
    this.drahaG.visible = ukaz
    if (ukaz) {
      const { lat, lon, azimutSeveru = 0 } = this.dum!.poloha!, b = this.model!.obalka, d = this.datum
      const c = b.getCenter(new THREE.Vector3()).setY(b.min.y - 0.2), R = Math.max(24, b.getSize(new THREE.Vector3()).length() * 1.6)
      const naObloze = (p: PolohaSlunce) => smerKeSlunci(p, azimutSeveru).multiplyScalar(R).add(c)
      const vCase = (m: number) => polohaSlunce(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, m), lat, lon)
      const klic = [d.toDateString(), lat, lon, azimutSeveru, R, c.x, c.z].join()
      if (klic !== this.drahaKlic) {
        this.drahaKlic = klic
        this.drahaG.traverse((o) => {
          ;(o as THREE.Mesh).geometry?.dispose()
          if (o instanceof CSS2DObject) o.element.remove()
        })
        this.drahaG.clear()
        const cara = (body: THREE.Vector3[], color: string) => {
          const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(body), new THREE.LineDashedMaterial({ color, dashSize: 0.8, gapSize: 0.5, fog: false }))
          l.computeLineDistances()
          this.drahaG.add(l)
        }
        const kulicka = (r: number, color: string) => {
          const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshBasicMaterial({ color, fog: false }))
          this.drahaG.add(m)
          return m
        }
        const hhmm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
        const stitek = (html: string, kde: THREE.Vector3) => {
          const el = document.createElement('div')
          el.className = 'stitek-slunce'
          el.innerHTML = html
          const o = new CSS2DObject(el)
          o.position.copy(kde).y += 1.6
          this.drahaG.add(o)
        }
        const body: THREE.Vector3[] = []
        let max = { m: 0, v: -90 }
        for (let m = 0; m <= 1440; m += 5) {
          const p = vCase(m)
          if (p.vyska > max.v) max = { m, v: p.vyska }
          if (p.vyska > -0.5) body.push(naObloze(p))
        }
        if (body.length > 1) cara(body, '#ffb347')
        const vz = vychodZapad(d, lat, lon)
        for (const [m, text, barva] of [[vz.vychod, '↑ Východ', '#ff9a3c'], [vz.zapad, '↓ Západ', '#e0603a']] as [number | null, string, string][]) {
          if (m === null) continue
          const p = vCase(m), obzor = naObloze({ ...p, vyska: 0 })
          cara([c.clone(), obzor], barva)
          kulicka(0.5, barva).position.copy(obzor)
          stitek(`${text} <b>${hhmm(m)}</b><span>azimut ${p.azimut.toFixed(0)}°</span>`, obzor)
        }
        if (max.v > 0) stitek(`Poledne <b>${hhmm(max.m)}</b><span>${max.v.toFixed(0)}° nad obzorem</span>`, naObloze(vCase(max.m)))
        this.slunceKoule = kulicka(0.9, '#ffd54a')
      }
      const ted = polohaSlunce(d, lat, lon)
      this.slunceKoule!.visible = ted.vyska > -0.5
      this.slunceKoule!.position.copy(naObloze(ted))
    }
    this.aktualizujPopisky()
  }

  // ─────────────── vrstvy ───────────────
  nastavPopisky(p: Partial<Popisky>) {
    this.popisky = { ...this.popisky, ...p }
    this.aktualizujPopisky()
  }
  private aktualizujPopisky() {
    const { vse, mistnosti, objekty, slunce } = this.popisky
    this.koren.traverse((o) => {
      if (o.userData.popisek) o.visible = vse && mistnosti && o.parent?.name === this.volby.rezim // jen popisky zobrazeného patra
    })
    // CSS2D popisky nedědí viditelnost rodiče
    for (const g of this.nabytekG.children) for (const o of g.children) if (o instanceof CSS2DObject) o.visible = vse && objekty && g.visible
    for (const o of this.drahaG.children) if (o instanceof CSS2DObject) o.visible = vse && slunce && this.drahaG.visible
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
      if (this.chuze) {
        if (document.pointerLockElement === c) this.chuze.rozhled(e.movementX, e.movementY, 0.0022)
        else if (dolu && e.buttons) this.chuze.rozhled(e.movementX, e.movementY, 0.004)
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
      if (this.chuze) {
        if (!klik) return
        if (document.pointerLockElement === c || e.pointerType === 'touch') this.pouzij()
        else void (c.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {})
        return
      }
      if (!klik) return
      if (this.meri) return this.klikMereni(e)
      if (this.upravy) {
        const id = this.polozkaPod(e)
        if (!id) this.vyber(null)
        return
      }
      const h = this.zasahy(e, [this.koren, this.nabytekG, this.stavbyG])[0]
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
        // Esc nejdřív uvolní zachycenou myš (udělá prohlížeč), podruhé ukončí procházku
        if (e.code === 'Escape') return this.nastavChuzi(false)
        if (e.metaKey || (e.ctrlKey && e.code !== 'ControlLeft')) return
        this.chuze.klavesy.add(e.code)
        if (e.code === 'Space') this.chuze.skok()
        if (e.code === 'KeyE' && !e.repeat) this.pouzij()
        if (/^(Arrow|Space|Alt)/.test(e.code)) e.preventDefault()
        return
      }
      if (this.upravy && this.vybrana) {
        if (e.code === 'KeyR') this.otocVybranou(e.shiftKey ? -90 : 90)
        if (e.code === 'KeyQ') this.otocVybranou(-15)
        if (e.code === 'KeyW') this.otocVybranou(15)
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
    window.addEventListener('blur', () => this.chuze?.klavesy.clear())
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
  /** Procházka: start z panáčka, v bodě [x, z] zobrazeného podlaží, jinak uprostřed jeho největší místnosti. */
  nastavChuzi(zap: boolean, start?: [number, number] | MistoChuze, smerSt = 0) {
    const P = this.dum?.podlazi ?? []
    if (zap && !this.chuze) {
      const pod = P.find((p) => p.id === this.volby.rezim) ?? [...P].sort((a, b) => Math.abs(a.uroven) - Math.abs(b.uroven))[0]
      let misto: MistoChuze
      if (start && !Array.isArray(start)) misto = start
      else {
        let [x, z] = start ?? [this.ovladani.target.x, this.ovladani.target.z]
        const m = !start && (this.dum?.mistnosti ?? []).filter((r) => r.podlazi === pod?.id).map((r) => naBody(r.obrys)).sort((a, b) => plocha(b) - plocha(a))[0]
        if (m) [x, z] = teziste(m)
        misto = { x, z, y: this.vDome(x, z) ? pod?.uroven ?? 0 : this.model?.terenY(x, z) ?? 0, yaw: (-smerSt * Math.PI) / 180 }
      }
      // při procházce celý dům (stropy, schody nahoru) a bez řezu
      if (this.volby.rez || this.volby.rezim !== 'cely') this.nastavVolby({ rez: false, rezim: 'cely' })
      this.vyber(null)
      this.okolni.intensity = 1.3 // uvnitř je jinak tma (slunce svítí jen okny)
      this.pohled = 'perspektiva'
      this.kamera = this.persp
      this.ovladani.enabled = false
      this.viditelnostOkoli()
      this.chuze = new Chodec({
        kamera: this.persp,
        prekazky: () => [this.koren, this.nabytekG, this.okoliG, this.stavbyG],
        teren: (x, z) => this.model?.terenY(x, z) ?? 0,
        vDome: (x, z) => this.vDome(x, z),
      }, misto)
    } else if (!zap && this.chuze) {
      const { pos, yaw } = this.chuze
      this.chuze = null
      if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock()
      this.okolni.intensity = 0.3
      this.nastavPohled('perspektiva')
      if (!this.vDome(pos.x, pos.z) && pos.distanceTo(this.ovladani.target) > 30) {
        // daleko od domu zůstat, kde procházka skončila
        this.ovladani.target.set(pos.x, pos.y + 1, pos.z)
        this.persp.position.set(pos.x + Math.sin(yaw) * 18, pos.y + 11, pos.z + Math.cos(yaw) * 18)
        this.ovladani.update()
      }
    }
    this.on.chuze?.(!!this.chuze)
  }
  get prochazi() {
    return !!this.chuze
  }
  /** Dotykový ovladač chůze: −1 až 1 do strany a dopředu. */
  joystick(x: number, y: number) {
    if (this.chuze) this.chuze.joystick = { x, y }
  }
  private vDome(x: number, z: number) {
    const o = (this.dum?.podlazi ?? []).filter((p) => p.obrys && p.obrys.length >= 3)
    return o.length ? o.some((p) => uvnitr([x, z], p.obrys!)) : !!this.dum && uvnitr([x, z], obrysDomu(this.dum))
  }
  private dvereVpredu() {
    this.ray.setFromCamera(new THREE.Vector2(0, 0), this.persp)
    this.ray.far = 3
    const h = this.ray.intersectObjects([this.koren], true).find((x) => this.viditelny(x.object) && !(x.object instanceof THREE.Line))
    this.ray.far = Infinity
    return (h?.object.userData.dvereId as string | undefined) ?? null
  }
  /** Použít věc pod zaměřovačem (dveře do 3 m). */
  private pouzij() {
    const d = this.dvereVpredu()
    if (d) this.prepniDvere(d)
  }

  // ─────────────── panáček: přetažením do scény začne procházka na tom místě ───────────────
  private panacekG = new THREE.Group()
  /** Místo pod kurzorem: kdekoli v krajině i na střechách; stěna vlastního domu = dovnitř na podlaží, kam se ukazuje. */
  bodPanacka(clientX: number, clientY: number): MistoChuze | null {
    const r = this.renderer.domElement.getBoundingClientRect()
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom || !this.model) return null
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.kamera)
    const ray = this.ray.ray, P = [...(this.dum?.podlazi ?? [])].sort((a, b) => a.uroven - b.uroven), zobrazene = P.find((p) => p.id === this.volby.rezim), teren = this.model.terenY
    const naPodlazi = zobrazene && ray.intersectPlane(new THREE.Plane(NAHORU, -zobrazene.uroven), new THREE.Vector3())
    let bod: THREE.Vector3 | null = null
    if (naPodlazi && this.vDome(naPodlazi.x, naPodlazi.z)) bod = naPodlazi
    else {
      const h = this.ray.intersectObjects(pevneMeshe([this.koren, this.nabytekG, this.okoliG, this.stavbyG]), false)[0]
      const t = bodTerenu(ray, teren, this.model.obalka.getCenter(new THREE.Vector3()), this.krajina ? 14000 : 300)
      if (h?.face && (!t || h.distance < t.distanceTo(ray.origin) - 0.01)) {
        const n = h.face.normal.clone().transformDirection(h.object.matrixWorld)
        if (n.dot(ray.direction) > 0) n.negate()
        const [x, z] = [h.point.x - n.x * 0.9, h.point.z - n.z * 0.9]
        if (n.y > 0.5) bod = h.point.clone() // střecha, terasa, stůl…
        else if (this.vDome(x, z)) bod = new THREE.Vector3(x, [...P].reverse().find((p) => p.uroven <= h.point.y)?.uroven ?? P[0].uroven, z)
        else {
          bod = h.point.clone().add(n.setY(0).normalize().multiplyScalar(0.6)) // cizí stěna = na zem před ni
          bod.y = teren(bod.x, bod.z)
        }
      } else bod = t
    }
    if (!bod) return null
    const s = this.kamera.getWorldDirection(new THREE.Vector3())
    return { x: bod.x, y: bod.y, z: bod.z, yaw: this.pohled === 'shora' ? 0 : Math.atan2(-s.x, -s.z) }
  }
  /** Značka na místě, kam panáček dopadne (null = schovat). */
  nahledPanacka(b: MistoChuze | null) {
    if (!this.panacekG.children.length) {
      const m = new THREE.MeshBasicMaterial({ color: '#f5a524', transparent: true, opacity: 0.85, depthTest: false })
      const kruh = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.3, 32), m), sipka = new THREE.Mesh(new THREE.CircleGeometry(0.12, 3), m)
      kruh.rotation.x = -Math.PI / 2
      sipka.rotation.set(-Math.PI / 2, 0, Math.PI / 2)
      sipka.position.z = -0.42
      kruh.renderOrder = sipka.renderOrder = 1002
      this.panacekG.add(kruh, sipka)
      this.scena.add(this.panacekG)
    }
    this.panacekG.visible = !!b
    if (!b) return
    this.panacekG.position.set(b.x, b.y + 0.03, b.z)
    this.panacekG.rotation.y = b.yaw
    this.panacekG.scale.setScalar(this.kamera === this.persp ? Math.max(1, this.persp.position.distanceTo(this.panacekG.position) / 18) : 1.5) // vidět i z dálky
  }

  /** Natočí 3D pohled tak, aby byl sever nahoře. */
  natocNaSever() {
    if (this.pohled !== 'perspektiva' || this.chuze) return
    const t = this.ovladani.target, p = this.persp.position, d = Math.hypot(p.x - t.x, p.z - t.z), s = smerSever(this.dum?.poloha?.azimutSeveru ?? 0)
    p.set(t.x - s.x * d, p.y, t.z - s.z * d)
    this.ovladani.update()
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
    this.nabytekG.traverse((o) => {
      ;(o as THREE.Mesh).geometry?.dispose()
      if (o instanceof CSS2DObject) o.element.remove()
    })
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
      const el = document.createElement('div')
      el.className = 'popisek-objektu'
      el.textContent = it.popis ?? KATALOG[it.typ]?.nazev ?? it.typ
      const popisek = new CSS2DObject(el)
      popisek.position.y = new THREE.Box3().setFromObject(g).max.y + 0.2
      popisek.visible = false
      obal.add(popisek)
      this.nabytekG.add(obal)
      this.umistiPolozku(it, obal)
    }
    this.viditelnostNabytku()
    this.aktualizujPopisky()
    this.chuze?.zneplatni()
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
      for (const l of o.children) if (l instanceof CSS2DObject) l.visible = this.popisky.vse && this.popisky.objekty && o.visible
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
    if (this.chuze) {
      this.chuze.krok(dt)
      this.on.cilChuze?.(this.dvereVpredu() ? 'E nebo klik = dveře' : '', document.pointerLockElement === this.renderer.domElement)
    } else this.ovladani.update()
    if (this.kamera === this.persp) {
      const odstup = this.vyska.snimek(this.krajina, !!this.chuze)
      // mlha jen na obzoru: začíná až za domem, i když je kamera hodně oddálená
      if (this.scena.fog) Object.assign(this.scena.fog, { near: 300 + odstup, far: 14000 + odstup })
    }
    for (const d of this.dvere.values()) {
      const k = d.o.userData.k as number
      if (Math.abs(k - d.cil) > 1e-3) {
        d.o.userData.k = k + Math.sign(d.cil - k) * Math.min(Math.abs(d.cil - k), dt * 2.5)
        pozujKridlo(d.o, d.o.userData.k)
        this.chuze?.zneplatni()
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
