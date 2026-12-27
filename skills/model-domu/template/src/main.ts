// Ovládací panel prohlížeče. Data domu jsou v src/dum/dum.ts, 3D engine v src/engine/.
import './styles.css'
import type { Dum, Polozka } from './engine/typy'
import { Prohlizec, type Pohled, type Popisky } from './engine/viewer'
import { zkontroluj } from './engine/kontrola'
import { vychodZapad } from './engine/slunce'
import { KATALOG } from './nabytek/katalog'
import { DUM } from './dum/dum'

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T
const h = (html: string) => {
  const t = document.createElement('template')
  t.innerHTML = html.trim()
  return t.content.firstElementChild as HTMLElement
}

let dum: Dum = DUM
const DOTYK = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches
const VYVOJ = import.meta.env.DEV
const klicUlozeni = () => `model-domu:${dum.nazev}:nabytek`

const v = new Prohlizec($('#scena'), {
  info: (t) => ($('#info').textContent = t),
  souradnice: (t) => ($('#souradnice').textContent = t),
  mereni: (t) => ($('#mereni').textContent = t),
  vyber: (p) => ukazVyber(p),
  nabytekZmenen: (l) => ulozNabytek(l),
  chuze: (zap) => {
    $('#napoveda-chuze').hidden = !zap
    $('#zamerovac').hidden = !zap
    $('#joystick').hidden = !zap || !DOTYK
    document.body.classList.toggle('chuze', zap)
    $<HTMLButtonElement>('#chuze').classList.toggle('on', zap)
    document.querySelectorAll('#lista .panacek').forEach((b) => b.classList.toggle('on', zap))
    if (zap) {
      $<HTMLSelectElement>('#rezim').value = 'cely'
      $<HTMLInputElement>('#rez').checked = false
      oznacPodlazi()
    }
  },
  cilChuze: (text, zachyceno) => {
    const z = $('#zamerovac')
    if (z.dataset.text !== text) z.dataset.text = text
    z.classList.toggle('akce', !!text)
    z.classList.toggle('zachyceno', zachyceno)
  },
  okoli: (o) => {
    $('#radekOkoli').hidden = false
    $('#zdroj').textContent = `Okolí ${o.zdroj}`
    $('#zdroj').hidden = !v.aktualniVolby.okoli
    const a = dum.poloha?.azimutSeveru ?? 0, d = Math.abs(((a - o.azimut + 540) % 360) - 180)
    if (d > 1) console.warn(`Okolí je natočené na azimut ${o.azimut}°, v dum.ts je ${a}° – oprav poloha.azimutSeveru, nebo spusť znovu npm run okoli.`)
  },
})
;(window as unknown as { model: Prohlizec }).model = v // pro ovládání z konzole / automatizace

const DRUHY_POPISKU: ['mistnosti' | 'objekty' | 'slunce', string, string, string][] = [
  ['mistnosti', '🚪', 'Místnosti', 'Názvy a plochy místností při zobrazení jednoho podlaží (Shift + P)'],
  ['objekty', '🛋', 'Objekty', 'Nábytek a zahrada (N)'],
  ['slunce', '☀️', 'Slunce', 'Východ, poledne a západ'],
]

// ─────────────── panel ───────────────
function postavPanel() {
  const p = $('#panel')
  const pohledy: [Pohled, string][] = [
    ['perspektiva', '3D'],
    ['shora', 'Půdorys'],
    ['horni', 'Fasáda nahoře'],
    ['dolni', 'Fasáda dole'],
    ['leva', 'Fasáda vlevo'],
    ['prava', 'Fasáda vpravo'],
  ]
  const skupiny = [...new Set(Object.values(KATALOG).map((t) => t.skupina))]
  p.innerHTML = `
    <h1>${dum.nazev}</h1>
    <section>
      <h2>Zobrazení</h2>
      <label>Podlaží <select id="rezim"><option value="cely">Celý dům</option>${[...dum.podlazi].sort((a, b) => b.uroven - a.uroven).map((x) => `<option value="${x.id}">${x.nazev}</option>`).join('')}</select></label>
      <label class="chk"><input type="checkbox" id="rez"> Řez ve výšce 1,2 m (půdorys)</label>
      <label class="chk"><input type="checkbox" id="teren" checked> Terén a zahrada</label>
      <label class="chk" id="radekOkoli" hidden><input type="checkbox" id="okoli" checked> Skutečné okolí a krajina <kbd>O</kbd></label>
      <label class="chk"><input type="checkbox" id="mrizka"> Mřížka 1 m se souřadnicemi</label>
      ${VYVOJ && dum.podklady?.length ? `<label class="chk"><input type="checkbox" id="podklad"> Výkres pod modelem</label><input type="range" id="podkladOp" min="0.1" max="1" step="0.05" value="0.6" title="průhlednost výkresu">` : ''}
    </section>
    <section>
      <h2><label class="chk"><input type="checkbox" id="popisky"> Popisky <kbd>P</kbd></label></h2>
      <div class="chipy" id="druhyPopisku">${DRUHY_POPISKU.map(([k, ik, t, tip]) => `<button data-popisky="${k}" title="${tip}"><i>${ik}</i>${t}</button>`).join('')}</div>
    </section>
    <section>
      <h2>Pohled</h2>
      <div class="tlacitka">${pohledy.map(([k, t]) => `<button data-pohled="${k}" title="${k !== 'perspektiva' && k !== 'shora' ? v.svetovaStrana(k) : ''}">${t}${k !== 'perspektiva' && k !== 'shora' && v.svetovaStrana(k) ? ` <small>(${v.svetovaStrana(k)})</small>` : ''}</button>`).join('')}</div>
      <div class="tlacitka"><button id="chuze">🚶 Projít se</button><button id="dvereVse">Otevřít dveře</button><button id="obrazek">Uložit obrázek</button></div>
    </section>
    <section>
      <h2>Slunce a stíny</h2>
      <label>Den <input type="date" id="den"></label>
      <label>Čas <input type="range" id="cas" min="0" max="1439" step="5"></label>
      <div id="slunceInfo" class="pozn"></div>
      <label class="chk"><input type="checkbox" id="stiny" checked> Stíny <kbd>H</kbd></label>
      <label class="chk"><input type="checkbox" id="draha" checked> Dráha slunce na obloze <kbd>S</kbd></label>
    </section>
    <section>
      <h2>Nástroje</h2>
      <label class="chk"><input type="checkbox" id="meri"> Měřit (klik – klik, Shift = podél osy)</label>
      <div id="mereni" class="pozn"></div>
    </section>
    <section>
      <h2>Nábytek a zahrada</h2>
      <label class="chk"><input type="checkbox" id="upravy"> Upravovat (táhni myší, R otočit, Del smazat) <kbd>E</kbd></label>
      <div id="pridani" hidden>
        <select id="katalog">${skupiny.map((s) => `<optgroup label="${s}">${Object.entries(KATALOG).filter(([, t]) => t.skupina === s).map(([k, t]) => `<option value="${k}">${t.nazev}</option>`).join('')}</optgroup>`).join('')}</select>
        <button id="pridat">Přidat doprostřed pohledu</button>
        <div id="vybrano"></div>
        <div class="pozn" id="ulozeno">${VYVOJ ? 'Změny se ukládají do src/dum/nabytek.json.' : 'Změny se ukládají jen v tomto prohlížeči.'}</div>
        <button id="stahnout">Stáhnout nabytek.json</button>
      </div>
    </section>
    <section>
      <h2>Kontrola dat <span id="pocetNalezu"></span></h2>
      <ul id="nalezy"></ul>
    </section>
    <section class="pozn">Myš: levé = otáčet, pravé (nebo Shift + levé) = posun, kolečko = zoom tam, kam míříš, dvojklik = střed otáčení. Klik na stěnu / okno ukáže rozměry, na dveře je otevře. Klávesy: <kbd>?</kbd></section>
  `
  const chk = (id: string) => $<HTMLInputElement>('#' + id)
  chk('rezim').addEventListener('change', () => {
    const rezim = chk('rezim').value
    v.nastavVolby({ rezim, rez: rezim !== 'cely' && chk('rez').checked })
    if (rezim !== 'cely' && v.aktualniPohled === 'perspektiva' && !chk('rez').checked) {
      chk('rez').checked = true
      v.nastavVolby({ rez: true })
    }
    oznacPodlazi()
    if (chk('podklad')?.checked) v.nastavPodklad(true)
    zapisUrl()
  })
  chk('rez').addEventListener('change', () => {
    v.nastavVolby({ rez: chk('rez').checked && chk('rezim').value !== 'cely' })
    zapisUrl()
  })
  chk('popisky').addEventListener('change', () => zmenPopisky({ vse: chk('popisky').checked }))
  p.querySelectorAll<HTMLButtonElement>('[data-popisky]').forEach((b) => b.addEventListener('click', () => prepniPopisek(b.dataset.popisky as DruhPopisku)))
  zmenPopisky({})
  chk('okoli').addEventListener('change', () => {
    v.nastavVolby({ okoli: chk('okoli').checked })
    $('#zdroj').hidden = !chk('okoli').checked
  })
  chk('draha').addEventListener('change', () => v.nastavDrahu(chk('draha').checked))
  chk('teren').addEventListener('change', () => v.nastavVolby({ teren: chk('teren').checked }))
  chk('mrizka').addEventListener('change', () => v.nastavMrizku(chk('mrizka').checked))
  chk('podklad')?.addEventListener('change', () => v.nastavPodklad(chk('podklad').checked, Number(chk('podkladOp').value)))
  chk('podkladOp')?.addEventListener('change', () => v.nastavPodklad(chk('podklad').checked, Number(chk('podkladOp').value)))
  p.querySelectorAll<HTMLButtonElement>('[data-pohled]').forEach((b) =>
    b.addEventListener('click', () => {
      v.nastavPohled(b.dataset.pohled as Pohled)
      zapisUrl()
    }),
  )
  $('#chuze').addEventListener('click', () => v.nastavChuzi(!$('#chuze').classList.contains('on')))
  let otevreno = false
  $('#dvereVse').addEventListener('click', () => {
    otevreno = !otevreno
    v.vsechnyDvere(otevreno)
    $('#dvereVse').textContent = otevreno ? 'Zavřít dveře' : 'Otevřít dveře'
  })
  $('#obrazek').addEventListener('click', () => {
    const a = document.createElement('a')
    a.href = v.snimekPng()
    a.download = `${dum.nazev} – ${v.aktualniPohled}.png`
    a.click()
  })
  // slunce
  const d = v.cas
  chk('den').value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  chk('cas').value = String(d.getHours() * 60 + d.getMinutes())
  const slunce = () => {
    const [r, m, dd] = chk('den').value.split('-').map(Number)
    const min = Number(chk('cas').value)
    const dt = new Date(r, m - 1, dd, Math.floor(min / 60), min % 60)
    v.nastavCas(dt)
    const p = v.polohaSlunce()
    const pol = dum.poloha ?? { lat: 49.8, lon: 15.5 }
    const vz = vychodZapad(dt, pol.lat, pol.lon)
    const hm = (x: number | null) => (x === null ? '–' : `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`)
    $('#slunceInfo').textContent = `${hm(min)} · slunce ${p.vyska > 0 ? `${Math.round(p.vyska)}° nad obzorem, azimut ${Math.round(p.azimut)}°` : 'pod obzorem'} · východ ${hm(vz.vychod)}, západ ${hm(vz.zapad)}`
  }
  chk('den').addEventListener('input', slunce)
  chk('cas').addEventListener('input', slunce)
  slunce()
  chk('stiny').addEventListener('change', () => v.nastavStiny(chk('stiny').checked))
  chk('meri').addEventListener('change', () => v.nastavMereni(chk('meri').checked))
  // nábytek
  chk('upravy').addEventListener('change', () => {
    v.nastavUpravy(chk('upravy').checked)
    $('#pridani').hidden = !chk('upravy').checked
  })
  $('#pridat').addEventListener('click', () => {
    const typ = chk('katalog').value
    const rezim = v.aktualniVolby.rezim
    const podlazi = KATALOG[typ].venku ? 'venku' : rezim !== 'cely' ? rezim : [...dum.podlazi].sort((a, b) => a.uroven - b.uroven).find((x) => x.uroven >= 0)?.id ?? dum.podlazi[0].id
    v.pridej({ typ, podlazi, rot: 0 })
  })
  $('#stahnout').addEventListener('click', () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(v.nabytek, null, 1)], { type: 'application/json' }))
    a.download = 'nabytek.json'
    a.click()
  })
}

// ─────────────── popisky ───────────────
type DruhPopisku = Exclude<keyof Popisky, 'vse'>
const KLIC_POPISKU = 'model-domu:popisky'
let popisky: Popisky = { vse: true, mistnosti: true, objekty: false, slunce: true, ...JSON.parse(localStorage.getItem(KLIC_POPISKU) ?? '{}') }
function zmenPopisky(z: Partial<Popisky>, ulozit = true) {
  popisky = { ...popisky, ...z }
  if (ulozit) localStorage.setItem(KLIC_POPISKU, JSON.stringify(popisky))
  $<HTMLInputElement>('#popisky').checked = popisky.vse
  $('#druhyPopisku').classList.toggle('vyp', !popisky.vse)
  document.querySelectorAll<HTMLButtonElement>('[data-popisky]').forEach((b) => b.classList.toggle('on', popisky[b.dataset.popisky as DruhPopisku]))
  v.nastavPopisky(popisky)
}
/** Druh popisků přepnout; při vypnutých všech se tím popisky zapnou a zvolený druh se ukáže. */
const prepniPopisek = (k: DruhPopisku) => zmenPopisky({ vse: true, [k]: popisky.vse ? !popisky[k] : true })

// ─────────────── dolní lišta, panáček a klávesy ───────────────
const podlaziVzestupne = () => [...dum.podlazi].sort((a, b) => a.uroven - b.uroven)
const PANACEK = '<svg viewBox="0 0 16 20" width="15" height="19" aria-hidden="true"><g fill="#f5a524" stroke="#9a5b00" stroke-width=".8" stroke-linejoin="round"><circle cx="8" cy="3.4" r="2.6"/><path d="M4.3 7.6c0-.9.7-1.5 1.6-1.5h4.2c.9 0 1.6.6 1.6 1.5v5.2c0 .6-.5 1-1 1h-.6l-.4 5.1H6.3l-.4-5.1h-.6c-.5 0-1-.4-1-1z"/></g></svg>'
function oznacPodlazi() {
  document.querySelectorAll<HTMLButtonElement>('[data-podlazi]').forEach((b) => b.classList.toggle('on', b.dataset.podlazi === v.aktualniVolby.rezim))
}
/** Klik na ovládací prvek panelu – klávesa dělá totéž co myš, stav je na jednom místě. */
const klikni = (id: string) => $<HTMLInputElement>('#' + id)?.click()
function zvolPodlazi(id: string) {
  const s = $<HTMLSelectElement>('#rezim')
  s.value = id
  s.dispatchEvent(new Event('change'))
}
function postavListu() {
  $('#lista').innerHTML = `
    ${podlaziVzestupne().map((p, i) => `<button data-podlazi="${p.id}" title="${p.nazev} (${i + 1})">${p.nazev}</button>`).join('')}
    <button data-podlazi="cely" title="Celý dům (${dum.podlazi.length + 1})">Celý dům</button>
    <span class="mezera"></span>
    <button data-klik="meri" title="Měřit vzdálenost (M)">📏</button>
    <button class="panacek" title="Přetáhněte panáčka kamkoli do modelu – do domu, na zahradu, na střechu nebo do krajiny (F = projít se domem)">${PANACEK}</button>
    <button data-napoveda title="Klávesové zkratky (?)">?</button>`
  $('#lista').querySelectorAll<HTMLButtonElement>('[data-podlazi]').forEach((b) => b.addEventListener('click', () => (v.prochazi && v.nastavChuzi(false), zvolPodlazi(b.dataset.podlazi!))))
  $('#lista [data-klik]').addEventListener('click', () => klikni('meri'))
  $('#lista [data-napoveda]').addEventListener('click', () => prepniNapovedu())
  $('#lista .panacek').addEventListener('pointerdown', tahniPanacka)
  oznacPodlazi()
}
function tahniPanacka(e: PointerEvent) {
  if (e.button !== 0) return
  e.preventDefault()
  const x0 = e.clientX, y0 = e.clientY
  let duch: HTMLElement | null = null
  const pohyb = (ev: PointerEvent) => {
    if (!duch && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return
    if (!duch) {
      if (v.prochazi) v.nastavChuzi(false)
      duch = document.body.appendChild(h(`<div class="duch">${PANACEK}</div>`))
    }
    duch.style.transform = `translate(${ev.clientX}px, ${ev.clientY}px)`
    v.nahledPanacka(v.bodPanacka(ev.clientX, ev.clientY))
  }
  const konec = (ev: PointerEvent) => {
    for (const [t, f] of [['pointermove', pohyb], ['pointerup', konec], ['pointercancel', konec]] as const) window.removeEventListener(t, f)
    v.nahledPanacka(null)
    if (!duch) return v.nastavChuzi(!v.prochazi) // klik bez tažení
    duch.remove()
    const b = ev.type === 'pointerup' ? v.bodPanacka(ev.clientX, ev.clientY) : null
    if (b) v.nastavChuzi(true, b)
  }
  for (const [t, f] of [['pointermove', pohyb], ['pointerup', konec], ['pointercancel', konec]] as const) window.addEventListener(t, f)
}
const ZKRATKY: [string, [string, string][]][] = [
  ['Pohled', [['1 2 3 …', 'Podlaží odspodu, poslední = celý dům'], ['V', '3D pohled'], ['T', 'Půdorys shora'], ['X', 'Řez stěnami'], ['Shift + N', 'Natočit na sever'], ['O', 'Skutečné okolí'], ['Tab', 'Panel']]],
  ['Popisky', [['P', 'Všechny popisky'], ['Shift + P', 'Místnosti'], ['N', 'Objekty']]],
  ['Slunce', [['[  ]', 'Čas −/+ 30 minut'], ['{  }', 'Datum −/+ týden'], ['H', 'Stíny'], ['S', 'Dráha slunce']]],
  ['Procházka', [['F', 'Projít se / konec'], ['W A S D', 'Chůze (i šipky)'], ['Shift', 'Běh'], ['Option / Alt', '3× rychlejší běh'], ['Mezerník', 'Skok'], ['C', 'Přikrčit se (držet)'], ['E / klik', 'Otevřít dveře'], ['Esc', 'Uvolnit myš, podruhé konec']]],
  ['Nástroje', [['M', 'Měření'], ['D', 'Všechny dveře'], ['E', 'Úpravy nábytku'], ['?', 'Tato nápověda']]],
  ['Vybraný kus', [['R', 'Otočit o 90°'], ['Q  W', 'Otočit o 15°'], ['← → ↑ ↓', 'Posun 5 cm (Shift 1 cm)'], ['Del', 'Smazat']]],
]
function prepniNapovedu(zap = $('#zkratky').hidden) {
  const z = $('#zkratky')
  z.hidden = !zap
  z.innerHTML = `<div>${ZKRATKY.map(([n, r]) => `<section><h2>${n}</h2>${r.map(([k, t]) => `<p><kbd>${k}</kbd>${t}</p>`).join('')}</section>`).join('')}</div>`
}
function posunCas(minuty: number, dny = 0) {
  const c = $<HTMLInputElement>('#cas'), d = $<HTMLInputElement>('#den')
  c.value = String((Number(c.value) + minuty + 1440) % 1440)
  if (dny) {
    const [r, m, dd] = d.value.split('-').map(Number), x = new Date(r, m - 1, dd + dny)
    d.value = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
  }
  c.dispatchEvent(new Event('input'))
}
window.addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).closest('input:not([type=checkbox]):not([type=range]), select, textarea') || e.ctrlKey || e.metaKey || e.altKey) return
  if (!$('#zkratky').hidden && e.key === 'Escape') return prepniNapovedu(false)
  const vChuzi = v.prochazi
  if (vChuzi && /^(Key[WASDCE]|Arrow|Space|Shift)/.test(e.code)) return // patří chůzi
  if (v.maVybranou && /^(Key[RQWE]|Arrow|Delete|Backspace)/.test(e.code) && e.code !== 'KeyE') return // patří vybranému kusu
  // číslice podle fyzické klávesy – na české klávesnici jsou bez Shiftu písmena s háčky
  const cislo = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1]
  if (cislo && !vChuzi) {
    const id = [...podlaziVzestupne().map((p) => p.id), 'cely'][Number(cislo) - 1]
    if (id) return e.preventDefault(), zvolPodlazi(id)
  }
  const pohled = (p: Pohled) => $(`[data-pohled="${p}"]`).click()
  const akce: Record<string, () => void> = {
    v: () => pohled('perspektiva'), t: () => pohled('shora'), x: () => klikni('rez'), N: () => v.natocNaSever(), o: () => !$('#radekOkoli').hidden && klikni('okoli'), Tab: () => $('#panelBtn').click(),
    p: () => zmenPopisky({ vse: !popisky.vse }), P: () => prepniPopisek('mistnosti'), n: () => prepniPopisek('objekty'),
    '[': () => posunCas(-30), ']': () => posunCas(30), '{': () => posunCas(0, -7), '}': () => posunCas(0, 7), h: () => klikni('stiny'), s: () => klikni('draha'),
    f: () => v.nastavChuzi(!v.prochazi), m: () => klikni('meri'), d: () => klikni('dvereVse'), e: () => klikni('upravy'), '?': () => prepniNapovedu(),
  }
  const f = akce[e.key] ?? (e.shiftKey ? undefined : akce[e.key.toLowerCase()])
  if (f) {
    e.preventDefault()
    f()
  }
})
$('#zkratky').addEventListener('click', () => prepniNapovedu(false))
// dotykový ovladač chůze
{
  const j = $('#joystick'), knob = j.firstElementChild as HTMLElement
  const nastav = (e: PointerEvent | null) => {
    const r = j.getBoundingClientRect(), R = r.width / 2
    let x = e ? (e.clientX - r.left - R) / R : 0, y = e ? (e.clientY - r.top - R) / R : 0
    const l = Math.max(1, Math.hypot(x, y))
    x /= l
    y /= l
    knob.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`
    v.joystick(x, -y)
  }
  j.addEventListener('pointerdown', (e) => (j.setPointerCapture(e.pointerId), nastav(e)))
  j.addEventListener('pointermove', (e) => j.hasPointerCapture(e.pointerId) && nastav(e))
  for (const t of ['pointerup', 'pointercancel'] as const) j.addEventListener(t, () => nastav(null))
}

function ukazVyber(p: Polozka | null) {
  const el = $('#vybrano')
  if (!el) return
  if (!p) {
    el.innerHTML = '<div class="pozn">Klikni na předmět v modelu.</div>'
    return
  }
  const t = KATALOG[p.typ]
  el.innerHTML = `<div class="vyber"><b>${t?.nazev ?? p.typ}</b> <small>${t ? `${t.w} × ${t.d} m` : ''}</small>
    <div>x ${p.x.toFixed(2)} · z ${p.z.toFixed(2)} · ${p.rot ?? 0}° · ${p.podlazi}</div>
    <div class="tlacitka"><button data-a="l">↺ 90°</button><button data-a="p">↻ 90°</button><button data-a="d">Kopie</button><button data-a="x">Smazat</button></div></div>`
  el.querySelectorAll<HTMLButtonElement>('[data-a]').forEach((b) =>
    b.addEventListener('click', () => ({ l: () => v.otocVybranou(-90), p: () => v.otocVybranou(90), d: () => v.duplikujVybranou(), x: () => v.smazVybranou() })[b.dataset.a as 'l']()),
  )
}

let casovac: number | undefined
let posledniUlozeny = ''
function ulozNabytek(list: Polozka[]) {
  const json = JSON.stringify(list)
  localStorage.setItem(klicUlozeni(), json)
  if (!VYVOJ) return
  clearTimeout(casovac)
  casovac = window.setTimeout(async () => {
    posledniUlozeny = json
    const r = await fetch('/__model/nabytek', { method: 'POST', body: json }).catch(() => null)
    $('#ulozeno').textContent = r?.ok ? `Uloženo do src/dum/nabytek.json (${new Date().toLocaleTimeString('cs')})` : 'Uložení do souboru selhalo – změny jsou jen v prohlížeči.'
  }, 400)
}

function ukazKontrolu() {
  const n = zkontroluj(dum, KATALOG)
  const chyb = n.filter((x) => x.uroven === 'chyba').length
  const var_ = n.filter((x) => x.uroven === 'varovani').length
  $('#pocetNalezu').textContent = chyb || var_ ? `(${chyb} chyb, ${var_} varování)` : '✓'
  $('#nalezy').innerHTML = n.map((x) => `<li class="${x.uroven}">${x.text}</li>`).join('') || '<li class="info">Bez nálezů.</li>'
}

// ─────────────── URL: ?pohled=shora&podlazi=1NP&rez=1&mrizka=1&podklad=1&cas=2026-06-21T15:00&panel=0 ───────────────
function zapisUrl() {
  const u = new URLSearchParams(location.search)
  u.set('pohled', v.aktualniPohled)
  u.set('podlazi', v.aktualniVolby.rezim)
  u.set('rez', v.aktualniVolby.rez ? '1' : '0')
  history.replaceState(null, '', `?${u}`)
}
function ctiUrl() {
  const u = new URLSearchParams(location.search)
  const b = (k: string) => (u.has(k) ? u.get(k) === '1' : undefined)
  const rezim = u.get('podlazi') ?? undefined
  if (rezim) $<HTMLSelectElement>('#rezim').value = rezim
  if (u.has('rez')) $<HTMLInputElement>('#rez').checked = u.get('rez') === '1'
  if (u.has('mrizka')) $<HTMLInputElement>('#mrizka').checked = u.get('mrizka') === '1'
  if (u.has('popisky')) zmenPopisky({ vse: u.get('popisky') === '1' }, false)
  if (u.has('okoli')) $<HTMLInputElement>('#okoli').checked = u.get('okoli') === '1'
  if (u.has('podklad') && $('#podklad')) $<HTMLInputElement>('#podklad').checked = u.get('podklad') === '1'
  if (u.get('panel') === '0') document.body.classList.add('bez-panelu')
  const ch = u.get('chuze') // chuze=1 nebo chuze=x,z,smer (smer ve stupních, 0 = nahoru na výkrese)
  if (ch) setTimeout(() => {
    const [x, z, st] = ch.split(',').map(Number)
    v.nastavChuzi(true, ch.includes(',') ? [x, z] : undefined, st || 0)
  }, 50)
  v.nastav({ rezim, rez: b('rez'), mrizka: b('mrizka'), okoli: b('okoli'), podklad: b('podklad'), teren: b('teren'), cas: u.get('cas') ?? undefined, pohled: (u.get('pohled') as Pohled) ?? undefined })
}

// ─────────────── start ───────────────
function nactiDum(d: Dum, prvni: boolean) {
  dum = d
  let nabytek = d.nabytek ?? []
  // ve zveřejněné verzi mají přednost úpravy uložené v prohlížeči
  if (!VYVOJ) {
    const ulozeny = localStorage.getItem(klicUlozeni())
    if (ulozeny) nabytek = JSON.parse(ulozeny)
  }
  const stareVolby = v.aktualniVolby
  v.nastavDum(d)
  if (prvni || JSON.stringify(nabytek) !== posledniUlozeny) v.nastavNabytek(nabytek)
  if (prvni) {
    postavPanel()
    postavListu()
    ctiUrl()
    oznacPodlazi()
    void v.nactiOkoli().catch((e) => console.warn('Okolí se nepodařilo načíst:', e))
  } else {
    v.nastavVolby(stareVolby)
    // panel znovu kvůli novým podlažím / názvu, volby zůstanou
    const rezim = stareVolby.rezim
    postavPanel()
    $<HTMLSelectElement>('#rezim').value = rezim
    $<HTMLInputElement>('#rez').checked = stareVolby.rez
    $<HTMLInputElement>('#okoli').checked = stareVolby.okoli
    $('#radekOkoli').hidden = !v.maOkoli
    postavListu()
  }
  ukazKontrolu()
  document.title = `${d.nazev} – 3D model`
}
nactiDum(DUM, true)
v.nastavKompas($('#kompas'))
$('#kompas').onclick = () => v.natocNaSever()
$('#kompas').hidden = !dum.poloha

// úprava dat v src/dum/ se projeví hned, bez ztráty pohledu
if (import.meta.hot)
  import.meta.hot.accept('./dum/dum', (m) => {
    if (m) nactiDum((m as unknown as { DUM: Dum }).DUM, false)
  })

$('#panelBtn').addEventListener('click', () => document.body.classList.toggle('bez-panelu'))
