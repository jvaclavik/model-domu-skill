// Lišty dole, pravítko, nápověda a hláška – to, co je vidět pořád.
import { MESICE, minuty, panelCas } from './cas'
import { panelVrstvy, pocetVrstev } from './vrstvy'
import { panelOvladani } from './ovladani'
import { galerie } from './galerie'
import { t } from './morf'
import { cislo, hhmm, IKONY, PANACEK } from './prvky'
import { M, U, podlaziVzestupne } from './stav'

const tl = (obsah: string, akce: string, v: string | null, zap: boolean, title: string, vyp = false) => `<button class="${zap ? 'on' : ''}" aria-pressed="${zap}" data-a="${akce}" ${v === null ? '' : `data-v="${t(v)}"`} title="${t(title)}" aria-label="${t(title)}" ${vyp ? 'disabled' : ''}>${obsah}</button>`
/** Viditelná klávesová zkratka; na dotyku se skryje. */
const kl = (k: string | number) => `<kbd aria-hidden="true">${k}</kbd>`
const pilulka = (nazev: string, obsah: string) => `<div class="rp-skupina" role="toolbar" aria-label="${nazev}" data-k="${nazev}">${obsah}</div>`

function vlevo() {
  const s = M.v.stav, d = s.cas, n = pocetVrstev(), ot = (p: string) => `class="${U.panel === p ? 'on' : ''}" aria-expanded="${U.panel === p}" data-a="panel" data-v="${p}"`
  return `<div class="rychly-pohled vlevo" data-k="vlevo">
    ${pilulka('Vrstvy', `<button ${ot('vrstvy')} title="Vrstvy – teplo, osvětlení, soukromí, hluk, průchodnost, popisky">${IKONY.vrstvy}<span class="rp-text">Vrstvy</span>${n ? `<span class="rp-pocet">${n}</span>` : ''}</button>`)}
    ${pilulka('Čas', `<button ${ot('cas')} title="Čas – hodina, měsíc a rok (slunce, stíny, zahrada)"><span aria-hidden="true">${!s.slunce ? '🕑' : M.v.polohaSlunce().vyska > 0 ? '☀️' : '🌙'}</span><span class="rp-cas"><b>${hhmm(minuty(d))}</b> ${MESICE[d.getMonth()]} ${d.getFullYear()}</span></button>`)}
    ${pilulka('Ovládání', `<button ${ot('ovladani')} title="Ovládání – návrh, interiér, pozemek, tipy (Tab)" aria-label="Ovládání">${IKONY.tecky}</button>`)}
    ${U.panel === 'vrstvy' ? panelVrstvy() : U.panel === 'cas' ? panelCas() : U.panel === 'ovladani' ? panelOvladani() : ''}
  </div>`
}

function vpravo() {
  const s = M.v.stav, P = podlaziVzestupne()
  if (s.chuze) return `<div class="rychly-pohled" data-k="vpravo">${pilulka('Procházení', `<button class="rp-konec" data-a="chuze" data-v="0" title="Ukončit procházení (Esc Esc)">${PANACEK()}<span>Konec</span></button>`)}</div>`
  return `<div class="rychly-pohled" data-k="vpravo">
    ${pilulka('Úpravy', `${s.upravy ? tl(IKONY.zpet, 'zpet', null, false, 'Zpět (Ctrl/⌘ Z)', !M.v.muzeZpet) + tl(IKONY.znovu, 'znovu', null, false, 'Znovu (Ctrl/⌘ Shift Z)', !M.v.muzeZnovu) + tl(IKONY.katalog, 'galerie', null, !!U.galerie, 'Katalog – přidat objekt') : ''}${tl(IKONY.tuzka, 'upravy', s.upravy ? '0' : '1', s.upravy, 'Upravit rozmístění – přesouvat, otáčet a přidávat objekty (E)')}`)}
    ${pilulka('Podlaží a pohled', `${P.map((p, i) => tl(`${p.id.length < 5 ? t(p.id) : i + 1}${kl(i + 1)}`, 'podlazi', p.id, s.volby.rezim === p.id, `${p.nazev} (${i + 1})`)).join('')}${tl(`Dům${kl(P.length + 1)}`, 'podlazi', 'cely', s.volby.rezim === 'cely', `Celý dům (${P.length + 1})`)}${tl(`${IKONY.shora}<span class="rp-text">Shora</span>${kl('T')}`, 'pohled', s.pohled === 'shora' ? 'perspektiva' : 'shora', s.pohled === 'shora', 'Půdorys shora (T)')}`)}
    ${pilulka('Nástroje', `${tl(IKONY.blesk, 'uspora', null, !s.kvalita, s.kvalita ? 'Úsporný režim pro slabší počítač – jednodušší stíny a nižší rozlišení' : 'Úsporný režim je zapnutý – klik vrátí plnou kvalitu')}${tl(IKONY.pravitko, 'meri', s.meri ? '0' : '1', s.meri, 'Pravítko – měřit vzdálenost (M)')}<button class="rp-panacek" title="Přetáhněte panáčka kamkoli do modelu a projdete se tam. Klik = projít se domem (F)." aria-label="Procházet dům">${PANACEK()}</button>`)}
  </div>`
}

function pravitko() {
  const s = M.v.stav, b = s.mereni
  if (!s.meri) return ''
  const useky = b.slice(1).map((p, i) => Math.hypot(...p.map((x, k) => x - b[i][k]))), celkem = useky.reduce((a, x) => a + x, 0)
  const telo = U.bodyMereni && b.length ? `<div class="mereni-body" data-k="mereni-body">${b.map((p, i) => `<div class="mer-usek" data-k="${i}"><b>${i + 1}</b><span class="mer-bod">${(['x', 'y', 'z'] as const).map((o, k) => `<label class="mer-pole"><span>${o}</span><input type="number" step="0.01" value="${p[k].toFixed(2)}" data-i="bod" data-v="${i}|${k}" aria-label="Bod ${i + 1}, ${o}"></label>`).join('')}</span>${i ? `<span class="mer-delka">${cislo(useky[i - 1], 3)} m</span>` : ''}</div>`).join('')}</div>` : ''
  return `${telo}<div class="mereni-lista" data-k="mereni">📏 <span>${!b.length ? 'Klikněte na první bod' : !useky.length ? 'Klikněte na druhý bod' : `<b>${cislo(celkem, 3)} m</b>${useky.length > 1 ? ` · ${useky.length} úseky` : ''}`}</span><small>Shift = rovně podél osy · Backspace = poslední bod zpět</small>${b.length ? `<button class="link-btn ${U.bodyMereni ? 'on' : ''}" data-a="bodyMereni">souřadnice</button><button class="link-btn" data-a="smazMereni">smazat</button>` : ''}<button class="panel-btn" data-a="meri" data-v="0" title="Zavřít (Esc)" aria-label="Zavřít pravítko">✕</button></div>`
}

const ZKRATKY: [string, [string, string][]][] = [
  ['Pohled', [['1 2 3 …', 'Podlaží odspodu, poslední = celý dům'], ['V', '3D pohled'], ['T', 'Půdorys shora'], ['X', 'Řez stěnami'], ['Shift + N', 'Natočit na sever'], ['O', 'Okolí'], ['M', 'Pravítko'], ['Tab', 'Ovládání'], ['?', 'Tato nápověda']]],
  ['Popisky a světla', [['P', 'Všechny popisky'], ['Shift + P', 'Místnosti'], ['N', 'Objekty'], ['D', 'Všechny dveře'], ['L', 'Rozsvítit'], ['B', 'Svítidla'], ['K', 'Mapa osvětlení']]],
  ['Čas', [['S', 'Slunce zap/vyp'], ['H', 'Stíny'], ['[  ]', 'Čas −/+ 30 minut'], ['{  }', 'Datum −/+ týden'], [',  .', 'Rok −/+'], ['G', 'Přehrát roky']]],
  ['Procházka', [['F', 'Projít se / konec'], ['W A S D', 'Chůze (i šipky)'], ['Shift', 'Běh'], ['Option / Alt', '3× rychlejší běh'], ['Mezerník', 'Skok'], ['C', 'Přikrčit se (držet)'], ['E', 'Dveře a světla'], ['Kolečko', 'Šíře záběru'], ['Tab', 'Vrstvy a zpět'], ['Esc Esc', 'Konec']]],
  ['Úpravy', [['E', 'Zapnout / vypnout'], ['Ctrl/⌘ Z', 'Zpět (se Shiftem znovu)'], ['Ctrl/⌘ D', 'Kopie'], ['R', 'Otočit o 90°'], ['Q  W', 'Otočit o 15°'], ['← → ↑ ↓', 'Posun 5 cm (Shift 1 cm)'], ['Del', 'Smazat'], ['Esc', 'Zrušit výběr']]],
  ['Myš', [['Levé', 'Otáčet'], ['Pravé', 'Posouvat'], ['Kolečko', 'Přiblížit tam, kam míříte'], ['Klik', 'Rozměry, dveře, světlo'], ['Dvojklik', 'Doletět blíž']]],
]
const napoveda = () => `<div class="zkratky" data-k="zkratky" data-a="napoveda"><div class="zkratky-karta" role="dialog" aria-label="Klávesové zkratky"><div class="zkratky-head"><strong>Klávesové zkratky</strong><button class="panel-btn" data-a="napoveda" aria-label="Zavřít">✕</button></div><div class="zkratky-grid">${ZKRATKY.map(([n, l]) => `<div><div class="p-sub">${n}</div>${l.map(([k, x]) => `<div class="zkratka"><kbd>${k}</kbd><span>${x}</span></div>`).join('')}</div>`).join('')}</div></div></div>`

export const ovladani = () => `${pravitko()}${M.v.stav.chuze || M.v.stav.meri ? '' : `<div class="souradnice" data-k="souradnice">${M.v.stav.pohled === 'shora' || M.v.stav.mrizka ? t(U.souradnice) : ''}</div>`}${vlevo()}${vpravo()}${galerie()}${U.hlaska ? `<div class="model3d-hlaska" role="status" data-k="hlaska">${t(U.hlaska)}</div>` : ''}${U.napoveda ? napoveda() : ''}`
