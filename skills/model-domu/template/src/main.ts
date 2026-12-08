// Ovládací panel prohlížeče. Data domu jsou v src/dum/dum.ts, 3D engine v src/engine/.
import './styles.css'
import type { Dum, Polozka } from './engine/typy'
import { Prohlizec, type Pohled } from './engine/viewer'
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
    $<HTMLButtonElement>('#chuze').classList.toggle('on', zap)
    if (zap) {
      $<HTMLSelectElement>('#rezim').value = 'cely'
      $<HTMLInputElement>('#rez').checked = false
    }
  },
})
;(window as unknown as { model: Prohlizec }).model = v // pro ovládání z konzole / automatizace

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
      <label class="chk"><input type="checkbox" id="popisky" checked> Popisky místností (u jednoho podlaží)</label>
      <label class="chk"><input type="checkbox" id="teren" checked> Terén a okolí</label>
      <label class="chk"><input type="checkbox" id="mrizka"> Mřížka 1 m se souřadnicemi</label>
      ${VYVOJ && dum.podklady?.length ? `<label class="chk"><input type="checkbox" id="podklad"> Výkres pod modelem</label><input type="range" id="podkladOp" min="0.1" max="1" step="0.05" value="0.6" title="průhlednost výkresu">` : ''}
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
      <label class="chk"><input type="checkbox" id="stiny" checked> Stíny</label>
    </section>
    <section>
      <h2>Nástroje</h2>
      <label class="chk"><input type="checkbox" id="meri"> Měřit (klik – klik, Shift = podél osy)</label>
      <div id="mereni" class="pozn"></div>
    </section>
    <section>
      <h2>Nábytek a zahrada</h2>
      <label class="chk"><input type="checkbox" id="upravy"> Upravovat (táhni myší, R otočit, Del smazat)</label>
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
    <section class="pozn">Myš: levé = otáčet, pravé = posun, kolečko = zoom, dvojklik = střed otáčení. Klik na stěnu / okno ukáže rozměry, na dveře je otevře.</section>
  `
  const chk = (id: string) => $<HTMLInputElement>('#' + id)
  chk('rezim').addEventListener('change', () => {
    const rezim = chk('rezim').value
    v.nastavVolby({ rezim, rez: rezim !== 'cely' && chk('rez').checked })
    if (rezim !== 'cely' && v.aktualniPohled === 'perspektiva' && !chk('rez').checked) {
      chk('rez').checked = true
      v.nastavVolby({ rez: true })
    }
    v.nastavPopisky(chk('popisky').checked)
    if (chk('podklad')?.checked) v.nastavPodklad(true)
    zapisUrl()
  })
  chk('rez').addEventListener('change', () => {
    v.nastavVolby({ rez: chk('rez').checked && chk('rezim').value !== 'cely' })
    zapisUrl()
  })
  chk('popisky').addEventListener('change', () => v.nastavPopisky(chk('popisky').checked))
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
  if (u.has('popisky')) $<HTMLInputElement>('#popisky').checked = u.get('popisky') === '1'
  if (u.has('podklad') && $('#podklad')) $<HTMLInputElement>('#podklad').checked = u.get('podklad') === '1'
  if (u.get('panel') === '0') document.body.classList.add('bez-panelu')
  const ch = u.get('chuze') // chuze=1 nebo chuze=x,z,smer (smer ve stupních, 0 = nahoru na výkrese)
  if (ch) setTimeout(() => {
    const [x, z, st] = ch.split(',').map(Number)
    v.nastavChuzi(true, ch.includes(',') ? [x, z] : undefined, st || 0)
  }, 50)
  v.nastav({ rezim, rez: b('rez'), mrizka: b('mrizka'), popisky: b('popisky'), podklad: b('podklad'), teren: b('teren'), cas: u.get('cas') ?? undefined, pohled: (u.get('pohled') as Pohled) ?? undefined })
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
    ctiUrl()
  } else {
    v.nastavVolby(stareVolby)
    // panel znovu kvůli novým podlažím / názvu, volby zůstanou
    const rezim = stareVolby.rezim
    postavPanel()
    $<HTMLSelectElement>('#rezim').value = rezim
    $<HTMLInputElement>('#rez').checked = stareVolby.rez
  }
  ukazKontrolu()
  document.title = `${d.nazev} – 3D model`
}
nactiDum(DUM, true)
v.nastavKompas($('#kompas'))
$('#kompas').hidden = !dum.poloha

// úprava dat v src/dum/ se projeví hned, bez ztráty pohledu
if (import.meta.hot)
  import.meta.hot.accept('./dum/dum', (m) => {
    if (m) nactiDum((m as unknown as { DUM: Dum }).DUM, false)
  })

$('#panelBtn').addEventListener('click', () => document.body.classList.toggle('bez-panelu'))
void h
