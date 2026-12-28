// Stavební kameny panelů. Kliknutí obsluhuje `data-a` (akce) + `data-v` (hodnota), posuvníky a políčka `data-i` – viz main.ts.
import { t } from './morf'
import { U } from './stav'

const svg = (obsah: string, w = 14) => `<svg viewBox="0 0 16 16" width="${w}" height="${w}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round">${obsah}</svg>`
export const IKONY = {
  vrstvy: svg('<path d="M8 2l6 3.2-6 3.2-6-3.2zM2 8.2l6 3.2 6-3.2M2 11l6 3.2 6-3.2"/>'),
  tecky: svg('<g fill="currentColor" stroke="none"><circle cx="3.2" cy="8" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="12.8" cy="8" r="1.5"/></g>', 15),
  tuzka: svg('<path d="M10.6 2.4l3 3-8.1 8.1-3.6.6.6-3.6zM9.2 3.8l3 3"/>', 15),
  katalog: svg('<rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><path d="M11.5 9v5M9 11.5h5"/>'),
  zpet: svg('<path d="M6 3L2.5 6.5 6 10M2.5 6.5H10a3.5 3.5 0 0 1 0 7H7"/>'),
  znovu: svg('<path d="M10 3l3.5 3.5L10 10M13.5 6.5H6a3.5 3.5 0 0 0 0 7h3"/>'),
  shora: svg('<rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/><path d="M8 5v6M5 8h6"/>'),
  blesk: svg('<path d="M9.2 1.5L3.5 9h4l-1 5.5L12.5 7h-4z"/>'),
  pravitko: svg('<rect x="1.2" y="5" width="13.6" height="6" rx="1"/><path d="M4 5v2.4M6.5 5v1.6M9 5v2.4M11.5 5v1.6"/>', 15),
}
export const PANACEK = (v = 16) => `<svg viewBox="0 0 16 20" width="${v * 0.8}" height="${v}" aria-hidden="true"><g fill="#f5a524" stroke="#9a5b00" stroke-width=".8" stroke-linejoin="round"><circle cx="8" cy="3.4" r="2.6"/><path d="M4.3 7.6c0-.9.7-1.5 1.6-1.5h4.2c.9 0 1.6.6 1.6 1.5v5.2c0 .6-.5 1-1 1h-.6l-.4 5.1H6.3l-.4-5.1h-.6c-.5 0-1-.4-1-1z"/></g></svg>`

const atr = (a: string, v?: string) => `data-a="${a}"${v === undefined ? '' : ` data-v="${t(v)}"`}`

/** Vypínač; `akce` dostane opačný stav jako hodnotu 1/0. */
export const prepinac = (zap: boolean, akce: string, title: string) => `<button class="toggle-sw ${zap ? 'on' : ''}" role="switch" aria-checked="${zap}" aria-label="${t(title)}" title="${t(title)}" ${atr(akce, zap ? '0' : '1')}><span></span></button>`
export const radek = (label: string, obsah: string) => `<div class="p-radek"><span>${label}</span>${obsah}</div>`
export const seg = (akce: string, volby: [string, string, string?][], zvolena: string) =>
  `<div class="seg mini">${volby.map(([k, n, tip]) => `<button class="${k === zvolena ? 'on' : ''}" aria-pressed="${k === zvolena}" title="${t(tip ?? '')}" ${atr(akce, k)}>${n}</button>`).join('')}</div>`
export const cip = (ikona: string, nazev: string, tip: string, zap: boolean, akce: string, v?: string) =>
  `<button class="chip-prep ${zap ? 'on' : ''}" aria-pressed="${zap}" title="${t(tip)}" ${atr(akce, v)}><span aria-hidden="true">${ikona}</span>${nazev}</button>`
export const tlacitko = (text: string, akce: string, v?: string, trida = '', tip = '') => `<button class="chip-btn ${trida}" title="${t(tip)}" ${atr(akce, v)}>${text}</button>`

/** Část panelu s nadpisem; sbalitelná si pamatuje, jestli je otevřená. */
export function skupina(nazev: string, obsah: () => string, o: { sbalitelna?: boolean; souhrn?: string; extra?: string } = {}) {
  const ot = !o.sbalitelna || U.otevrene.has(nazev)
  const hlava = o.sbalitelna
    ? `<div class="p-skup-head" role="button" tabindex="0" aria-expanded="${ot}" ${atr('rozbal', nazev)}><span><i class="p-skup-sipka">${ot ? '▾' : '▸'}</i>${nazev}</span>${ot ? '' : `<span class="p-skup-souhrn">${o.souhrn ?? ''}</span>`}</div>`
    : `<div class="p-skup-head"><span>${nazev}</span>${o.extra ?? ''}</div>`
  return `<section class="p-skup ${o.sbalitelna ? 'sbalitelna' : ''} ${ot ? '' : 'sbalena'}" data-k="${t(nazev)}">${hlava}${ot ? obsah() : ''}</section>`
}

/** Řádek vrstvy: přepínač, u zapnuté „více“ s legendou, souhrnem a nastavením. */
export function vrstva(o: { ikona: string; nazev: string; klavesa?: string; zap: boolean; akce: string; legenda?: string; souhrn?: string; obsah?: () => string }) {
  const vice = U.otevrene.has(`vrstva ${o.nazev}`)
  return `<div class="vrstva ${o.zap ? 'on' : ''}" data-k="${o.nazev}">
    <div class="vrstva-head">
      <span class="vrstva-ico" aria-hidden="true">${o.ikona}</span>
      <span class="vrstva-nazev" ${atr(o.akce, o.zap ? '0' : '1')}>${o.nazev}${o.klavesa ? `<kbd>${o.klavesa}</kbd>` : ''}</span>
      ${o.zap ? `<button class="vrstva-vice ${vice ? 'on' : ''}" aria-expanded="${vice}" title="Legenda, nastavení a podrobnosti" ${atr('rozbal', `vrstva ${o.nazev}`)}>${vice ? 'méně' : 'více'}</button>` : ''}
      ${prepinac(o.zap, o.akce, o.nazev)}
    </div>
    ${o.zap && vice ? `<div class="vrstva-telo">${o.legenda ? `<div class="lux">${o.legenda}</div>` : ''}${o.souhrn ?? ''}${o.obsah ? `<div class="vrstva-detail">${o.obsah()}</div>` : ''}</div>` : ''}
  </div>`
}
export const pas = (pozadi: string, popisky: (string | number)[]) => `<div class="lux-pas" style="background: ${pozadi}"></div><div class="lux-popisky">${popisky.map((p) => `<span>${String(p).replace('.', ',')}</span>`).join('')}</div>`
export const souhrn = (stav: '' | 'ok' | 'hranice' | 'malo', text: string) => `<div class="lux-souhrn ${stav}">${text}</div>`
export const vysledek = (ikona: string, nazev: string, hodnota: string, o: { stav?: string; misto?: string; tip?: string } = {}) =>
  `<div class="lux-radek" title="${t(o.tip ?? '')}" ${o.misto ? atr('misto', o.misto) : ''}><i class="${o.stav ? `lux-${o.stav}` : ''}">${ikona}</i><span>${t(nazev)}</span><span class="muted">${hodnota}</span></div>`

export const cislo = (n: number, mist = 1) => n.toLocaleString('cs-CZ', { minimumFractionDigits: mist, maximumFractionDigits: mist })
export const procent = (x = 0) => `${Math.round(x * 100)} %`
export const tvar = (n: number, j: string, m: string, g: string) => `${n} ${n === 1 ? j : n > 1 && n < 5 ? m : g}`
export const hhmm = (m: number) => `${Math.floor(m / 60)}:${String(Math.round(m) % 60).padStart(2, '0')}`
