// Panel Čas: hodina, měsíc, rok a zahrada v čase.
import { vychodZapad } from '../engine/slunce'
import { LETOS, let_ } from '../nabytek/druhy'
import { M, U } from './stav'
import { t } from './morf'
import { hhmm, prepinac, skupina, tlacitko } from './prvky'

export const MESICE = ['led', 'úno', 'bře', 'dub', 'kvě', 'čvn', 'čvc', 'srp', 'zář', 'říj', 'lis', 'pro']
export const ROK_MIN = Math.floor(LETOS) - 2, ROK_MAX = Math.floor(LETOS) + 30
export const minuty = (d: Date) => d.getHours() * 60 + d.getMinutes()
export const denVRoce = (d: Date) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(d.getFullYear(), 0, 1).getTime()) / 864e5) + 1

const OBDOBI: [number, number, string, string, string][] = [
  [1, 80, '❄️', 'zima', '#c9d8ec'], [80, 172, '🌱', 'jaro', '#c8e4ae'], [172, 266, '☀️', 'léto', '#fbe09a'], [266, 355, '🍂', 'podzim', '#efc497'], [355, 367, '❄️', 'zima', '#c9d8ec'],
]
const obdobi = (den: number) => OBDOBI.find(([a, b]) => den >= a && den < b) ?? OBDOBI[0]
const pct = (x: number) => `${(Math.min(1, Math.max(0, x)) * 100).toFixed(2)}%`

function osaDne(min: number, vychod: number | null, zapad: number | null) {
  const noc = '#26324d', sou = '#e8a06a', den = '#fde7a6', p = (m: number) => pct(m / 1440)
  const pozadi = vychod === null || zapad === null ? den : `linear-gradient(90deg, ${noc} 0%, ${noc} ${p(vychod - 45)}, ${sou} ${p(vychod)}, ${den} ${p(vychod + 60)}, ${den} ${p(zapad - 60)}, ${sou} ${p(zapad)}, ${noc} ${p(zapad + 45)}, ${noc} 100%)`
  const znacka = (m: number | null, trida: string, sipka: string, tip: string) => (m === null ? '' : `<button class="osa-mark ${trida}" style="left: ${p(m)}" data-a="minuty" data-v="${m}" title="${tip}">${sipka} ${hhmm(m)}</button>`)
  return `<div class="osa"><div class="osa-pas" style="background: ${pozadi}">${[6, 12, 18].map((h) => `<i class="osa-tick" style="left: ${p(h * 60)}"></i>`).join('')}</div>
    <input class="osa-range" type="range" min="0" max="1435" step="5" value="${min}" data-i="minuty" aria-label="Hodina" aria-valuetext="${hhmm(min)}">
    <div class="osa-popisky">${znacka(vychod, 'vychod', '↑', 'Východ slunce')}${znacka(zapad, 'zapad', '↓', 'Západ slunce')}</div></div>`
}
function osaRoku(den: number) {
  const p = (d: number) => pct((d - 1) / 365), ted = obdobi(den)[3]
  return `<div class="osa rocni"><div class="osa-pas">${OBDOBI.map(([a, b, , n, c]) => `<i class="osa-obdobi ${n === ted ? 'on' : ''}" style="left: ${p(a)}; width: ${pct((b - a) / 365)}; background: ${c}"></i>`).join('')}${MESICE.slice(1).map((_, i) => `<i class="osa-tick" style="left: ${p(denVRoce(new Date(2027, i + 1, 1)))}"></i>`).join('')}</div>
    <input class="osa-range" type="range" min="1" max="365" value="${Math.min(365, den)}" data-i="den" aria-label="Den v roce"></div>`
}
const hraj = (co: 'den' | 'rok' | 'roky', tip: string) => `<button class="panel-btn play ${U.prehrava === co ? 'aktivni' : ''}" aria-pressed="${U.prehrava === co}" data-a="prehraj" data-v="${co}" title="${tip}" aria-label="${tip}">${U.prehrava === co ? '⏸' : '▶'}</button>`
const vypinac = (nazev: string, zap: boolean, akce: string, tip: string) => `<span class="cas-stiny">${nazev} ${prepinac(zap, akce, tip)}</span>`

export function panelCas() {
  const s = M.v.stav, d = s.cas, min = minuty(d), den = denVRoce(d), pol = M.dum.poloha ?? { lat: 49.8, lon: 15.5 }
  const vz = vychodZapad(d, pol.lat, pol.lon), O = obdobi(den), stromy = () => M.v.prehledStromu()
  const delka = vz.vychod !== null && vz.zapad !== null ? `Délka dne ${Math.floor((vz.zapad - vz.vychod) / 60)} h ${Math.round((vz.zapad - vz.vychod) % 60)} min` : ''
  return `<div class="model3d-panel dolni-pop" role="dialog" aria-label="Čas" data-k="cas"><div class="panel-body">
    ${skupina('Hodina', () => `
      <div class="slunce-info"><strong class="cas">${hhmm(min)}</strong><span>${s.slunce ? '' : 'bez slunce – rovnoměrné světlo'}</span>${tlacitko('Teď', 'ted', undefined, '', 'Dnešní den a hodina')}${hraj('den', 'Přehrát celý den')}</div>
      ${osaDne(min, vz.vychod, vz.zapad)}
      <div class="cas-pata"><span class="muted">${delka}</span>
        ${vypinac('Slunce', s.slunce, 'slunce', 'Skutečná poloha slunce podle data a hodiny; vypnuto = rovnoměrné světlo (S)')}
        ${s.slunce ? vypinac('Stíny', s.stiny, 'stiny', 'Stíny (H)') : ''}
        ${s.slunce ? vypinac('Popisky', s.popisky.vse && s.popisky.slunce, 'popisekSlunce', 'Štítky východ, poledne a západ v modelu') : ''}
      </div>`)}
    ${skupina('Měsíc', () => `
      <div class="slunce-info"><strong class="cas cas-datum">${d.getDate()}. ${d.getMonth() + 1}.</strong><span>${O[2]} ${O[3]}</span>${hraj('rok', 'Přehrát rok – rašení, květy, plody a opad listí')}</div>
      ${osaRoku(den)}`)}
    ${skupina('Rok', () => `
      <div class="slunce-info"><strong class="cas">${d.getFullYear()}</strong><span></span>${hraj('roky', 'Přehrát roky – stromy rostou (G)')}</div>
      <input class="den-range" type="range" min="${ROK_MIN}" max="${ROK_MAX}" value="${d.getFullYear()}" data-i="rok" title="Rok (klávesy , a .)" aria-label="Rok">`)}
    ${skupina('Zahrada', () => {
      const l = stromy()
      if (!l.length) return '<p class="p-pozn">Na pozemku nejsou žádné stromy. Přidáte je v úpravách (E).</p>'
      return `<div class="stromy-seznam">${l.map((x) => {
        const [a, b] = [x.veky[0], x.veky[x.veky.length - 1]].map((n) => Math.round(n ?? 0))
        return `<div class="strom-radek" title="${t(`${x.latin} – ${x.pozn}`)}"><span class="strom-ikona">${x.ikona}</span><span class="strom-nazev">${t(x.nazev)}${x.veky.length > 1 ? ` ${x.veky.length}×` : ''}</span><span class="strom-vek">${x.veky.length ? (a === b ? let_(a) : `${a}–${let_(b)}`) : ''}</span><span class="strom-stav">${t(x.text)}</span></div>`
      }).join('')}</div>`
    }, { sbalitelna: true })}
  </div></div>`
}
