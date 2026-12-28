// Katalog objektů: hledání, skupiny, náhledy a přidání do modelu.
import { KATALOG } from '../nabytek/katalog'
import { hotovyNahled, nahled } from '../nabytek/nahledy'
import { t } from './morf'
import { M, U, podlaziVzestupne, pracovniPodlazi } from './stav'
import { cislo, prepinac, tlacitko } from './prvky'

const SKUPINY = [...new Set(Object.values(KATALOG).map((x) => x.skupina))]
const bezDiakritiky = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const rozmer = (x: { w: number; d: number }) => `${cislo(x.w, 2).replace(/,?0+$/, '')} × ${cislo(x.d, 2).replace(/,?0+$/, '')} m`

export function otevriGalerii() {
  U.galerie = { typ: U.galerie?.typ ?? 'kreslo', skupina: 'Obývání', hledat: '', kam: pracovniPodlazi(), nastaveni: false }
}
const obrazek = (typ: string, trida = '') => {
  const url = hotovyNahled(typ)
  return `<span class="nahled ${trida}" ${url === undefined ? `data-nahled="${typ}"` : ''}>${url ? `<img src="${url}" alt="" draggable="false">` : `<span class="nahled-ceka">${url === '' ? '·' : '…'}</span>`}</span>`
}

/** Náhledy se kreslí, až když je karta vidět. */
export function hlidejNahledy(koren: Element, prekresli: () => void) {
  const io = new IntersectionObserver((e) => {
    for (const z of e) {
      const typ = (z.target as HTMLElement).dataset.nahled
      if (!z.isIntersecting || !typ) continue
      io.unobserve(z.target)
      void nahled(typ).then(prekresli)
    }
  })
  return () => koren.querySelectorAll('[data-nahled]').forEach((el) => io.observe(el))
}

export function galerie() {
  const G = U.galerie
  if (!G) return ''
  const q = bezDiakritiky(G.hledat.trim())
  const polozky = Object.entries(KATALOG).filter(([k, x]) => (q ? bezDiakritiky(`${x.nazev} ${x.skupina} ${k}`).includes(q) : !G.skupina || x.skupina === G.skupina))
  const V = KATALOG[G.typ], zamcene = M.v.stav.polozky.filter((p) => p.zamceno).length
  return `<div class="galerie" data-k="galerie"><div class="galerie-karta" data-tazeni role="dialog" aria-label="Katalog objektů">
    <div class="galerie-head"><strong>Katalog</strong><input type="search" placeholder="Hledat (lavice, záhon, lampa)" aria-label="Hledat v katalogu" value="${t(G.hledat)}" data-i="hledat">
      <button class="panel-btn ${G.nastaveni ? 'aktivni' : ''}" data-a="nastaveniUprav" aria-expanded="${G.nastaveni}" title="Nastavení úprav" aria-label="Nastavení úprav">⚙</button><button class="panel-btn" data-a="galerie" title="Zavřít (Esc)" aria-label="Zavřít">✕</button></div>
    ${G.nastaveni ? `<div class="galerie-nastaveni"><span>Přichytávat po 5 cm ${prepinac(M.v.stav.prichytit, 'prichytit', 'Přichytávání při tažení')}</span><span>🔒 Zamčené kusy: ${zamcene || 'žádné'} ${zamcene ? tlacitko('Odemknout vše', 'odemkni') : ''}</span><span>${U.potvrdit === 'vychozi' ? `Vrátit původní rozmístění? ${tlacitko('Ano, vrátit', 'vychozi', undefined, 'del')}` : tlacitko('↺ Původní rozmístění', 'potvrd', 'vychozi')}</span></div>` : ''}
    <div class="galerie-skupiny"><button class="${!G.skupina && !q ? 'on' : ''}" data-a="skupina" data-v="">Vše</button>${SKUPINY.map((s) => `<button class="${G.skupina === s && !q ? 'on' : ''}" data-a="skupina" data-v="${s}">${s}</button>`).join('')}</div>
    <div class="galerie-mrizka" data-k="${q}|${G.skupina}">${polozky.map(([k, x]) => `<button class="galerie-polozka ${k === G.typ ? 'on' : ''}" data-k="${k}" data-a="typ" data-v="${k}" title="${t(x.nazev)}">${obrazek(k)}<span class="galerie-nazev">${t(x.nazev)}</span><span class="galerie-rozmer">${rozmer(x)}</span></button>`).join('') || '<p class="p-pozn">Nic neodpovídá hledání.</p>'}</div>
    ${V ? `<div class="galerie-pata">${obrazek(G.typ, 'velky')}<div class="galerie-info"><b>${t(V.nazev)}</b><span>${V.skupina} · ${rozmer(V)}</span>
      ${V.venku ? '<span>Přidá se na zahradu.</span>' : `<label class="galerie-kam">Kam <select data-i="kam">${[...podlaziVzestupne().map((p) => [p.id, p.nazev]), ['venku', 'Ven']].map(([k, n]) => `<option value="${t(k)}" ${k === G.kam ? 'selected' : ''}>${t(n)}</option>`).join('')}</select></label>`}</div>
      <button class="galerie-cta" data-a="pridej">＋ Přidat do modelu</button></div>` : ''}
  </div></div>`
}
