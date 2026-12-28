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
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { DRUHY_STROMU, LETOS, popisObdobi, pozujStrom, rustStromu, stromVeSkupine, type DruhStromu } from '../nabytek/druhy'
import type { DruhRozvodu } from './typy'
import { mapaPohybu, mapaPozemku, mapaSvetla, mapaTepla, postavRozvody } from './mapy'
import { nazevMistnosti, pozemek, pruchodnost, svetlo, teplo, zonyDomu, type NastaveniPozemku, type NastaveniTepla, type VysledekPohybu, type VysledekPozemku, type VysledekSvetla, type VysledekTepla, type ZdrojSvetla } from './rozbory'

/** Vrstvy s rozborem domu a pozemku. */
export interface Vrstvy {
  teplo: { zap: boolean } & NastaveniTepla
  svetlo: { zap: boolean; zdroj: ZdrojSvetla }
  pohyb: { zap: boolean; osob: number; leto: boolean }
  pozemek: NastaveniPozemku
}
export interface Vysledky { teplo?: VysledekTepla; svetlo?: VysledekSvetla; pohyb?: VysledekPohybu; pozemek?: VysledekPozemku | null }

export type Pohled = 'perspektiva' | 'shora' | 'horni' | 'dolni' | 'leva' | 'prava'

export interface Udalosti {
  info?: (text: string) => void
  souradnice?: (text: string) => void
  vyber?: (p: Polozka | null) => void
  nabytekZmenen?: (list: Polozka[]) => void
  /** Změnil se stav modelu (volby, čas, výběr, měření, rozbory…) – překresli ovládání. */
  zmena?: () => void
  /** Krátké oznámení. */
  hlaska?: (text: string) => void
  chuze?: (zap: boolean) => void
  /** Nápověda pod zaměřovačem při procházce (dveře na dosah…), a zda je zachycená myš. */
  cilChuze?: (text: string, zachyceno: boolean) => void
  okoli?: (o: Okoli) => void
}

/** Popisky v modelu: společný vypínač a jednotlivé druhy. */
export interface Popisky { vse: boolean; mistnosti: boolean; objekty: boolean; slunce: boolean; hodnoty: boolean; pohyb: boolean }

const ZABER = 45 // úhel záběru ve 3D pohledu
const TEPLA_ZEM = new THREE.Color('#e4dfd6')
const NAHORU = new THREE.Vector3(0, 1, 0)
const POCATECNI_POLOHA = { lat: 49.8, lon: 15.5 } // střed ČR, když dům polohu nemá

export class Prohlizec {
  readonly renderer: THREE.WebGLRenderer
  readonly scena = new THREE.Scene()
  private persp: THREE.PerspectiveCamera
  private ortho: THREE.OrthographicCamera
  private kamera: THREE.Camera
  /** Otáčení a posun kamery (mimo procházku). */
  ovladani: OrbitControls
  private popiskyR = new CSS2DRenderer()
  private slunce = new THREE.DirectionalLight('#fff', 2.5)
  private obloha = new THREE.HemisphereLight('#eef6ff', '#7a8a62', 1)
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
  private popisky: Popisky = { vse: true, mistnosti: true, objekty: false, slunce: true, hodnoty: true, pohyb: true }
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
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    el.appendChild(this.renderer.domElement)
    this.popiskyR.domElement.className = 'popisky'
    el.appendChild(this.popiskyR.domElement)

    this.persp = new THREE.PerspectiveCamera(ZABER, 1, 0.05, 2000)
    this.ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, -500, 500)
    this.kamera = this.persp
    this.vyska = new KameraVKrajine({
      kamera: this.persp,
      ovladani: () => this.ovladani,
      platno: this.renderer.domElement,
      aktivni: () => this.pohled === 'perspektiva' && !this.chuze,
      teren: (x, z) => this.model?.terenY(x, z) ?? 0,
      dum: () => this.model?.obalka ?? new THREE.Box3(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 6, 5)),
      okraj: () => (this.krajina ? 14000 : 150),
    })
    this.ovladani = this.ovladaniPersp()

    this.slunce.castShadow = true
    this.slunce.shadow.mapSize.set(4096, 4096)
    this.slunce.shadow.bias = -0.0004
    this.slunce.shadow.normalBias = 0.02
    this.scena.add(this.slunce, this.slunce.target, this.obloha, this.koren, this.nabytekG, this.podkladG, this.mereniG, this.okoliG, this.stavbyG, this.drahaG, this.mapyG, this.rozvodyG, this.svetlaG)
    this.nastavKvalitu(true)

    new ResizeObserver(() => this.velikost()).observe(el)
    this.velikost()
    this.udalostiMysi()
    this.renderer.setAnimationLoop(() => this.snimek())
  }

  private ovladaniPersp() {
    const o = new OrbitControls(this.persp, this.renderer.domElement)
    o.maxPolarAngle = Math.PI * 0.495
    o.minDistance = 0.3
    o.maxDistance = this.krajina ? 5000 : 150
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
    uvolni(this.rozvodyG)
    this.rozvodyG.add(postavRozvody(this.dum.rozvody ?? []))
    this.viditelnostRozvodu()
    this.postavNabytek()
    this.aktualizujPopisky()
    this.chuze?.zneplatni()
    this.obnovMrizku()
    void this.obnovPodklad()
    this.nastavSlunce()
    this.spocitejRozbory()
    this.on.zmena?.()
  }

  private osazeno: Dum | null = null
  private obnovOkoli() {
    if (this.okoli && this.krajina && this.osazeno !== this.dum) {
      this.okoli.osad(this.model!.terenY)
      this.osazeno = this.dum
    }
    uvolni(this.stavbyG)
    if (this.dum && this.model) this.stavbyG.add(postavStavbyOkoli(this.dum, this.model.terenY))
    this.ovladani.maxDistance = this.krajina ? 5000 : 150
    this.viditelnostOkoli()
  }
  /** Okolí jen ve 3D pohledu a při procházce – půdorysy a fasády zůstávají čisté jako výkres. */
  private viditelnostOkoli() {
    const perspektiva = this.kamera === this.persp
    this.okoliG.visible = this.krajina && perspektiva
    this.stavbyG.visible = this.volby.teren && this.volby.okoli && perspektiva
    this.scena.fog = this.okoliG.visible ? new THREE.Fog((this.scena.background as THREE.Color) ?? '#cfe2ee', 300, 14000) : perspektiva && this.volby.teren ? new THREE.Fog((this.scena.background as THREE.Color) ?? '#cfe2ee', 50, 125) : null
    this.obnovDrahu()
  }

  /** Vše, co má ovládání ukazovat – jediný zdroj pravdy o nastavení modelu. */
  get stav() {
    return {
      volby: this.volby, pohled: this.pohled, popisky: this.popisky, mrizka: this.mrizkaZap, podklad: this.podkladZap, podkladPruhlednost: this.podkladPruhlednost,
      cas: this.datum, slunce: this.slunceZap, stiny: this.stinyZap, rozsviceno: this.rozsviceno, svitidla: this.svitidlaZap, dvere: this.dvereOtevrene, kvalita: this.kvalita,
      rozvody: this.rozvody, vrstvy: this.vrstvy, vysledky: this.vysledky, okoli: this.maOkoli, meri: this.meri, mereni: this.zmereneBody, upravy: this.upravy, prichytit: this.prichytit,
      vybrana: this.polozky.find((p) => p.id === this.vybrana) ?? null, polozky: this.polozky, chuze: !!this.chuze, zaber: this.zaber,
    }
  }

  /** Zobrazení podle URL / z konzole: viewer.nastav({ pohled: 'shora', rezim: '1NP', rez: true }) */
  nastav(o: { pohled?: Pohled; rezim?: string; rez?: boolean; popisky?: boolean; mrizka?: boolean; podklad?: boolean; cas?: string; stiny?: boolean; rozsvitit?: boolean; teren?: boolean; okoli?: boolean }) {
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
    if (o.stiny !== undefined) this.nastavStiny(o.stiny)
    if (o.rozsvitit !== undefined) this.rozsvitit(o.rozsvitit)
    if (o.pohled) this.nastavPohled(o.pohled)
  }

  // ─────────────── kamera ───────────────
  private velikost() {
    const w = this.el.clientWidth, h = this.el.clientHeight
    this.renderer.setSize(w, h)
    this.popiskyR.setSize(w, h)
    if (w && h) this.composer?.setSize(w, h)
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

  /** Přepne pohled; `plynule` = z 3D pohledu do 3D pohledu kamera doletí. */
  nastavPohled(p: Pohled, plynule = false) {
    if (this.chuze) this.nastavChuzi(false)
    const odkud = plynule && p === 'perspektiva' && this.pohled === p ? { p: this.persp.position.clone(), t: this.ovladani.target.clone() } : null
    this.let = null
    this.pohled = p
    const b = this.model?.obalka ?? new THREE.Box3(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 6, 5))
    const c = b.getCenter(new THREE.Vector3())
    const s = b.getSize(new THREE.Vector3())
    const r = Math.max(s.x, s.z, 6) * Math.max(1, Math.min(2.2, 1.25 / Math.max(0.4, this.persp.aspect))) // na výšku (telefon) z větší dálky
    const zobrazene = this.dum?.podlazi.find((x) => x.id === this.volby.rezim)
    const yPod = zobrazene ? zobrazene.uroven : 0
    this.ovladani.dispose()
    if (p === 'perspektiva') {
      this.kamera = this.persp
      this.persp.position.set(c.x - r * 1.15, yPod + r * 0.92, c.z + r * 1.75)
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
    if (odkud) {
      const cil = { p: this.persp.position.clone(), t: this.ovladani.target.clone() }
      this.persp.position.copy(odkud.p)
      this.ovladani.target.copy(odkud.t)
      this.doletni(cil.p, cil.t)
    }
    this.on.zmena?.()
  }
  // ─────────────── let kamery ───────────────
  private let: { p0: THREE.Vector3; t0: THREE.Vector3; p1: THREE.Vector3; t1: THREE.Vector3; k: number } | null = null
  private doletni(p1: THREE.Vector3, t1: THREE.Vector3) {
    this.let = { p0: this.persp.position.clone(), t0: this.ovladani.target.clone(), p1, t1, k: 0 }
  }
  private krokLetu(dt: number) {
    const l = this.let
    if (!l) return
    l.k = Math.min(1, l.k + dt / 0.8)
    const e = l.k * l.k * (3 - 2 * l.k)
    this.persp.position.lerpVectors(l.p0, l.p1, e)
    this.ovladani.target.lerpVectors(l.t0, l.t1, e)
    if (l.k === 1) this.let = null
  }
  /** Ukáže místo v modelu zblízka shora (místnost, nález rozboru); přepne na jeho podlaží. */
  ukazMisto(podlazi: string, x: number, z: number, vzdalenost = 7) {
    if (this.chuze) this.nastavChuzi(false)
    if (podlazi !== 'venku') this.nastavVolby({ rezim: podlazi, rez: true })
    if (this.pohled !== 'perspektiva') this.nastavPohled('perspektiva')
    const y = this.yPodlazi(podlazi, x, z)
    this.doletni(new THREE.Vector3(x - vzdalenost * 0.25, y + vzdalenost, z + vzdalenost * 0.62), new THREE.Vector3(x, y, z))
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
    this.on.zmena?.()
  }
  get cas() {
    return this.datum
  }
  /** Skutečné slunce podle data a hodiny; vypnuté = rovnoměrné denní světlo. */
  nastavSlunceZap(zap: boolean) {
    this.slunceZap = zap
    this.nastavSlunce()
    this.on.zmena?.()
  }
  private slunceZap = true
  private stinyZap = true
  private odrazy = 0
  private nastavSlunce(): PolohaSlunce {
    const pol = this.dum?.poloha ?? POCATECNI_POLOHA, p = polohaSlunce(this.datum, pol.lat, pol.lon)
    const b = this.model?.obalka ?? new THREE.Box3(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 6, 5))
    const c = b.getCenter(new THREE.Vector3()), r = Math.max(b.getSize(new THREE.Vector3()).length(), 15) * 0.95
    const vecer = !this.slunceZap && this.rozsviceno, o = osvetleni(vecer ? -14 : this.slunceZap ? p.vyska : 45)
    const s = this.slunceZap ? smerKeSlunci({ ...p, vyska: Math.max(p.vyska, 0.5) }, this.dum?.poloha?.azimutSeveru ?? 0) : new THREE.Vector3(-0.33, 0.8, 0.5)
    this.slunce.position.copy(c).addScaledVector(s, r * 2)
    this.slunce.target.position.copy(c)
    this.slunce.intensity = this.slunceZap ? o.slunceIntenzita : vecer ? 0 : 0.95
    this.slunce.color.copy(o.slunceBarva)
    this.slunce.castShadow = this.stinyZap && this.slunceZap && o.slunceIntenzita > 0
    const sc = this.slunce.shadow.camera
    Object.assign(sc, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 4 })
    sc.updateProjectionMatrix()
    // část rozptýleného světla dává mapa okolí (objem a odlesky); zdola teplý odraz od podlahy, ať nejsou stropy zelené
    const h = this.slunceZap || vecer ? o.oblohaIntenzita : 1.4
    this.obloha.intensity = h * 0.85
    this.obloha.color.copy(o.oblohaBarva)
    this.obloha.groundColor.copy(o.zemeBarva).lerp(TEPLA_ZEM, 0.85).multiplyScalar(this.slunceZap && p.vyska < 0 ? 0.6 : 2)
    this.odrazy = h * 0.42
    this.nastavOdrazy()
    this.renderer.toneMappingExposure = o.expozice * 1.08
    this.scena.background = o.obloha
    if (this.scena.fog) this.scena.fog.color.copy(o.obloha)
    this.obnovDrahu()
    this.obnovStromy()
    if (this.vrstvy.teplo.zap || (this.vrstvy.svetlo.zap && this.vrstvy.svetlo.zdroj !== 'svetla')) this.naplanujRozbor()
    return p
  }
  private nastavOdrazy() {
    this.scena.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (m?.isMeshStandardMaterial) m.envMapIntensity = this.odrazy
    })
  }
  polohaSlunce() {
    const pol = this.dum?.poloha ?? POCATECNI_POLOHA
    return polohaSlunce(this.datum, pol.lat, pol.lon)
  }
  nastavStiny(zap: boolean) {
    this.stinyZap = zap
    this.nastavSlunce()
    this.on.zmena?.()
  }

  // ─────────────── dráha slunce na obloze ───────────────
  nastavDrahu(zap: boolean) {
    this.drahaZap = zap
    this.obnovDrahu()
    this.on.zmena?.()
  }
  private drahaKlic = ''
  private slunceKoule: THREE.Mesh | null = null
  private obnovDrahu() {
    const ukaz = this.drahaZap && this.slunceZap && !this.chuze && this.kamera === this.persp && !!this.model && !!this.dum?.poloha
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

  // ─────────────── kvalita obrazu ───────────────
  private composer: EffectComposer | null = null
  /** Plná kvalita: měkké stínění v koutech a pod předměty, ostřejší obraz. Vypnuto = úsporný režim pro slabší počítač. */
  nastavKvalitu(zap: boolean) {
    this.renderer.setPixelRatio(zap ? Math.min(window.devicePixelRatio, 2) : 1)
    this.composer?.dispose()
    this.composer = null
    if (zap) {
      const c = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }))
      c.setPixelRatio(Math.min(this.renderer.getPixelRatio(), 1.5))
      c.addPass(new RenderPass(this.scena, this.persp))
      const ao = new Zastineni(this.scena, this.persp, 1, 1)
      ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 16, distanceFallOff: 1, screenSpaceRadius: false })
      ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 })
      c.addPass(ao)
      c.addPass(new OutputPass())
      this.composer = c
    }
    this.velikost()
    this.on.zmena?.()
  }
  get kvalita() {
    return !!this.composer
  }
  private kresli() {
    if (this.composer && this.kamera === this.persp) this.composer.render()
    else this.renderer.render(this.scena, this.kamera)
  }

  // ─────────────── svítidla ───────────────
  private svetlaG = new THREE.Group()
  private rozsviceno = false
  /** Ručně přepnutá světla (klik, klávesa E) – platí do dalšího „rozsvítit vše“. */
  private rucne = new Map<string, boolean>()
  private zdroje: { id: string; bod: THREE.Vector3; lm: number }[] = []
  sviti = (p: Polozka) => this.rucne.get(p.id ?? '') ?? this.rozsviceno
  rozsvitit(zap: boolean) {
    this.rozsviceno = zap
    this.rucne.clear()
    this.obnovSvetla()
    this.nastavSlunce()
    this.on.zmena?.()
  }
  private svitidlaZap = true
  /** Ukázat svítidla (lampy, světla u stropu); schovaná ani nesvítí. */
  nastavSvitidla(zap: boolean) {
    this.svitidlaZap = zap
    this.viditelnostNabytku()
    this.obnovSvetla()
    this.on.zmena?.()
  }
  prepniSvetlo(id: string) {
    const p = this.polozky.find((x) => x.id === id)
    if (!p) return
    this.rucne.set(id, !this.sviti(p))
    this.obnovSvetla()
    this.on.zmena?.()
  }
  get jeRozsviceno() {
    return this.rozsviceno
  }
  private obnovSvetla() {
    this.zdroje = []
    for (const o of this.nabytekG.children) {
      const it = this.polozky.find((p) => p.id === o.userData.polozka), sv = it && KATALOG[it.typ]?.svetlo
      if (!it || !sv) continue
      const zap = this.sviti(it)
      nastavZari(o, zap)
      if (!zap || !o.visible) continue
      o.updateWorldMatrix(true, false)
      this.zdroje.push({ id: it.id!, bod: new THREE.Vector3(...sv.bod).applyMatrix4(o.matrixWorld), lm: sv.lm })
    }
    if (this.zdroje.length && !this.svetlaG.children.length) for (let i = 0; i < POCET_SVETEL; i++) this.svetlaG.add(new THREE.PointLight('#ffe2bd', 0, 7, 1.8))
    if (!this.zdroje.length) this.svetlaG.clear()
    this.rozmistiSvetla()
    if (this.vrstvy.svetlo.zap && this.vrstvy.svetlo.zdroj !== 'denni') this.naplanujRozbor()
  }
  /** Skutečných zdrojů světla je jen pár – vždy u svítidel nejblíž místu, na které se díváš. */
  private rozmistiSvetla() {
    if (!this.svetlaG.children.length) return
    const k = this.chuze ? this.persp.position : this.ovladani.target
    const z = [...this.zdroje].sort((a, b) => a.bod.distanceToSquared(k) - b.bod.distanceToSquared(k))
    this.svetlaG.children.forEach((l, i) => {
      const s = z[i], svetlo = l as THREE.PointLight
      svetlo.intensity = s ? (s.lm / (4 * Math.PI)) * 0.045 : 0
      if (s) svetlo.position.copy(s.bod)
    })
  }

  // ─────────────── stromy v čase ───────────────
  /** Stáří a období stromů podle data; `rok` v datu nechá zahradu vyrůst. */
  private obnovStromy() {
    const den = Math.round((this.datum.getTime() - new Date(this.datum.getFullYear(), 0, 0).getTime()) / 864e5), t = this.datum.getFullYear() + den / 365
    for (const g of this.nabytekG.children) {
      const it = this.polozky.find((p) => p.id === g.userData.polozka), s = it && KATALOG[it.typ]?.strom
      const strom = s && stromVeSkupine(g)
      if (!it || !s || !strom) continue
      const r = this.rust(it, s, t)
      strom.visible = r.vysazen
      pozujStrom(strom, Math.round(r.vekRustu * 10) / 10, den, Math.round(r.sirka * 100) / 100, r.vysoky)
    }
  }
  private rust(it: Polozka, s: { druh: string; vek: number }, t: number) {
    const D = DRUHY_STROMU[s.druh]
    return rustStromu(D, { vysazeno: it.vysazeno ?? LETOS - Math.max(0, s.vek - D.vekVysadby), vyska0: it.vyska0 }, t)
  }
  /** Přehled stromů na zahradě: druh, stáří a co zrovna dělají. */
  prehledStromu() {
    const den = Math.round((this.datum.getTime() - new Date(this.datum.getFullYear(), 0, 0).getTime()) / 864e5), t = this.datum.getFullYear() + den / 365
    const m = new Map<string, { D: DruhStromu; veky: number[] }>()
    for (const it of this.polozky) {
      const s = KATALOG[it.typ]?.strom
      if (!s) continue
      const r = this.rust(it, s, t), z = m.get(s.druh) ?? { D: DRUHY_STROMU[s.druh], veky: [] }
      if (r.vysazen) z.veky.push(r.vek)
      m.set(s.druh, z)
    }
    return [...m.values()].map(({ D, veky }) => ({ nazev: D.nazev, latin: D.latin, pozn: D.pozn, veky: veky.sort((a, b) => a - b), ...(veky.length ? popisObdobi(D, den, veky[veky.length - 1]) : { ikona: '·', text: 'ještě není vysazený' }) }))
  }

  // ─────────────── rozvody ───────────────
  private rozvodyG = new THREE.Group()
  rozvody: Record<DruhRozvodu, boolean> = { topeni: false, voda: false, kanalizace: false, elektro: false }
  nastavRozvody(r: Partial<Record<DruhRozvodu, boolean>>) {
    Object.assign(this.rozvody, r)
    this.viditelnostRozvodu()
    this.on.zmena?.()
  }
  private viditelnostRozvodu() {
    for (const g of this.rozvodyG.children) for (const m of g.children) m.visible = this.rozvody[m.userData.rozvod as DruhRozvodu]
  }

  // ─────────────── rozbory ───────────────
  private mapyG = new THREE.Group()
  vrstvy: Vrstvy = { teplo: { zap: false, topeni: 'auto', pocasi: 'jasno' }, svetlo: { zap: false, zdroj: 'obe' }, pohyb: { zap: false, osob: 4, leto: true }, pozemek: { soukromi: false, hluk: false, stojim: false, zUlice: true, odSousedu: true } }
  vysledky: Vysledky = {}
  private casovacRozboru = 0
  nastavVrstvy(v: { [K in keyof Vrstvy]?: Partial<Vrstvy[K]> }) {
    const w = this.vrstvy
    this.vrstvy = { teplo: { ...w.teplo, ...v.teplo }, svetlo: { ...w.svetlo, ...v.svetlo }, pohyb: { ...w.pohyb, ...v.pohyb }, pozemek: { ...w.pozemek, ...v.pozemek } }
    this.naplanujRozbor(0)
    this.on.zmena?.()
  }
  private naplanujRozbor(za = 180) {
    if (this.casovacRozboru) return
    this.casovacRozboru = window.setTimeout(() => {
      this.casovacRozboru = 0
      this.spocitejRozbory()
    }, za)
  }
  /** Přepočítá zapnuté vrstvy a nakreslí je do modelu. */
  private spocitejRozbory() {
    if (!this.dum || !this.model) return
    const { teplo: T, svetlo: S, pohyb: H, pozemek: Z } = this.vrstvy, d = this.dum, teren = this.model.terenY, v: Vysledky = {}
    const pol = d.poloha ?? POCATECNI_POLOHA, az = d.poloha?.azimutSeveru ?? 0
    this.mapyG.traverse((o) => o instanceof CSS2DObject && o.element.remove()) // štítky v podskupinách se samy neuklidí
    uvolni(this.mapyG)
    const zony = T.zap || S.zap || H.zap ? zonyDomu(d, teren) : []
    if (T.zap) {
      v.teplo = teplo(zony, this.datum, (kdy) => { const p = polohaSlunce(kdy, pol.lat, pol.lon), s = smerKeSlunci(p, az); return { p, smer: [s.x, s.y, s.z] } }, T)
      mapaTepla(this.mapyG, v.teplo)
      for (const r of v.teplo.mistnosti) this.hodnota(r.zona.m.podlazi, [...teziste(r.zona.body), r.zona.y], r.zona.jmeno, `${r.teplota.toFixed(1).replace('.', ',')} °C`, r.stav)
    }
    if (S.zap) {
      v.svetlo = svetlo(zony, d, this.polozky, this.sviti, S.zdroj, this.slunceZap ? this.polohaSlunce().vyska : 45, T.pocasi === 'zatazeno')
      if (!T.zap) mapaSvetla(this.mapyG, v.svetlo)
      if (!T.zap) for (const r of v.svetlo.mistnosti) this.hodnota(r.zona.m.podlazi, [...teziste(r.zona.body), r.zona.y], r.zona.jmeno, `${Math.round(r.lx)} lx`, r.stav)
    }
    if (H.zap) {
      v.pohyb = pruchodnost(d, zony, this.polozky, teren, H.osob, H.leto)
      mapaPohybu(this.mapyG, v.pohyb)
      for (const h of v.pohyb.hrdla) this.hodnota(h.podlazi, [h.x, h.z, d.podlazi.find((p) => p.id === h.podlazi)!.uroven], '', `⚠ ${Math.round(h.sirka * 100)} cm`, 'hrdlo')
    }
    if (Z.soukromi || Z.hluk) {
      v.pozemek = pozemek(d, this.polozky, teren, Z)
      if (v.pozemek) mapaPozemku(this.mapyG, v.pozemek, teren)
    }
    this.vysledky = v
    this.viditelnostMap()
    this.aktualizujPopisky()
    this.on.zmena?.()
  }
  private hodnota(podlazi: string, [x, z, y]: [number, number, number] | number[], nadpis: string, text: string, stav: string) {
    const el = document.createElement('div')
    el.className = stav === 'hrdlo' ? 'popisek-hrdlo' : `popisek-hodnota stav-${stav}`
    el.innerHTML = `<b>${text}</b>${nadpis ? `<span>${nadpis}</span>` : ''}`
    const o = new CSS2DObject(el)
    o.position.set(x, y + 0.4, z)
    o.userData.pohyb = stav === 'hrdlo'
    this.mapyG.children.find((g) => g.userData.podlazi === podlazi)?.add(o)
  }
  /** Mapa jen na zobrazeném podlaží; u celého domu by ji stejně zakryla střecha. */
  private viditelnostMap() {
    const r = this.volby.rezim
    for (const g of this.mapyG.children) g.visible = g.userData.podlazi === 'venku' || r === 'cely' || g.userData.podlazi === r
  }
  /** Drobnosti pro ovládání: číslo a název místnosti v bodě. */
  private mistnostV(x: number, z: number, y: number) {
    const P = [...(this.dum?.podlazi ?? [])].sort((a, b) => b.uroven - a.uroven).find((p) => p.uroven <= y + 0.5)
    const m = this.dum?.mistnosti?.find((q) => q.podlazi === P?.id && uvnitr([x, z], naBody(q.obrys)))
    return m ? nazevMistnosti(m) : this.vDome(x, z) ? P?.nazev ?? '' : 'Venku'
  }

  // ─────────────── popisky, mřížka, podklad ───────────────
  nastavPopisky(p: Partial<Popisky>) {
    this.popisky = { ...this.popisky, ...p }
    this.aktualizujPopisky()
    this.on.zmena?.()
  }
  private aktualizujPopisky() {
    const { vse, mistnosti, objekty, slunce, hodnoty, pohyb } = this.popisky
    const { teplo: T, svetlo: S } = this.vrstvy, hodnotyMistnosti = hodnoty && (T.zap || S.zap) // hodnota nese i název místnosti
    this.koren.traverse((o) => {
      if (o.userData.popisek) o.visible = vse && mistnosti && !hodnotyMistnosti && o.parent?.name === this.volby.rezim // jen popisky zobrazeného patra
    })
    // CSS2D popisky nedědí viditelnost rodiče
    for (const g of this.nabytekG.children) for (const o of g.children) if (o instanceof CSS2DObject) o.visible = o.userData.lista || (vse && objekty && g.visible)
    for (const o of this.drahaG.children) if (o instanceof CSS2DObject) o.visible = vse && slunce && this.drahaG.visible
    this.mapyG.traverse((o) => {
      if (o instanceof CSS2DObject) o.visible = vse && (o.userData.pohyb ? pohyb : hodnoty) && !!o.parent?.visible
    })
  }
  nastavMrizku(zap: boolean) {
    this.mrizkaZap = zap
    this.obnovMrizku()
    this.on.zmena?.()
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
    this.on.zmena?.()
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
    // paprsek pravoúhlé kamery začíná před ořezem – co je nad ním (strop, lustr), není vidět, a nesmí jít chytit
    const od = this.kamera === this.ortho ? this.ortho.near : 0
    return this.ray.intersectObjects(objekty, true).filter((h) => h.distance >= od && this.viditelny(h.object) && !(h.object instanceof THREE.Line))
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
      this.let = null
      dolu = { x: e.clientX, y: e.clientY }
      if (this.chuze) return
      if (this.upravy && e.button === 0) {
        const id = this.polozkaPod(e)
        if (id) {
          this.vyber(id)
          const it = this.polozky.find((p) => p.id === id)!
          const y = this.yPodlazi(it.podlazi, it.x, it.z)
          const b = this.bodNaRovine(e, y)
          if (b && !it.zamceno) this.tah = { id, dx: it.x - b.x, dz: it.z - b.z, y }
          if (this.tah) {
            this.ovladani.enabled = false
            c.setPointerCapture(e.pointerId)
          }
        }
      }
    })
    c.addEventListener('pointermove', (e) => {
      if (this.tah) {
        const b = this.bodNaRovine(e, this.tah.y)
        if (b) {
          const it = this.polozky.find((p) => p.id === this.tah!.id)
          if (it) {
            const k = this.prichytit && !e.altKey ? 20 : 100 // přichytávání po 5 cm, s Altem volně po 1 cm
            it.x = Math.round((b.x + this.tah.dx) * k) / k
            it.z = Math.round((b.z + this.tah.dz) * k) / k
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
        if (it?.id && KATALOG[it.typ]?.svetlo) this.prepniSvetlo(it.id)
        this.on.info?.(`${KATALOG[it?.typ ?? '']?.nazev ?? it?.typ} – [${it?.x.toFixed(2)}, ${it?.z.toFixed(2)}]${it?.popis ? ` – ${it.popis}` : ''}`)
      } else this.on.info?.((o?.userData.info as string) ?? '')
    })
    c.addEventListener('wheel', (e) => { if (this.chuze) this.zmenZaber(Math.sign(e.deltaY) * 2) }, { passive: true })
    c.addEventListener('dblclick', (e) => {
      // dvojklik v perspektivě = přiblížit na bod
      if (this.pohled !== 'perspektiva' || this.chuze) return
      const h = this.zasahy(e, [this.koren])[0]
      if (h) this.doletni(this.persp.position.clone().lerp(h.point, 0.45), h.point)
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
      if (this.meri && e.code === 'Backspace') return this.vratBodMereni()
      if (this.upravy && this.vybrana && !e.metaKey && !e.ctrlKey) {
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
        if (this.meri) this.nastavMereni(false)
        else this.vyber(null)
      }
    })
    window.addEventListener('keyup', (e) => this.chuze?.klavesy.delete(e.code))
    window.addEventListener('blur', () => this.chuze?.klavesy.clear())
  }

  prepniDvere(id: string) {
    const d = this.dvere.get(id)
    if (d) d.cil = d.cil > 0.5 ? 0 : 1
  }
  dvereOtevrene = false
  vsechnyDvere(otevrit: boolean) {
    this.dvereOtevrene = otevrit
    for (const d of this.dvere.values()) d.cil = otevrit ? 1 : 0
    this.on.zmena?.()
  }

  // ─────────────── měření ───────────────
  nastavMereni(zap: boolean) {
    this.meri = zap
    if (zap) this.nastavUpravy(false)
    this.smazMereni()
  }
  get merim() {
    return this.meri
  }
  /** Změřené body [x, y, z] – ovládání z nich ukazuje souřadnice a délky. */
  get zmereneBody() {
    return this.body.map((b) => b.toArray() as [number, number, number])
  }
  smazMereni() {
    this.body = []
    this.nakresliMereni()
  }
  vratBodMereni() {
    this.body.pop()
    this.nakresliMereni()
  }
  /** Přepíše souřadnici změřeného bodu (osa 0 = x, 1 = y, 2 = z). */
  upravBodMereni(i: number, osa: 0 | 1 | 2, hodnota: number) {
    this.body[i]?.setComponent(osa, hodnota)
    this.nakresliMereni()
  }
  private klikMereni(e: PointerEvent) {
    const p = this.zasahy(e, [this.koren, this.nabytekG, this.stavbyG])[0]?.point.clone() ?? (this.pohled === 'shora' ? this.bodNaRovine(e, this.body[0]?.y ?? 0) : null)
    if (!p) return
    const a = this.body[this.body.length - 1]
    if (this.pohled === 'shora' && a) p.y = a.y // v půdorysu měříme ve vodorovné rovině
    if (e.shiftKey && a) {
      // Shift = jen ve směru osy
      const d = p.clone().sub(a), ax = Math.abs(d.x), ay = Math.abs(d.y), az = Math.abs(d.z)
      p.copy(a).add(ax >= ay && ax >= az ? new THREE.Vector3(d.x, 0, 0) : ay >= az ? new THREE.Vector3(0, d.y, 0) : new THREE.Vector3(0, 0, d.z))
    }
    this.body.push(p)
    this.nakresliMereni()
  }
  private nakresliMereni() {
    uvolni(this.mereniG)
    const oranz = '#ff5a1f'
    this.body.forEach((b, i) => {
      const bod = new THREE.Mesh(new THREE.SphereGeometry(0.035), new THREE.MeshBasicMaterial({ color: oranz, depthTest: false, transparent: true }))
      bod.position.copy(b)
      bod.renderOrder = 20
      this.mereniG.add(bod)
      const a = this.body[i - 1]
      if (!a) return
      const cara = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: oranz, depthTest: false, transparent: true }))
      cara.renderOrder = 20
      const el = document.createElement('div')
      el.className = 'stitek-mereni'
      el.textContent = `${a.distanceTo(b).toFixed(3).replace('.', ',')} m`
      const o = new CSS2DObject(el)
      o.position.copy(a).add(b).multiplyScalar(0.5)
      this.mereniG.add(cara, o)
    })
    this.on.zmena?.()
  }

  // ─────────────── procházka ───────────────
  /** Procházka: start z panáčka, v bodě [x, z] zobrazeného podlaží, jinak uprostřed jeho největší místnosti. */
  nastavChuzi(zap: boolean, start?: [number, number] | MistoChuze, smerSt?: number) {
    const P = this.dum?.podlazi ?? []
    if (zap && !this.chuze) {
      const pod = P.find((p) => p.id === this.volby.rezim) ?? [...P].sort((a, b) => Math.abs(a.uroven) - Math.abs(b.uroven))[0]
      let misto: MistoChuze
      if (start && !Array.isArray(start)) misto = start
      else {
        let [x, z] = start ?? [this.ovladani.target.x, this.ovladani.target.z]
        const m = !start && (this.dum?.mistnosti ?? []).filter((r) => r.podlazi === pod?.id).map((r) => naBody(r.obrys)).sort((a, b) => plocha(b) - plocha(a))[0]
        if (m) [x, z] = teziste(m)
        misto = { x, z, y: this.vDome(x, z) ? pod?.uroven ?? 0 : this.model?.terenY(x, z) ?? 0, yaw: 0 }
        misto.yaw = smerSt === undefined ? this.nejdelsiVyhled(misto) : (-smerSt * Math.PI) / 180
      }
      // při procházce celý dům (stropy, schody nahoru) a bez řezu
      if (this.volby.rez || this.volby.rezim !== 'cely') this.nastavVolby({ rez: false, rezim: 'cely' })
      this.vyber(null)
      this.let = null
      this.pohled = 'perspektiva'
      this.kamera = this.persp
      this.persp.fov = this.zaber
      this.persp.updateProjectionMatrix()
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
      this.persp.fov = ZABER
      this.persp.updateProjectionMatrix()
      this.nastavPohled('perspektiva')
      if (!this.vDome(pos.x, pos.z) && pos.distanceTo(this.ovladani.target) > 30) {
        // daleko od domu zůstat, kde procházka skončila
        this.ovladani.target.set(pos.x, pos.y + 1, pos.z)
        this.persp.position.set(pos.x + Math.sin(yaw) * 18, pos.y + 11, pos.z + Math.cos(yaw) * 18)
        this.ovladani.update()
      }
    }
    this.obnovDrahu()
    this.on.chuze?.(!!this.chuze)
    this.on.zmena?.()
  }
  /** Kam se z místa dívat, aby člověk nestál čelem ke zdi: nejdál dohlédne. */
  private nejdelsiVyhled({ x, y, z }: MistoChuze) {
    const vzd = Array.from({ length: 16 }, (_, i) => {
      const yaw = (i / 16) * Math.PI * 2
      this.ray.set(new THREE.Vector3(x, y + 1.5, z), new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)))
      return { yaw, d: this.ray.intersectObjects([this.koren, this.nabytekG], true)[0]?.distance ?? 12 }
    })
    return vzd.reduce((a, b) => (b.d > a.d ? b : a)).yaw
  }
  /** Šíře záběru při procházce (stupně). */
  private zaber = 70
  /** Pustí myš zachycenou při procházce, aby šlo klikat do ovládání. */
  uvolniMys() {
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock()
  }
  get zaberChuze() {
    return this.zaber
  }
  zmenZaber(o: number) {
    this.zaber = Math.max(40, Math.min(100, this.zaber + o))
    if (!this.chuze) return
    this.persp.fov = this.zaber
    this.persp.updateProjectionMatrix()
    this.on.zmena?.()
  }
  /** Kde se teď prochází (místnost, podlaží nebo venku). */
  get mistoChuze() {
    return this.chuze ? this.mistnostV(this.chuze.pos.x, this.chuze.pos.z, this.chuze.pos.y) : ''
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
  /** Dveře nebo svítidlo pod zaměřovačem do 3 m. */
  private cilVpredu(): { dvere?: string; svetlo?: string } | null {
    this.ray.setFromCamera(new THREE.Vector2(0, 0), this.persp)
    this.ray.far = 3
    const h = this.ray.intersectObjects([this.koren, this.nabytekG], true).find((x) => this.viditelny(x.object) && !(x.object instanceof THREE.Line))
    this.ray.far = Infinity
    if (!h) return null
    if (h.object.userData.dvereId) return { dvere: h.object.userData.dvereId }
    let o: THREE.Object3D | null = h.object
    while (o && !o.userData.polozka) o = o.parent
    const it = o && this.polozky.find((p) => p.id === o!.userData.polozka)
    return it && KATALOG[it.typ]?.svetlo ? { svetlo: it.id } : null
  }
  private pouzij() {
    const c = this.cilVpredu()
    if (c?.dvere) this.prepniDvere(c.dvere)
    if (c?.svetlo) this.prepniSvetlo(c.svetlo)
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
    this.ulozeno = JSON.stringify(this.polozky)
    this.postavNabytek()
    this.spocitejRozbory()
    this.on.zmena?.()
  }
  get nabytek() {
    return this.polozky
  }
  private yPodlazi(podlazi: string, x: number, z: number) {
    if (podlazi === 'venku') {
      // terasa a jiné plochy s danou výškou: předměty stojí na nich, ne na terénu pod nimi
      const plocha = this.dum?.plochy?.find((p) => p.y !== undefined && uvnitr([x, z], naBody(p.obrys)))
      return plocha?.y ?? this.model?.terenY(x, z) ?? 0
    }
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
      const g = postavPolozku(it.typ, { seed: it.seed ?? semeno(it.id ?? it.typ), strop: pd ? pd.vyska - (pd.strop ?? 0.3) : undefined })
      if (!g) continue
      const obal = new THREE.Group()
      obal.add(g)
      obal.userData.polozka = it.id
      obal.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = !((o as THREE.Mesh).material as THREE.Material).transparent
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
    this.obnovStromy()
    this.obnovSvetla()
    this.nastavOdrazy()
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
      o.visible = (!z || it?.podlazi === 'venku' || (!!p && p.uroven <= z.uroven + 1e-6)) && (this.svitidlaZap || !KATALOG[it?.typ ?? '']?.svetlo)
      for (const l of o.children) if (l instanceof CSS2DObject) l.visible = l.userData.lista ? o.visible : this.popisky.vse && this.popisky.objekty && o.visible
    }
  }
  nastavUpravy(zap: boolean) {
    this.upravy = zap
    if (zap && this.meri) this.nastavMereni(false)
    if (!zap) this.vyber(null)
    this.on.zmena?.()
  }
  get upravuje() {
    return this.upravy
  }
  private prichytit = true
  /** Přichytávání při tažení po 5 cm (jinak po 1 cm). */
  nastavPrichytit(zap: boolean) {
    this.prichytit = zap
    this.on.zmena?.()
  }
  odemkniVse() {
    for (const p of this.polozky) delete p.zamceno
    this.obnovVyber()
    this.ulozNabytek()
  }
  /** Nastaví přesnou polohu nebo natočení vybraného kusu. */
  upravVybranou(z: Partial<Pick<Polozka, 'x' | 'z' | 'rot'>>) {
    this.zmenVybranou((p) => Object.assign(p, z))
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
    this.on.zmena?.()
  }
  private listaVyberu: CSS2DObject | null = null
  /** Obrys vybraného kusu a lišta s tlačítky nad ním. */
  private obnovVyber() {
    if (this.obrysVyberu) {
      this.scena.remove(this.obrysVyberu)
      this.obrysVyberu.geometry.dispose()
      this.obrysVyberu = null
    }
    this.listaVyberu?.element.remove()
    this.listaVyberu?.removeFromParent()
    this.listaVyberu = null
    const o = this.nabytekG.children.find((c) => c.userData.polozka === this.vybrana), it = this.polozky.find((p) => p.id === this.vybrana)
    if (!o || !it) return
    this.obrysVyberu = new THREE.BoxHelper(o, it.zamceno ? '#9aa39e' : '#ff8c00')
    this.scena.add(this.obrysVyberu)
    const el = document.createElement('div'), t = KATALOG[it.typ]
    el.className = `lista-vyberu${it.zamceno ? ' zamceno' : ''}`
    el.innerHTML = `<b>${it.popis ?? t?.nazev ?? it.typ}</b><i>${it.rot ?? 0}°</i>${it.zamceno ? '' : '<button data-a="l" title="Otočit doleva (Q = o 15°)">↺</button><button data-a="p" title="Otočit doprava (R)">↻</button><button data-a="d" title="Kopie (⌘/Ctrl D)">⧉</button>'}<button data-a="z" title="${it.zamceno ? 'Odemknout' : 'Zamknout na místě'}">${it.zamceno ? '🔒' : '🔓'}</button>${it.zamceno ? '' : '<button data-a="x" class="smaz" title="Smazat (Del)">🗑</button>'}`
    el.addEventListener('pointerdown', (e) => e.stopPropagation())
    el.addEventListener('click', (e) => {
      const a = (e.target as HTMLElement).closest<HTMLElement>('[data-a]')?.dataset.a
      const akce: Record<string, () => void> = { l: () => this.otocVybranou(-90), p: () => this.otocVybranou(90), d: () => this.duplikujVybranou(), z: () => this.zamkniVybranou(), x: () => this.smazVybranou() }
      if (a) akce[a]?.()
    })
    this.listaVyberu = new CSS2DObject(el)
    this.listaVyberu.userData.lista = true
    this.listaVyberu.position.y = Math.min(3, new THREE.Box3().setFromObject(o).max.y - o.position.y) + 0.35
    o.add(this.listaVyberu)
  }
  zamkniVybranou() {
    const it = this.polozky.find((p) => p.id === this.vybrana)
    if (!it) return
    if (it.zamceno) delete it.zamceno
    else it.zamceno = true
    this.obnovVyber()
    this.on.vyber?.(it)
    this.ulozNabytek()
  }
  private zmenVybranou(f: (p: Polozka) => void) {
    const it = this.polozky.find((p) => p.id === this.vybrana)
    if (!it) return
    if (it.zamceno) return this.on.hlaska?.('Kus je zamčený – odemkněte ho zámkem v liště nad ním.')
    f(it)
    this.umistiPolozku(it)
    this.obnovVyber()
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
    if (this.polozky.find((p) => p.id === this.vybrana)?.zamceno) return this.on.hlaska?.('Kus je zamčený – nejdřív ho odemkněte.')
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
    const it: Polozka = { ...p, zamceno: undefined, id, x: p.x ?? Math.round(t.x * 100) / 100, z: p.z ?? Math.round(t.z * 100) / 100 }
    this.polozky.push(it)
    this.postavNabytek()
    this.vyber(id)
    this.ulozNabytek()
  }
  // historie rozmístění (zpět / znovu) – celé snímky, kusů jsou desítky
  private ulozeno = '[]'
  private minule: string[] = []
  private pristi: string[] = []
  private ulozNabytek() {
    const ted = JSON.stringify(this.polozky)
    if (ted === this.ulozeno) return
    this.minule.push(this.ulozeno)
    if (this.minule.length > 200) this.minule.shift()
    this.pristi = []
    this.ulozeno = ted
    this.poZmeneNabytku()
  }
  private poZmeneNabytku() {
    this.on.nabytekZmenen?.(this.polozky)
    if (this.vrstvy.pohyb.zap || this.vrstvy.svetlo.zap || this.vrstvy.pozemek.soukromi) this.naplanujRozbor()
    this.obnovSvetla()
    this.on.zmena?.()
  }
  private vratStav(z: string[], kam: string[]) {
    const s = z.pop()
    if (s === undefined) return false
    kam.push(this.ulozeno)
    this.ulozeno = s
    this.polozky = JSON.parse(s)
    if (!this.polozky.some((p) => p.id === this.vybrana)) this.vyber(null)
    this.postavNabytek()
    this.poZmeneNabytku()
    return true
  }
  zpet() {
    return this.vratStav(this.minule, this.pristi)
  }
  znovu() {
    return this.vratStav(this.pristi, this.minule)
  }
  get muzeZpet() {
    return this.minule.length > 0
  }
  get muzeZnovu() {
    return this.pristi.length > 0
  }
  /** Nahradí celé rozmístění (varianta návrhu); jde vrátit krokem zpět. */
  nahradNabytek(list: Polozka[]) {
    this.polozky = structuredClone(list)
    this.vyber(null)
    this.postavNabytek()
    this.ulozNabytek()
  }

  // ─────────────── kompas a smyčka ───────────────
  nastavKompas(el: HTMLElement | null) {
    this.kompasEl = el
  }
  private pocitadlo = 0
  private snimek() {
    const dt = Math.min(0.05, this.hodiny.getDelta())
    if (this.chuze) {
      this.chuze.krok(dt)
      const c = this.cilVpredu()
      this.on.cilChuze?.(c?.dvere ? 'E = dveře' : c?.svetlo ? 'E = světlo' : '', document.pointerLockElement === this.renderer.domElement)
    } else {
      this.krokLetu(dt)
      this.ovladani.update()
    }
    if (this.svetlaG.children.length && ++this.pocitadlo % 20 === 0) this.rozmistiSvetla()
    if (this.kamera === this.persp) {
      const odstup = this.vyska.snimek(this.krajina, !!this.chuze)
      // mlha jen na obzoru: začíná až za domem, i když je kamera hodně oddálená
      if (this.scena.fog && this.krajina) Object.assign(this.scena.fog, { near: 300 + odstup, far: 14000 + odstup })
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
      this.kompasEl.style.setProperty('--sever', `${(-uhel * 180) / Math.PI}deg`)
    }
    this.kresli()
    this.popiskyR.render(this.scena, this.kamera)
  }

  /** PNG aktuálního pohledu (pro uložení obrázku). */
  snimekPng() {
    this.kresli()
    return this.renderer.domElement.toDataURL('image/png')
  }
}

/** Kolik svítidel svítí doopravdy (víc by zpomalovalo). */
const POCET_SVETEL = 10
const semeno = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7) + 1

/** Stínění v koutech bez průhledných ploch (sklo, listí) – jinak by kreslily stín jako plné desky. */
class Zastineni extends GTAOPass {
  overrideVisibility() {
    const cache = (this as unknown as { _visibilityCache: Map<THREE.Object3D, boolean> })._visibilityCache
    this.scene.traverse((o) => {
      cache.set(o, o.visible)
      const m = (o as THREE.Mesh).material as THREE.Material | undefined
      if ((o as THREE.Points).isPoints || (o as THREE.Line).isLine || (m && !Array.isArray(m) && (m.transparent || m.alphaTest > 0 || !m.visible))) o.visible = false
    })
  }
}

/** Zhasnuté svítidlo má stejné materiály bez záře, rozsvícené s výraznější. */
const zare = new Map<THREE.Material, [THREE.Material, THREE.Material]>()
function nastavZari(o: THREE.Object3D, zap: boolean) {
  o.traverse((x) => {
    const me = x as THREE.Mesh
    if (!me.isMesh) return
    const puvodni = (me.userData.puvodni ??= me.material) as THREE.MeshStandardMaterial
    if (!puvodni.emissive || puvodni.emissive.getHex() === 0) return
    if (!zare.has(puvodni)) {
      const tma = puvodni.clone(), sviti = puvodni.clone()
      tma.emissiveIntensity = 0
      sviti.emissiveIntensity = puvodni.emissiveIntensity * 2.2
      zare.set(puvodni, [tma, sviti])
    }
    me.material = zare.get(puvodni)![zap ? 1 : 0]
  })
}
