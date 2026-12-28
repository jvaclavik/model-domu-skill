// Panel Vrstvy: popisky, rozbory domu a pozemku, zobrazení a rozvody.
import { gradient, ROZVODY, STUPNICE_POHYBU } from '../engine/mapy'
import { maOkoliProRozbor, SKALA_POZEMKU, STUPNICE_SVETLA, STUPNICE_TEPLA, type StavMistnosti } from '../engine/rozbory'
import type { DruhRozvodu } from '../engine/typy'
import type { Popisky } from '../engine/viewer'
import { M, U, VYVOJ } from './stav'
import { t } from './morf'
import { cip, cislo, pas, prepinac, procent, radek, seg, souhrn, tvar, vrstva, vysledek } from './prvky'

const POPISKY: [Exclude<keyof Popisky, 'vse'>, string, string, string][] = [
  ['mistnosti', '🚪', 'Místnosti', 'Názvy a plochy místností při zobrazení jednoho podlaží (Shift + P)'],
  ['objekty', '🛋', 'Objekty', 'Nábytek, stromy a další objekty (N)'],
  ['slunce', '☀️', 'Slunce', 'Východ, poledne a západ'],
  ['hodnoty', '🌡', 'Hodnoty', 'Teplota a světlo v místnostech při zapnuté vrstvě'],
  ['pohyb', '🚶', 'Pohyb', 'Úzká místa při zapnuté průchodnosti'],
]
export const druhyRozvodu = () => (Object.keys(ROZVODY) as DruhRozvodu[]).filter((k) => M.dum.rozvody?.some((r) => r.druh === k))

export function pocetVrstev() {
  const { vrstvy: w, rozvody } = M.v.stav
  return [w.teplo.zap, w.svetlo.zap, w.pohyb.zap, w.pozemek.soukromi, w.pozemek.hluk, ...Object.values(rozvody)].filter(Boolean).length
}
const nejhorsi = (stavy: StavMistnosti[]) => (stavy.includes('malo') ? 'malo' : stavy.includes('hranice') ? 'hranice' : 'ok')
const stred = (b: [number, number][]) => [0, 1].map((i) => b.reduce((s, p) => s + p[i], 0) / b.length)
const misto = (podlazi: string, body: [number, number][]) => [podlazi, ...stred(body)].join('|')

function teplo() {
  const { zap, topeni, pocasi } = M.v.stav.vrstvy.teplo, v = M.v.stav.vysledky.teplo
  const horko = v?.mistnosti.filter((m) => m.stav !== 'ok' && m.teplota > m.cil).length ?? 0, zima = v?.mistnosti.filter((m) => m.stav !== 'ok' && m.teplota <= m.cil).length ?? 0
  const kw = (w: number) => `${cislo(w / 1000)} kW`
  return vrstva({
    ikona: '🌡', nazev: 'Teplo', zap, akce: 'teplo',
    legenda: pas(gradient(STUPNICE_TEPLA), STUPNICE_TEPLA.map(([x]) => `${x}`)),
    souhrn: v && souhrn(nejhorsi(v.mistnosti.map((m) => m.stav)), horko ? `Přehřívá se ${tvar(horko, 'místnost', 'místnosti', 'místností')}` : zima ? `Chladno: ${tvar(zima, 'místnost', 'místnosti', 'místností')}` : 'Všude příjemně'),
    obsah: () => `
      ${radek('Topení', seg('topeni', [['auto', 'Auto', 'Topí se, když je venku průměrně pod 13 °C'], ['zap', 'Topí', 'Termostaty zapnuté'], ['vyp', 'Netopí', 'Jen slunce a teplo od lidí a spotřebičů']], topeni))}
      ${radek('Počasí', seg('pocasi', [['jasno', '☀ Jasno'], ['zatazeno', '☁ Zataženo']], pocasi))}
      ${v ? `<div class="lux-vysledky">
        ${vysledek('🌡', 'Venku teď', `${cislo(v.venku)} °C (průměr dne ${cislo(v.prumer)})`)}
        ${vysledek('♨', v.topiSe ? 'Topí se' : 'Netopí se', v.topiSe ? kw(v.vykon) : topeni === 'auto' ? 'mimo topnou sezónu' : '')}
        ${vysledek('❄', 'Ztráta při −12 °C', kw(v.ztrata), { tip: 'Výkon potřebný k udržení teplot v mrazu, bez slunce' })}
        ${v.mistnosti.map((m) => vysledek(m.stav === 'ok' ? '✓' : m.teplota > m.cil ? '🔥' : '❄', m.zona.jmeno, `${cislo(m.teplota)} °C`, { stav: m.stav, misto: misto(m.zona.m.podlazi, m.zona.body), tip: `Cíl ${m.cil} °C${m.slunce > 20 ? ` · slunce ${Math.round(m.slunce)} W` : ''}${m.topeni > 5 ? ` · topení ${Math.round(m.topeni)} W` : ''}` })).join('')}
      </div>` : ''}
      <p class="p-pozn">Odhad pro zvolený den a hodinu: ztráty stěnami, okny a větráním, slunce podle orientace oken a topení s termostatem. V létě počítá se zataženými závěsy a otevřenými okny. Venkovní teploty jsou průměry pro Česko. Není to projekt vytápění.</p>`,
  })
}
function osvetleni() {
  const { zap, zdroj } = M.v.stav.vrstvy.svetlo, v = M.v.stav.vysledky.svetlo, malo = v?.mistnosti.filter((m) => m.stav !== 'ok').length ?? 0
  return vrstva({
    ikona: '💡', nazev: 'Osvětlení', klavesa: 'K', zap, akce: 'svetlo',
    legenda: pas(gradient(STUPNICE_SVETLA), STUPNICE_SVETLA.map(([x]) => x)),
    souhrn: v && souhrn(nejhorsi(v.mistnosti.map((m) => m.stav)), malo ? `Málo světla: ${malo} z ${tvar(v.mistnosti.length, 'místnosti', 'místností', 'místností')}` : 'Dost světla ve všech místnostech'),
    obsah: () => `
      ${seg('zdrojSvetla', [['svetla', '💡 Světla'], ['denni', '☀ Denní světlo'], ['obe', 'Obojí']], zdroj)}
      ${v ? `<div class="lux-vysledky">${v.mistnosti.map((m) => vysledek(m.stav === 'ok' ? '✓' : m.stav === 'hranice' ? '≈' : '✗', m.zona.jmeno, `${Math.round(m.lx)} lx, stačí ${m.cil}`, { stav: m.stav, misto: misto(m.zona.m.podlazi, m.zona.body) })).join('')}</div>` : ''}
      <p class="p-pozn">✓ dost · ≈ na hraně · ✗ málo. Počítá se ve výšce stolu (0,85 m) z rozsvícených svítidel (L) a z denního světla okny.</p>`,
  })
}
function pozemek() {
  const n = M.v.stav.vrstvy.pozemek, v = M.v.stav.vysledky.pozemek, barvy = `linear-gradient(90deg, ${SKALA_POZEMKU.join(', ')})`
  if (!maOkoliProRozbor(M.dum)) return ''
  return `<div class="vrstvy-skup">Na pozemku</div>
    ${vrstva({
      ikona: '👁', nazev: 'Soukromí', zap: n.soukromi, akce: 'soukromi',
      legenda: pas(barvy, n.hluk ? ['na očích, hluk', 'soukromí i klid'] : ['na očích', 'soukromé']),
      souhrn: v?.soukrome !== undefined ? souhrn('', `Soukromé ${procent(v.soukrome)} · na očích ${procent(v.naOcich)}`) : '',
      obsah: () => `
        ${seg('oci', [['0', '🪑 Sedím', 'Oči ve výšce 1,15 m'], ['1', '🧍 Stojím', 'Oči ve výšce 1,6 m']], n.stojim ? '1' : '0')}
        <div class="tags"><button class="${n.zUlice ? 'on' : ''}" aria-pressed="${n.zUlice}" data-a="zUlice">${n.zUlice ? '✓ ' : ''}Z ulice</button><button class="${n.odSousedu ? 'on' : ''}" aria-pressed="${n.odSousedu}" data-a="odSousedu">${n.odSousedu ? '✓ ' : ''}Od sousedů</button></div>
        <p class="p-pozn">Odkud je na zahradu vidět – z chodníku a z domů sousedů. Dům, ploty, živé ploty a stromy výhledu brání.</p>`,
    })}
    ${vrstva({
      ikona: '🔊', nazev: 'Hluk', zap: n.hluk, akce: 'hluk',
      legenda: n.soukromi ? '' : pas(barvy, ['62 dB', '42 dB']),
      souhrn: v?.klidne !== undefined ? souhrn('', `Klid pod 50 dB na ${procent(v.klidne)} zahrady`) : '',
      obsah: () => `
        ${v?.dbMin !== undefined ? `<div class="lux-vysledky">${vysledek('~', 'Rozpětí', `${Math.round(v.dbMin)}–${Math.round(v.dbMax ?? 0)} dB`)}</div>` : ''}
        <p class="p-pozn">Hluk z ulice; dům, zdi a plné ploty ho tlumí.${n.soukromi ? ' Se zapnutým soukromím se obojí ukazuje na společné škále.' : ''}</p>`,
    })}`
}
function pohyb() {
  const n = M.v.stav.vrstvy.pohyb, v = M.v.stav.vysledky.pohyb
  const km = (m: number) => (m >= 1000 ? `${cislo(m / 1000)} km` : `${Math.round(m)} m`)
  return `<div class="vrstvy-skup">Pohyb</div>${vrstva({
    ikona: '🚶', nazev: 'Průchodnost', zap: n.zap, akce: 'pohyb',
    legenda: pas(gradient(STUPNICE_POHYBU), ['občas', 'nejvíc průchodů']),
    souhrn: v && souhrn(v.nedostupne.length ? 'malo' : v.hrdla.length ? 'hranice' : 'ok', v.nedostupne.length ? `Nedá se dojít: ${v.nedostupne.map(t).join(', ')}` : v.hrdla.length ? tvar(v.hrdla.length, 'úzké místo', 'úzká místa', 'úzkých míst') : 'Všude se pohodlně projde'),
    obsah: () => `
      ${seg('leto', [['1', '☀️ Léto', 'Víc času venku'], ['0', '❄️ Zima', 'Zahrada jen občas']], n.leto ? '1' : '0')}
      ${radek('Lidí v domácnosti', `<input type="number" min="1" max="10" value="${n.osob}" data-i="osob" aria-label="Lidí v domácnosti">`)}
      ${v ? `<div class="lux-vysledky">${vysledek('↔', 'Cest za den', String(Math.round(v.cest)))}${vysledek('👣', 'Nachodí se', `${km(v.metru)} za den`)}${v.hrdla.map((h) => vysledek('⚠', 'Úzké místo', `${Math.round(h.sirka * 100)} cm`, { stav: 'hranice', misto: `${h.podlazi}|${h.x}|${h.z}|4` })).join('')}</div>` : ''}
      <p class="p-pozn">Odhad nejkratších cest mezi nábytkem podle běžného dne. Přesuňte skříň a cesty se přepočítají.</p>`,
  })}`
}
function rozbalovaci(nazev: string, souhrnTxt: string, obsah: () => string) {
  const ot = U.otevrene.has(nazev)
  return `<button class="vrstvy-zobr-btn" data-a="rozbal" data-v="${nazev}" aria-expanded="${ot}" data-k="${nazev}"><span>${ot ? '▾' : '▸'} ${nazev}</span>${ot ? '' : `<span class="muted">${souhrnTxt}</span>`}</button>${ot ? `<div class="vrstvy-zobr" data-k="${nazev}-telo">${obsah()}</div>` : ''}`
}

export function panelVrstvy() {
  const s = M.v.stav, druhy = druhyRozvodu()
  return `<div class="model3d-panel dolni-pop" role="dialog" aria-label="Vrstvy" data-k="vrstvy"><div class="panel-body">
    <div class="vrstva-head"><span class="vrstva-ico" aria-hidden="true">🏷</span><span class="vrstva-nazev" data-a="popisky"><b>Popisky</b><kbd>P</kbd></span>${prepinac(s.popisky.vse, 'popisky', 'Všechny popisky v modelu (P)')}</div>
    <div class="chipy popisky-druhy ${s.popisky.vse ? '' : 'vyp'}">${POPISKY.map(([k, i, n, tip]) => cip(i, n, tip, s.popisky[k], 'popisek', k)).join('')}</div>
    <div class="vrstvy-skup">V domě</div>
    ${teplo()}
    ${osvetleni()}
    ${pozemek()}
    ${pohyb()}
    ${rozbalovaci('Zobrazení', '', () => `<div class="chipy">
      ${s.chuze ? '' : cip('✂', 'Řez', 'Stěny seříznuté ve výšce 1,2 m, jen u jednoho podlaží (X)', s.volby.rez, 'rez')}
      ${cip('🚪', 'Dveře', 'Otevřít všechny dveře (D)', s.dvere, 'dvere')}
      ${cip('💡', 'Svítidla', 'Ukázat svítidla (B)', s.svitidla, 'svitidla')}
      ${cip('🔆', 'Rozsvítit', 'Rozsvítit všechna světla (L)', s.rozsviceno, 'rozsvitit')}
      ${cip('🌱', 'Terén', 'Terén, zahrada a ploty', s.volby.teren, 'teren')}
      ${s.okoli || M.dum.okoli?.stavby?.length ? cip('🏘', 'Okolí', 'Sousední domy a krajina (O)', s.volby.okoli, 'okoli') : ''}
      ${cip('▦', 'Mřížka', 'Mřížka po metru se souřadnicemi', s.mrizka, 'mrizka')}
      ${VYVOJ && M.dum.podklady?.length ? cip('📐', 'Výkres', 'Výkres podložený pod modelem', s.podklad, 'podklad') : ''}
    </div>${s.podklad ? radek('Průhlednost výkresu', `<input class="den-range" type="range" min="0.1" max="1" step="0.05" value="${s.podkladPruhlednost}" data-i="podkladOp" aria-label="Průhlednost výkresu">`) : ''}`)}
    ${druhy.length ? rozbalovaci('Rozvody', druhy.filter((k) => s.rozvody[k]).map((k) => ROZVODY[k].nazev.toLowerCase()).join(', '), () => `
      <div class="chipy">${druhy.map((k) => cip(ROZVODY[k].ikona, ROZVODY[k].nazev, `Trasy: ${ROZVODY[k].nazev.toLowerCase()}`, s.rozvody[k], 'rozvod', k)).join('')}</div>
      ${druhy.filter((k) => s.rozvody[k]).map((k) => `<div class="instalace-legenda">${[...new Map(M.dum.rozvody!.filter((r) => r.druh === k).map((r) => [r.popis ?? ROZVODY[k].nazev, r.barva ?? ROZVODY[k].barva]))].map(([n, b]) => `<span><i style="background: ${b}"></i>${t(n)}</span>`).join('')}</div>`).join('')}`) : ''}
  </div></div>`
}
