// Spojuje model (src/engine/), data domu (src/dum/dum.ts) a ovládání (src/ui/).
import './styles.css'
import type { Dum, DruhRozvodu, Polozka } from './engine/typy'
import { Prohlizec, type Pohled, type Popisky } from './engine/viewer'
import type { ZdrojSvetla } from './engine/rozbory'
import { KATALOG } from './nabytek/katalog'
import { DUM } from './dum/dum'
import { prekresli, t } from './ui/morf'
import { DOTYK, M, U, VYVOJ, nacti, podlaziVzestupne, prepniOtevrene, uloz, type Panel, type Zalozka } from './ui/stav'
import { PANACEK } from './ui/prvky'
import { denVRoce, minuty, ROK_MAX, ROK_MIN } from './ui/cas'
import { hlidejNahledy, otevriGalerii } from './ui/galerie'
import { ulozVarianty, varianty } from './ui/ovladani'
import { ovladani } from './ui/lista'

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T
const ui = $('#ui')
M.dum = DUM

// ─────────────── překreslení ───────────────
let ceka = 0
const obnov = () => {
  ceka ||= requestAnimationFrame(() => {
    ceka = 0
    prekresli(ui, ovladani())
    nahledy()
  })
}
const nahledy = hlidejNahledy(ui, obnov)

let casHlasky = 0
function hlaska(text: string, ms = 3500) {
  U.hlaska = text
  clearTimeout(casHlasky)
  if (text) casHlasky = window.setTimeout(() => hlaska(''), ms)
  obnov()
}

// ─────────────── model ───────────────
const v = new Prohlizec($('#scena'), {
  zmena: obnov,
  hlaska,
  info: (text) => hlaska(text, 5000),
  souradnice: (text) => {
    U.souradnice = text
    const el = ui.querySelector('.souradnice') // bez překreslování celého ovládání při každém pohybu myši
    if (el) el.textContent = v.stav.pohled === 'shora' || v.stav.mrizka ? text : ''
  },
  nabytekZmenen: ulozNabytek,
  chuze: (zap) => {
    for (const id of ['#zamerovac', '#chuze-info']) $(id).hidden = !zap || (DOTYK && id === '#chuze-info')
    $('#joystick').hidden = !zap || !DOTYK
    if (zap) {
      U.panel = U.galerie = null
      if (v.stav.meri) v.nastavMereni(false)
      if (v.stav.upravy) v.nastavUpravy(false)
      infoChuze()
    }
  },
  cilChuze: (text, zachyceno) => {
    const z = $('#zamerovac'), i = z.firstElementChild!
    if (i.textContent !== text) i.textContent = text
    z.classList.toggle('akce', !!text)
    z.classList.toggle('zachyceno', zachyceno)
    const m = $('#chuze-info .chuze-misto'), kde = `🚶 ${v.mistoChuze}`
    if (m && m.textContent !== kde) m.textContent = kde
  },
  okoli: (o) => {
    $('#zdroj').textContent = `Okolí ${o.zdroj}`
    $('#zdroj').hidden = !v.stav.volby.okoli
    const a = M.dum.poloha?.azimutSeveru ?? 0, d = Math.abs(((a - o.azimut + 540) % 360) - 180)
    if (d > 1) console.warn(`Okolí je natočené na azimut ${o.azimut}°, v dum.ts je ${a}° – oprav poloha.azimutSeveru, nebo spusť znovu npm run okoli.`)
    obnov()
  },
})
M.v = v
;(window as unknown as { model: Prohlizec }).model = v // pro ovládání z konzole / automatizace

function infoChuze() {
  $('#chuze-info').classList.toggle('sbalene', !U.tipyChuze)
  prekresli($('#chuze-info'), `<span class="chuze-misto">🚶 ${t(v.mistoChuze)}</span>${U.tipyChuze ? '<span class="chuze-tipy"><kbd>klik</kbd> rozhlížení <kbd>WASD</kbd> chůze <kbd>E</kbd> otevřít <kbd>Tab</kbd> vrstvy <kbd>Esc</kbd><kbd>Esc</kbd> konec</span>' : ''}<span class="chuze-fov" title="Šíře záběru (i kolečkem myši)"><button class="chip-btn" data-a="zaber" data-v="-10" aria-label="Užší záběr">−</button><span>${v.zaberChuze}°</span><button class="chip-btn" data-a="zaber" data-v="10" aria-label="Širší záběr">+</button></span><button class="chip-btn" data-a="tipyChuze" title="${U.tipyChuze ? 'Skrýt tipy' : 'Ukázat tipy'}">${U.tipyChuze ? '×' : '?'}</button>`)
}

// ─────────────── nastavení, která si ovládání pamatuje ───────────────
const zmenPopisky = (z: Partial<Popisky>, zapsat = true) => {
  v.nastavPopisky(z)
  if (zapsat) uloz('popisky', v.stav.popisky)
}
/** Druh popisků přepnout; při vypnutých všech se tím popisky zapnou a zvolený druh se ukáže. */
const prepniPopisek = (k: Exclude<keyof Popisky, 'vse'>) => zmenPopisky({ vse: true, [k]: v.stav.popisky.vse ? !v.stav.popisky[k] : true })

function zvolPodlazi(id: string) {
  if (v.prochazi) v.nastavChuzi(false)
  v.nastavVolby({ rezim: id, rez: id !== 'cely' && v.stav.pohled !== 'perspektiva' ? true : v.stav.volby.rez || (id !== 'cely' && v.stav.volby.rezim === 'cely') })
  if (id === 'cely') v.nastavVolby({ rez: false })
  if (v.stav.podklad) v.nastavPodklad(true)
  zapisUrl()
}
function zvolPohled(p: Pohled) {
  v.nastavPohled(p, true)
  zapisUrl()
}
function prepniRez(zap: boolean) {
  if (zap && v.stav.volby.rezim === 'cely') hlaska('Řez jde ukázat jen u jednoho podlaží – zvolte ho dole vpravo.')
  else v.nastavVolby({ rez: zap })
  zapisUrl()
}

// ─────────────── čas a přehrávání ───────────────
const posun = (f: (d: Date) => void) => {
  const d = new Date(v.cas)
  f(d)
  if (d.getFullYear() >= ROK_MIN && d.getFullYear() <= ROK_MAX) v.nastavCas(d)
}
let posledni = 0, zlomek = 0
function hraj(ted: number) {
  if (!U.prehrava) return
  const dt = Math.min(100, ted - posledni) / 1000
  posledni = ted
  // den za 16 s, rok za 24 s, další rok každé 0,8 s
  zlomek += dt * { den: 90, rok: 15, roky: 1.25 }[U.prehrava]
  const o = Math.floor(zlomek)
  if (o) {
    zlomek -= o
    const d = new Date(v.cas)
    if (U.prehrava === 'den') d.setHours(0, (minuty(d) + o) % 1440)
    if (U.prehrava === 'rok') d.setMonth(0, ((denVRoce(d) - 1 + o) % 365) + 1)
    if (U.prehrava === 'roky') d.setFullYear(d.getFullYear() >= ROK_MAX ? ROK_MIN + 2 : d.getFullYear() + o)
    v.nastavCas(d)
  }
  requestAnimationFrame(hraj)
}
function prehraj(co: typeof U.prehrava) {
  const bezelo = U.prehrava
  U.prehrava = bezelo === co ? null : co
  if (U.prehrava && !v.stav.slunce) v.nastavSlunceZap(true)
  zlomek = 0
  posledni = performance.now()
  if (U.prehrava && !bezelo) requestAnimationFrame(hraj)
  obnov()
}

// ─────────────── akce tlačítek (data-a, data-v) ───────────────
const zap = (h?: string, ted = false) => (h === undefined ? !ted : h === '1')
function prepniPanel(p: Panel | null) {
  U.panel = U.panel === p ? null : p
  U.potvrdit = ''
  obnov()
}
const stahni = (url: string, nazev: string) => {
  const a = document.createElement('a')
  a.href = url
  a.download = nazev
  a.click()
}
const w = () => v.stav.vrstvy
const AKCE: Record<string, (h?: string) => void> = {
  panel: (h) => prepniPanel(h as Panel),
  zalozka: (h) => (uloz('zalozka', (U.zalozka = h as Zalozka)), obnov()),
  rozbal: (h) => (prepniOtevrene(h!), obnov()),
  potvrd: (h) => ((U.potvrdit = h!), obnov()),
  napoveda: () => ((U.napoveda = !U.napoveda), obnov()),
  // pohled
  podlazi: (h) => zvolPodlazi(h!),
  pohled: (h) => zvolPohled(h as Pohled),
  sever: () => v.natocNaSever(),
  misto: (h) => {
    const [p, x, z, d] = h!.split('|')
    v.ukazMisto(p, Number(x), Number(z), d ? Number(d) : undefined)
  },
  rez: () => prepniRez(!v.stav.volby.rez),
  teren: (h) => v.nastavVolby({ teren: zap(h, v.stav.volby.teren) }),
  okoli: (h) => (v.nastavVolby({ okoli: zap(h, v.stav.volby.okoli) }), ($('#zdroj').hidden = !v.maOkoli || !v.stav.volby.okoli)),
  mrizka: (h) => v.nastavMrizku(zap(h, v.stav.mrizka)),
  podklad: (h) => v.nastavPodklad(zap(h, v.stav.podklad)),
  dvere: (h) => v.vsechnyDvere(zap(h, v.stav.dvere)),
  obrazek: () => stahni(v.snimekPng(), `${M.dum.nazev} – ${v.aktualniPohled}.png`),
  uspora: () => (v.nastavKvalitu(!v.kvalita), uloz('kvalita', v.kvalita)),
  // čas
  minuty: (h) => posun((d) => d.setHours(0, Number(h))),
  ted: () => (v.nastavSlunceZap(true), v.nastavCas(new Date())),
  prehraj: (h) => prehraj(h as 'den'),
  slunce: (h) => (v.nastavSlunceZap(zap(h, v.stav.slunce)), !v.stav.slunce && U.prehrava && prehraj(U.prehrava)),
  stiny: (h) => v.nastavStiny(zap(h, v.stav.stiny)),
  // vrstvy
  popisky: (h) => zmenPopisky({ vse: zap(h, v.stav.popisky.vse) }),
  popisek: (h) => prepniPopisek(h as 'mistnosti'),
  popisekSlunce: () => prepniPopisek('slunce'),
  teplo: (h) => v.nastavVrstvy({ teplo: { zap: zap(h, w().teplo.zap) } }),
  topeni: (h) => v.nastavVrstvy({ teplo: { topeni: h as 'auto' } }),
  pocasi: (h) => v.nastavVrstvy({ teplo: { pocasi: h as 'jasno' } }),
  svetlo: (h) => v.nastavVrstvy({ svetlo: { zap: zap(h, w().svetlo.zap) } }),
  zdrojSvetla: (h) => v.nastavVrstvy({ svetlo: { zdroj: h as ZdrojSvetla } }),
  soukromi: (h) => v.nastavVrstvy({ pozemek: { soukromi: zap(h, w().pozemek.soukromi) } }),
  hluk: (h) => v.nastavVrstvy({ pozemek: { hluk: zap(h, w().pozemek.hluk) } }),
  oci: (h) => v.nastavVrstvy({ pozemek: { stojim: h === '1' } }),
  zUlice: () => v.nastavVrstvy({ pozemek: { zUlice: !w().pozemek.zUlice } }),
  odSousedu: () => v.nastavVrstvy({ pozemek: { odSousedu: !w().pozemek.odSousedu } }),
  pohyb: (h) => v.nastavVrstvy({ pohyb: { zap: zap(h, w().pohyb.zap) } }),
  leto: (h) => v.nastavVrstvy({ pohyb: { leto: h === '1' } }),
  rozvod: (h) => v.nastavRozvody({ [h as DruhRozvodu]: !v.stav.rozvody[h as DruhRozvodu] }),
  svitidla: () => v.nastavSvitidla(!v.stav.svitidla),
  rozsvitit: () => v.rozsvitit(!v.stav.rozsviceno),
  // procházka
  chuze: (h) => v.nastavChuzi(zap(h, v.prochazi)),
  zaber: (h) => (v.zmenZaber(Number(h)), infoChuze()),
  tipyChuze: () => (uloz('tipy-chuze', (U.tipyChuze = !U.tipyChuze)), infoChuze()),
  // měření
  meri: (h) => v.nastavMereni(zap(h, v.stav.meri)),
  smazMereni: () => v.smazMereni(),
  bodyMereni: () => ((U.bodyMereni = !U.bodyMereni), obnov()),
  // úpravy
  upravy: (h) => {
    v.nastavUpravy(zap(h, v.stav.upravy))
    if (!v.stav.upravy) U.galerie = null
    else hlaska('Klikněte na kus v modelu a přetáhněte ho. Další přidáte z katalogu vedle tužky.')
  },
  galerie: () => {
    if (U.galerie) U.galerie = null
    else {
      if (!v.stav.upravy) v.nastavUpravy(true)
      otevriGalerii()
      U.hlaska = ''
      if (matchMedia('(max-width: 640px)').matches) U.panel = null
    }
    U.potvrdit = ''
    obnov()
    if (U.galerie && !DOTYK) requestAnimationFrame(() => ui.querySelector<HTMLInputElement>('.galerie-head input')?.focus())
  },
  skupina: (h) => (Object.assign(U.galerie!, { skupina: h || null, hledat: '' }), obnov()),
  typ: (h) => ((U.galerie!.typ = h!), obnov()),
  nastaveniUprav: () => ((U.galerie!.nastaveni = !U.galerie!.nastaveni), obnov()),
  pridej: () => {
    const { typ, kam } = U.galerie!, podlazi = KATALOG[typ].venku ? 'venku' : kam
    if (podlazi !== 'venku' && v.stav.volby.rezim !== podlazi) zvolPodlazi(podlazi)
    U.galerie = null
    v.pridej({ typ, podlazi, rot: 0 })
    hlaska(`${KATALOG[typ].nazev}: přidáno doprostřed pohledu, teď to přetáhněte na místo.`)
  },
  prichytit: (h) => v.nastavPrichytit(zap(h, v.stav.prichytit)),
  odemkni: () => v.odemkniVse(),
  vychozi: () => {
    U.potvrdit = ''
    v.nahradNabytek(sId(M.dum.nabytek ?? []))
    hlaska('Původní rozmístění je zpátky. Krok zpět vrátí vaše úpravy.')
  },
  zpet: () => v.zpet(),
  znovu: () => v.znovu(),
  varianta: (h) => v.nahradNabytek(varianty()[Number(h)].nabytek),
  smazVariantu: (h) => ((U.potvrdit = ''), ulozVarianty(varianty().filter((_, i) => i !== Number(h))), obnov()),
  stahnout: () => stahni(URL.createObjectURL(new Blob([JSON.stringify(v.nabytek, null, 1)], { type: 'application/json' })), 'nabytek.json'),
}
/** Posuvníky a políčka (data-i). */
const VSTUPY: Record<string, (h: string, v?: string) => void> = {
  minuty: (h) => (v.stav.slunce || v.nastavSlunceZap(true), AKCE.minuty(h)),
  den: (h) => posun((d) => d.setMonth(0, Number(h))),
  rok: (h) => posun((d) => d.setFullYear(Number(h))),
  osob: (h) => Number(h) >= 1 && v.nastavVrstvy({ pohyb: { osob: Math.min(10, Number(h)) } }),
  podkladOp: (h) => v.nastavPodklad(true, Number(h)),
  hledat: (h) => ((U.galerie!.hledat = h), obnov()),
  kam: (h) => ((U.galerie!.kam = h), obnov()),
  bod: (h, kde) => {
    const [i, o] = kde!.split('|').map(Number)
    if (h !== '' && Number.isFinite(Number(h))) v.upravBodMereni(i, o as 0, Number(h))
  },
  kusX: (h) => h !== '' && v.upravVybranou({ x: Number(h) }),
  kusZ: (h) => h !== '' && v.upravVybranou({ z: Number(h) }),
  kusRot: (h) => h !== '' && v.upravVybranou({ rot: Number(h) }),
}

document.addEventListener('click', (e) => {
  const cil = e.target as HTMLElement, b = cil.closest<HTMLElement>('[data-a]')
  if (!b || !b.closest('#ui, #chuze-info')) return
  if (b.classList.contains('zkratky') && cil.closest('.zkratky-karta')) return // klik do karty nápovědy ji nezavírá
  AKCE[b.dataset.a!]?.(b.dataset.v)
  if (v.prochazi) (document.activeElement as HTMLElement)?.blur() // mezerník patří skoku, ne tlačítku
})
ui.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement
  if (el.dataset.i) VSTUPY[el.dataset.i]?.(el.value, el.dataset.v)
})
ui.addEventListener('focusout', obnov) // políčko opustí psaní → ukáže platnou hodnotu
ui.addEventListener('submit', (e) => {
  e.preventDefault()
  const pole = (e.target as HTMLFormElement).elements.namedItem('nazev') as HTMLInputElement, V = varianty()
  ulozVarianty([...V, { nazev: pole.value.trim() || `Varianta ${V.length + 1}`, kdy: new Date().toLocaleDateString('cs-CZ'), nabytek: structuredClone(v.nabytek) }])
  pole.value = ''
  pole.blur()
  obnov()
})
ui.addEventListener('dblclick', (e) => (e.target as HTMLElement).closest('.galerie-polozka') && AKCE.pridej())

// ─────────────── tažení: panáček a karta katalogu ───────────────
function tahni(e: PointerEvent, pohyb: (ev: PointerEvent) => void, konec: (ev: PointerEvent) => void) {
  const hotovo = (ev: PointerEvent) => {
    window.removeEventListener('pointermove', pohyb)
    window.removeEventListener('pointerup', hotovo)
    window.removeEventListener('pointercancel', hotovo)
    konec(ev)
  }
  e.preventDefault()
  window.addEventListener('pointermove', pohyb)
  window.addEventListener('pointerup', hotovo)
  window.addEventListener('pointercancel', hotovo)
}
ui.addEventListener('pointerdown', (e) => {
  const cil = e.target as HTMLElement
  if (e.button !== 0) return
  const x0 = e.clientX, y0 = e.clientY
  if (cil.closest('.rp-panacek')) {
    let duch: HTMLElement | null = null
    tahni(e, (ev) => {
      if (!duch && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return
      if (!duch) {
        duch = document.body.appendChild(document.createElement('div'))
        duch.className = 'panacek-tah'
        duch.innerHTML = PANACEK(34)
      }
      Object.assign(duch.style, { left: `${ev.clientX}px`, top: `${ev.clientY}px` })
      v.nahledPanacka(v.bodPanacka(ev.clientX, ev.clientY))
    }, (ev) => {
      v.nahledPanacka(null)
      if (!duch) return v.nastavChuzi(true) // klik bez tažení
      duch.remove()
      const b = ev.type === 'pointerup' ? v.bodPanacka(ev.clientX, ev.clientY) : null
      if (b) v.nastavChuzi(true, b)
    })
  } else if (cil.closest('.galerie-head') && !cil.closest('input, button')) {
    const k = cil.closest<HTMLElement>('.galerie-karta')!, [px, py = 0] = (k.style.translate || '0 0').split(' ').map((s) => parseFloat(s) || 0)
    const r = k.getBoundingClientRect(), mez = (d: number, od: number, po: number) => Math.max(od, Math.min(po, d))
    tahni(e, (ev) => {
      const dx = mez(ev.clientX - x0, 80 - r.right, innerWidth - 80 - r.left), dy = mez(ev.clientY - y0, -r.top, innerHeight - 40 - r.top)
      k.style.translate = `${px + dx}px ${py + dy}px`
    }, () => {})
  }
})
// dotykový ovladač chůze
{
  const j = $('#joystick'), knob = j.firstElementChild as HTMLElement
  const nastav = (e: PointerEvent | null) => {
    const r = j.getBoundingClientRect(), R = 40
    let x = e ? e.clientX - r.left - r.width / 2 : 0, y = e ? e.clientY - r.top - r.height / 2 : 0
    const l = Math.max(R, Math.hypot(x, y)) / R
    x /= l
    y /= l
    knob.style.transform = `translate(${x}px, ${y}px)`
    v.joystick(x / R, -y / R)
  }
  j.addEventListener('pointerdown', (e) => (j.setPointerCapture(e.pointerId), nastav(e)))
  j.addEventListener('pointermove', (e) => j.hasPointerCapture(e.pointerId) && nastav(e))
  for (const x of ['pointerup', 'pointercancel'] as const) j.addEventListener(x, () => nastav(null))
}

// ─────────────── klávesy ───────────────
const KLAVESY: Record<string, () => void> = {
  v: () => zvolPohled('perspektiva'), t: () => zvolPohled(v.stav.pohled === 'shora' ? 'perspektiva' : 'shora'), x: () => AKCE.rez(), N: () => v.natocNaSever(),
  o: () => (v.maOkoli || M.dum.okoli?.stavby?.length) && AKCE.okoli(),
  p: () => AKCE.popisky(), P: () => prepniPopisek('mistnosti'), n: () => prepniPopisek('objekty'),
  '[': () => posun((d) => d.setMinutes(d.getMinutes() - 30)), ']': () => posun((d) => d.setMinutes(d.getMinutes() + 30)), '{': () => posun((d) => d.setDate(d.getDate() - 7)), '}': () => posun((d) => d.setDate(d.getDate() + 7)),
  ',': () => posun((d) => d.setFullYear(d.getFullYear() - 1)), '.': () => posun((d) => d.setFullYear(d.getFullYear() + 1)), g: () => prehraj('roky'),
  s: () => AKCE.slunce(), h: () => AKCE.stiny(), f: () => AKCE.chuze(), m: () => AKCE.meri(), d: () => AKCE.dvere(), e: () => AKCE.upravy(), l: () => AKCE.rozsvitit(), b: () => AKCE.svitidla(), k: () => AKCE.svetlo(),
  '?': () => AKCE.napoveda(),
}
window.addEventListener('keydown', (e) => {
  const pise = (e.target as HTMLElement).closest('input:not([type=range]), select, textarea')
  if (e.key === 'Escape' && (U.napoveda || U.galerie || (U.panel && !v.prochazi && !v.stav.meri && !v.maVybranou))) {
    if (U.napoveda) U.napoveda = false
    else if (U.galerie) U.galerie = null
    else U.panel = null
    e.stopImmediatePropagation()
    return obnov()
  }
  if (pise) return
  if ((e.metaKey || e.ctrlKey) && !e.altKey && !v.prochazi) {
    // podle znaku, ne polohy klávesy – na české klávesnici je Z na místě Y
    const k = e.key.toLowerCase()
    if (k === 'z') return e.preventDefault(), void (e.shiftKey ? v.znovu() : v.zpet())
    if (k === 'd' && v.maVybranou) return e.preventDefault(), v.duplikujVybranou()
    return
  }
  if (e.key === 'Tab' && !(e.target as HTMLElement).closest('#ui')) {
    e.preventDefault()
    if (v.prochazi) v.uvolniMys()
    return prepniPanel(U.panel ?? (v.prochazi ? 'vrstvy' : 'ovladani'))
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).closest('[role=button][data-a]')) return e.preventDefault(), (e.target as HTMLElement).click()
  if (v.prochazi && /^(Key[WASDCE]|Arrow|Space|Shift)/.test(e.code)) return // patří chůzi
  if (v.maVybranou && v.stav.upravy && /^(Key[RQW]|Arrow|Delete|Backspace)/.test(e.code)) return // patří vybranému kusu
  // číslice podle fyzické klávesy – na české klávesnici jsou bez Shiftu písmena s háčky
  const cislo = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1]
  if (cislo && !v.prochazi && !e.shiftKey) {
    const id = [...podlaziVzestupne().map((p) => p.id), 'cely'][Number(cislo) - 1]
    if (id) return e.preventDefault(), zvolPodlazi(id)
  }
  const f = KLAVESY[e.key] ?? (e.shiftKey ? undefined : KLAVESY[e.key.toLowerCase()])
  if (f) {
    e.preventDefault()
    f()
  }
}, true)

// ─────────────── ukládání nábytku ───────────────
const klicNabytku = () => `${M.dum.nazev}:nabytek`
const sId = (l: Polozka[]) => l.map((p, i) => ({ ...p, id: p.id ?? `n${i + 1}` }))
let casovac: number | undefined
let posledniUlozeny = ''
function ulozNabytek(list: Polozka[]) {
  uloz(klicNabytku(), list)
  if (!VYVOJ) return
  clearTimeout(casovac)
  casovac = window.setTimeout(async () => {
    const json = JSON.stringify(list)
    posledniUlozeny = json
    const r = await fetch('/__model/nabytek', { method: 'POST', body: json }).catch(() => null)
    U.ulozeno = r?.ok ? `Uloženo do src/dum/nabytek.json (${new Date().toLocaleTimeString('cs')})` : 'Uložení do souboru selhalo – změny jsou jen v prohlížeči.'
    obnov()
  }, 400)
}

// ─────────────── URL: ?pohled=shora&podlazi=1NP&rez=1&mrizka=1&podklad=1&cas=2026-06-21T15:00&panel=0 ───────────────
function zapisUrl() {
  const u = new URLSearchParams(location.search), s = v.stav
  u.set('pohled', s.pohled)
  u.set('podlazi', s.volby.rezim)
  u.set('rez', s.volby.rez ? '1' : '0')
  history.replaceState(null, '', `?${u}`)
}
function ctiUrl() {
  const u = new URLSearchParams(location.search)
  const b = (k: string) => (u.has(k) ? u.get(k) === '1' : undefined)
  if (u.get('panel') === '0') document.body.classList.add('bez-ui')
  if (['vrstvy', 'cas', 'ovladani'].includes(u.get('panel') ?? '')) U.panel = u.get('panel') as Panel
  const ch = u.get('chuze') // chuze=1 nebo chuze=x,z,smer (smer ve stupních, 0 = nahoru na výkrese)
  if (ch) setTimeout(() => {
    const [x, z, st] = ch.split(',').map(Number)
    v.nastavChuzi(true, ch.includes(',') ? [x, z] : undefined, ch.includes(',') ? st || 0 : undefined)
  }, 50)
  v.nastav({ rezim: u.get('podlazi') ?? undefined, rez: b('rez'), popisky: b('popisky'), mrizka: b('mrizka'), okoli: b('okoli'), podklad: b('podklad'), teren: b('teren'), rozsvitit: b('svetla'), cas: u.get('cas') ?? undefined, pohled: (u.get('pohled') as Pohled) ?? undefined })
}

// ─────────────── start ───────────────
function nactiDum(d: Dum, prvni: boolean) {
  M.dum = d
  // ve zveřejněné verzi mají přednost úpravy uložené v prohlížeči
  const nabytek = sId((!VYVOJ && nacti<Polozka[] | null>(klicNabytku(), null)) || (d.nabytek ?? []))
  v.nastavDum(d)
  if (prvni || JSON.stringify(nabytek) !== posledniUlozeny) v.nastavNabytek(nabytek)
  $('#kompas').hidden = !d.poloha
  document.title = `${d.nazev} – 3D model`
  obnov()
}
nactiDum(DUM, true)
v.nastavPopisky(nacti('popisky', {}))
v.nastavKvalitu(nacti('kvalita', !DOTYK))
v.nastavKompas($('#kompas'))
$('#kompas').onclick = () => v.natocNaSever()
ctiUrl()
obnov()
void v.nactiOkoli().catch((e) => console.warn('Okolí se nepodařilo načíst:', e))

// úprava dat v src/dum/ se projeví hned, bez ztráty pohledu
if (import.meta.hot)
  import.meta.hot.accept('./dum/dum', (m) => {
    if (m) nactiDum((m as unknown as { DUM: Dum }).DUM, false)
  })
