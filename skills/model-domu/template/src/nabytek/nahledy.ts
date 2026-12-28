// Náhledové obrázky objektů z katalogu (pro galerii při přidávání). Vykreslují se postupně do malé
// skryté kanvy – několik za snímek, aby se nezasekl hlavní pohled – a pamatují se po dobu běhu stránky.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { KATALOG, postavPolozku } from './katalog'
import { pozujStrom, stromVeSkupine } from './druhy'

const VEL = 192
const hotove = new Map<string, string>()
const cekajici = new Map<string, ((url: string) => void)[]>()
const fronta: string[] = []
let bezi = false
let r: { renderer: THREE.WebGLRenderer; scena: THREE.Scene; kamera: THREE.PerspectiveCamera } | null = null

/** Už hotový náhled (data URL) – bez čekání. */
export const hotovyNahled = (typ: string) => hotove.get(typ)

/** Náhled objektu daného typu jako data URL (prázdný řetězec, když se nepovede). */
export function nahled(typ: string): Promise<string> {
  const h = hotove.get(typ)
  if (h !== undefined) return Promise.resolve(h)
  return new Promise((res) => {
    const c = cekajici.get(typ)
    if (c) c.push(res)
    else {
      cekajici.set(typ, [res])
      fronta.push(typ)
      if (!bezi) {
        bezi = true
        requestAnimationFrame(krok)
      }
    }
  })
}

function krok() {
  const t0 = performance.now()
  while (fronta.length && performance.now() - t0 < 14) {
    const typ = fronta.shift()!
    let url = ''
    try {
      url = vykresli(typ)
    } catch {
      url = ''
    }
    hotove.set(typ, url)
    cekajici.get(typ)?.forEach((f) => f(url))
    cekajici.delete(typ)
  }
  if (fronta.length) requestAnimationFrame(krok)
  else bezi = false
}

function priprav() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.setSize(VEL, VEL)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.1
  const scena = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  pmrem.dispose()
  scena.add(new THREE.HemisphereLight('#f4f8ff', '#8d8a7c', 1.1))
  const sl = new THREE.DirectionalLight('#fff4e0', 1.9)
  sl.position.set(3, 6, 4)
  scena.add(sl)
  const kamera = new THREE.PerspectiveCamera(28, 1, 0.01, 500)
  return { renderer, scena, kamera }
}

function vykresli(typ: string) {
  r ??= priprav()
  const { renderer, scena, kamera } = r
  const g = postavPolozku(typ, { strop: 2.5, seed: 7 })
  if (!g) return ''
  const strom = KATALOG[typ].strom, s = strom && stromVeSkupine(g)
  if (s) pozujStrom(s, strom!.vek, 185)
  scena.add(g)
  g.updateMatrixWorld(true)
  // obálka viditelných částí
  const box = new THREE.Box3()
  g.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.geometry || !o.visible || (m.material as THREE.Material).visible === false) return
    box.union(new THREE.Box3().setFromObject(o))
  })
  let url = ''
  if (!box.isEmpty()) {
    const stred = box.getCenter(new THREE.Vector3())
    const koule = box.getBoundingSphere(new THREE.Sphere())
    const smer = new THREE.Vector3(0.8, 0.62, 1).normalize()
    const vzd = koule.radius / Math.sin(((kamera.fov / 2) * Math.PI) / 180)
    kamera.position.copy(stred).addScaledVector(smer, vzd)
    kamera.near = Math.max(0.005, vzd - koule.radius * 1.5)
    kamera.far = vzd + koule.radius * 2
    kamera.updateProjectionMatrix()
    kamera.lookAt(stred)
    renderer.setClearColor(0x000000, 0)
    renderer.render(scena, kamera)
    url = renderer.domElement.toDataURL('image/webp', 0.86)
  }
  scena.remove(g)
  g.traverse((o) => {
    const m = o as THREE.Mesh
    // sdílené geometrie (listy, stébla…) jsou u instancí – ty nechat
    if (m.geometry && !(o as THREE.InstancedMesh).isInstancedMesh) m.geometry.dispose()
  })
  return url
}
