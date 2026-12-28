// Karty na stránce přepínají živý model v rámu. Model vystavuje `window.model` (viz reference/prohlizec.md).
const $ = (s) => document.querySelector(s)
const $$ = (s) => [...document.querySelectorAll(s)]
const ram = $('#model')
const KLID = matchMedia('(prefers-reduced-motion: reduce)').matches
const UZKY = matchMedia('(max-width: 820px)').matches
const ROK = new Date().getFullYear()

let model = null
let krok = 'uvod'
let hraje = false
const stav = { vykres: '1NP', misto: 'obyvak', den: '06-21', cas: 840, rozbor: 'teplo' }

// podlaží, místo [x, z] v metrech modelu, směr pohledu (0 = sever, 90 = východ)
const MISTA = {
  obyvak: ['1NP', [6.9, 5.2], 250],
  terasa: ['1NP', [12.5, 13.5], 300],
  loznice: ['2NP', [1, 5.6], 115],
}
const ZAKLAD = { rez: false, mrizka: false, popisky: false, rezim: 'cely', cas: `${ROK}-06-21T15:00` }

const POHLEDY = {
  uvod() {
    model.nastav({ ...ZAKLAD, pohled: 'perspektiva' })
    otacet(true)
  },
  vykres() {
    const patro = /NP$/.test(stav.vykres)
    model.nastav({ ...ZAKLAD, cas: `${ROK}-06-21T12:00`, rezim: patro ? stav.vykres : 'cely', rez: patro, mrizka: patro, popisky: true, pohled: patro ? 'shora' : stav.vykres })
  },
  prochazka() {
    const [podlazi, misto, smer] = MISTA[stav.misto]
    model.nastav({ ...ZAKLAD, rezim: podlazi })
    model.nastavChuzi(true, misto, smer)
  },
  slunce() {
    model.nastav({ ...ZAKLAD, pohled: 'perspektiva' })
    slunce()
  },
  rozbor() {
    const venku = stav.rozbor === 'soukromi'
    model.nastav({ ...ZAKLAD, popisky: true, rezim: venku ? 'cely' : '1NP', rez: !venku, pohled: venku ? 'perspektiva' : 'shora' })
    vrstvy(stav.rozbor)
  },
  zarizeni() {
    model.nastav({ ...ZAKLAD, rezim: '1NP', rez: true, pohled: 'perspektiva' })
    otacet(true)
  },
}

/** Zapne jednu vrstvu s rozborem, ostatní vypne. */
function vrstvy(ktera) {
  model.nastavVrstvy({ teplo: { zap: ktera === 'teplo' }, svetlo: { zap: ktera === 'svetlo' }, pohyb: { zap: ktera === 'pohyb' }, pozemek: { soukromi: ktera === 'soukromi', hluk: false } })
}
function otacet(zap) {
  const o = model?.ovladani
  if (!o) return
  o.autoRotate = zap && !KLID && !hraje
  o.autoRotateSpeed = 0.5
}
const hm = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`
function slunce() {
  $('#hodina').textContent = hm(stav.cas)
  if (!model) return
  model.nastavCas(new Date(`${ROK}-${stav.den}T${hm(stav.cas).padStart(5, '0')}`))
  const v = Math.round(model.polohaSlunce().vyska)
  $('#slunce').textContent = v > 0 ? `Slunce je ${v}° nad obzorem.` : 'Slunce je pod obzorem.'
}

/** Podrží poslední obrázek modelu přes rám a nechá ho rozplynout do nového pohledu. */
function prolni() {
  const zdroj = ram.contentDocument.querySelector('#scena canvas'), minule = $('#minule')
  if (KLID || !zdroj?.width) return
  minule.width = zdroj.width
  minule.height = zdroj.height
  minule.getContext('2d').drawImage(zdroj, 0, 0)
  minule.classList.add('drzi')
  requestAnimationFrame(() => requestAnimationFrame(() => minule.classList.remove('drzi')))
}

/** Přepne model na pohled aktuální karty. */
function ukaz(hned = false) {
  if (!model || hraje) return
  if (!hned) prolni()
  if (model.prochazi) model.nastavChuzi(false)
  otacet(false)
  vrstvy(null)
  POHLEDY[krok]()
}

function pripravRam() {
  model = ram.contentWindow?.model ?? null
  if (!model) return // bez WebGL zůstane obrázek domu
  // dokud návštěvník nepřevezme ovládání, jsou tlačítka modelu schovaná
  ram.contentDocument.body.classList.add('bez-ui')
  model.nastavPopisky({ slunce: false })
  ukaz(true)
  requestAnimationFrame(() => requestAnimationFrame(() => ram.classList.add('videt')))
}

let odkud = null
function prevzit(e) {
  if (!model) return location.assign('./model/')
  const upravy = e.currentTarget.dataset.prevzit === 'upravy'
  odkud = e.currentTarget
  hraje = true
  otacet(false)
  document.body.classList.add('hraje')
  ram.inert = false
  $('#zpet').hidden = false
  ram.contentDocument.body.classList.remove('bez-ui')
  model.nastavPopisky({ slunce: true })
  if (upravy) model.nastavUpravy(true)
  ram.focus()
}
function vratit() {
  model.nastavUpravy(false)
  model.nastavMereni(false)
  model.nastavPopisky({ slunce: false })
  ram.contentDocument.body.classList.add('bez-ui')
  hraje = false
  document.body.classList.remove('hraje')
  ram.inert = true
  $('#zpet').hidden = true
  odkud?.focus({ preventScroll: true })
  ukaz(true)
}

for (const b of $$('[data-prevzit]')) b.addEventListener('click', prevzit)
$('#zpet').addEventListener('click', vratit)

/** Skupina tlačítek, z nichž platí právě jedno. */
function volba(klic, zmena) {
  const tl = $$(`[data-${klic}]`)
  for (const b of tl)
    b.addEventListener('click', () => {
      stav[klic] = b.dataset[klic]
      for (const x of tl) x.setAttribute('aria-pressed', String(x === b))
      zmena()
    })
}
volba('vykres', () => ukaz())
volba('misto', () => ukaz())
volba('rozbor', () => ukaz())
volba('den', slunce)
$('#cas').addEventListener('input', (e) => {
  stav.cas = Number(e.target.value)
  slunce()
})

const hlidac = new IntersectionObserver(
  (zaznamy) => {
    for (const z of zaznamy)
      if (z.isIntersecting && z.target.dataset.krok !== krok) {
        krok = z.target.dataset.krok
        for (const a of $$('.zastaveni a')) a.hash === `#${z.target.id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')
        document.body.classList.toggle('za-uvodem', krok !== 'uvod')
        ukaz()
      }
  },
  { rootMargin: UZKY ? '-70% 0px -30% 0px' : '-50% 0px -50% 0px' }, // na telefonu jsou karty dole
)
for (const s of $$('.krok')) hlidac.observe(s)

// zastavení prohlídky: kartu na střed okna, ne začátek vysokého oddílu
for (const a of $$('.zastaveni a, #dolu')) {
  const karta = $(`${a.hash} .karta`)
  if (karta) a.addEventListener('click', (e) => {
    e.preventDefault()
    karta.scrollIntoView({ block: !UZKY ? 'center' : a.id === 'dolu' ? 'start' : 'end' })
  })
}

for (const b of $$('[data-kopirovat]'))
  b.addEventListener('click', async () => {
    const kod = b.previousElementSibling
    try {
      await navigator.clipboard.writeText(kod.textContent)
      b.textContent = 'Zkopírováno'
    } catch {
      getSelection().selectAllChildren(kod) // bez přístupu ke schránce aspoň označit
      b.textContent = 'Označeno'
    }
    setTimeout(() => (b.textContent = 'Kopírovat'), 1800)
  })

if (ram.contentDocument?.readyState === 'complete' && ram.contentWindow.model) pripravRam()
else ram.addEventListener('load', pripravRam, { once: true })
