// Panel Ovládání: Návrh, Interiér, Pozemek a Tipy.
import { naBody, plocha, teziste } from '../engine/geometrie'
import { zkontroluj } from '../engine/kontrola'
import { maOkoliProRozbor, nazevMistnosti } from '../engine/rozbory'
import type { Dum, Polozka } from '../engine/typy'
import { KATALOG } from '../nabytek/katalog'
import { t } from './morf'
import { DOTYK, M, U, VYVOJ, nacti, podlaziVzestupne, uloz, type Zalozka } from './stav'
import { cislo, prepinac, radek, skupina, tlacitko, tvar } from './prvky'

const ZALOZKY: [Zalozka, string, string][] = [['navrh', '📋', 'Návrh'], ['interier', '🛋️', 'Interiér'], ['pozemek', '🧭', 'Pozemek'], ['tipy', '💡', 'Tipy']]

// ─────────────── varianty rozmístění (jen v tomto prohlížeči) ───────────────
export interface Varianta { nazev: string; kdy: string; nabytek: Polozka[] }
const klicVariant = () => `${M.dum.nazev}:varianty`
export const varianty = () => nacti<Varianta[]>(klicVariant(), [])
export const ulozVarianty = (v: Varianta[]) => uloz(klicVariant(), v)
const stejne = (a: Polozka[], b: Polozka[]) => JSON.stringify(a) === JSON.stringify(b)

function navrh() {
  const s = M.v.stav, V = varianty()
  const strany = (['horni', 'dolni', 'leva', 'prava'] as const).map((k) => {
    const n = { horni: 'nahoře', dolni: 'dole', leva: 'vlevo', prava: 'vpravo' }[k], sv = M.v.svetovaStrana(k)
    return tlacitko(sv ? `Fasáda ${{ sever: 'severní', jih: 'jižní', východ: 'východní', západ: 'západní' }[sv] ?? `na ${sv}`}` : `Fasáda ${n}`, 'pohled', k, s.pohled === k ? 'on' : '')
  }).join('')
  return `
    ${skupina(t(M.dum.nazev), () => podlaziVzestupne().map((p) => {
      const m = (M.dum.mistnosti ?? []).filter((x) => x.podlazi === p.id)
      return radek(t(p.nazev), `<span class="p-hodnota">${m.length ? `${tvar(m.length, 'místnost', 'místnosti', 'místností')} · ${cislo(m.reduce((a, x) => a + (x.plocha ?? plocha(naBody(x.obrys))), 0))} m²` : ''}</span>`)
    }).join(''))}
    ${skupina('Pohledy', () => `<div class="p-tlacitka">${tlacitko('3D pohled', 'pohled', 'perspektiva', s.pohled === 'perspektiva' ? 'on' : '', 'V')}${tlacitko('Půdorys shora', 'pohled', 'shora', s.pohled === 'shora' ? 'on' : '', 'T')}${strany}</div>
      ${radek('Otevřít všechny dveře', prepinac(s.dvere, 'dvere', 'Všechny dveře (D)'))}
      <div class="p-tlacitka">${tlacitko('Uložit obrázek', 'obrazek', undefined, 'siroke', 'Uloží aktuální pohled jako PNG')}</div>`)}
    ${skupina('Varianty rozmístění', () => `
      ${V.length ? `<div class="navrhy-seznam">${V.map((x, i) => `<div class="navrh-radek ${stejne(x.nabytek, s.polozky) ? 'on' : ''}" data-k="${i}">
        <button class="navrh-nazev" data-a="varianta" data-v="${i}" title="Přepnout model na tuto variantu"><b>${t(x.nazev)}</b><small>${tvar(x.nabytek.length, 'kus', 'kusy', 'kusů')} · ${t(x.kdy)}</small></button>
        <span class="navrh-akce">${U.potvrdit === `v${i}` ? tlacitko('Smazat', 'smazVariantu', String(i), 'del') : `<button class="panel-btn" data-a="potvrd" data-v="v${i}" title="Smazat variantu" aria-label="Smazat variantu">🗑</button>`}</span></div>`).join('')}</div>` : ''}
      <form class="navrh-novy" data-f="varianta"><input name="nazev" placeholder="Název, třeba Postel k oknu" aria-label="Název varianty" autocomplete="off"><button class="chip-btn primary">Uložit</button></form>
      <p class="p-pozn">Uloží současné rozmístění nábytku a zahrady. Varianty zůstávají jen v tomto prohlížeči.</p>`)}`
}

function interier() {
  const s = M.v.stav, k = s.vybrana, typ = k && KATALOG[k.typ]
  return `
    ${skupina('Místnosti', () => podlaziVzestupne().map((p) => {
      const m = (M.dum.mistnosti ?? []).filter((x) => x.podlazi === p.id)
      if (!m.length) return ''
      return `<div data-k="${t(p.id)}"><div class="p-sub">${t(p.nazev)}</div>${m.map((x) => {
        const b = naBody(x.obrys), [cx, cz] = teziste(b)
        return `<button class="misto-radek" data-a="misto" data-v="${t([p.id, cx, cz, Math.max(5, Math.sqrt(plocha(b)) * 1.7)].join('|'))}" title="Ukázat v modelu"><span>${t(nazevMistnosti(x))}</span><span class="muted">${cislo(x.plocha ?? plocha(b))} m²</span></button>`
      }).join('')}</div>`
    }).join(''))}
    ${skupina('Nábytek a zahrada', () => `
      ${k ? `<div class="vybrany-kus"><b>${t(k.popis ?? typ?.nazev ?? k.typ)}</b>
        <span class="muted">${typ ? `${cislo(typ.w, 2)} × ${cislo(typ.d, 2)} m` : ''}${k.zamceno ? ' · zamčeno' : ''}</span>
        ${k.zamceno ? '' : `${radek('Zleva (x)', `<input type="number" step="0.05" value="${k.x}" data-i="kusX" aria-label="Poloha x v metrech">`)}${radek('Shora (z)', `<input type="number" step="0.05" value="${k.z}" data-i="kusZ" aria-label="Poloha z v metrech">`)}${radek('Natočení °', `<input type="number" step="15" value="${k.rot ?? 0}" data-i="kusRot" aria-label="Natočení ve stupních">`)}`}</div>`
        : `<p class="p-pozn">V domě a na zahradě je ${tvar(s.polozky.length, 'kus', 'kusy', 'kusů')}. ${s.upravy ? 'Klikněte na kus v modelu a přetáhněte ho.' : 'V úpravách je můžete přetahovat myší.'}</p>`}
      <div class="p-tlacitka">${tlacitko(s.upravy ? 'Ukončit úpravy' : 'Upravit rozmístění', 'upravy', s.upravy ? '0' : '1', s.upravy ? 'on' : 'primary')}${tlacitko('Katalog objektů', 'galerie')}</div>
      <p class="p-pozn">${U.ulozeno || (VYVOJ ? 'Změny se ukládají do src/dum/nabytek.json.' : 'Změny se ukládají jen v tomto prohlížeči.')}</p>
      ${VYVOJ ? '' : `<div class="p-tlacitka">${tlacitko('Stáhnout rozmístění', 'stahnout', undefined, 'siroke', 'Soubor nabytek.json pro Clauda')}</div>`}`)}`
}

/** Plochy pozemku v m². */
function bilance(d: Dum) {
  const poz = d.teren?.pozemek && plocha(d.teren.pozemek)
  const P = podlaziVzestupne().find((p) => p.uroven >= -0.5)
  const zastaveno = d.strechy?.length ? Math.max(...d.strechy.map((s) => plocha(naBody('obdelnik' in s ? s.obdelnik : s.obrys)))) : P?.obrys ? plocha(P.obrys) : 0
  const zpevneno = (d.plochy ?? []).filter((p) => p.material !== 'trava').reduce((a, p) => a + plocha(naBody(p.obrys)), 0)
  return { poz, zastaveno, zpevneno }
}
function pozemek() {
  const s = M.v.stav, { poz, zastaveno, zpevneno } = bilance(M.dum), m2 = (x: number, zPozemku = true) => `<span class="p-hodnota">${Math.round(x)} m²${zPozemku && poz ? ` (${Math.round((x / poz) * 100)} %)` : ''}</span>`
  const w = s.vrstvy.pozemek
  return `
    ${skupina('Plochy', () => `${poz ? radek('Pozemek', m2(poz, false)) : ''}${radek('Dům', m2(zastaveno))}${zpevneno ? radek('Terasa, cesty a stání', m2(zpevneno)) : ''}${poz ? radek('Zeleň', m2(poz - zastaveno - zpevneno)) : ''}`)}
    ${maOkoliProRozbor(M.dum) ? skupina('Kde je na zahradě dobře', () => `${radek('Soukromí', prepinac(w.soukromi, 'soukromi', 'Mapa soukromí'))}${radek('Hluk z ulice', prepinac(w.hluk, 'hluk', 'Mapa hluku'))}<p class="p-pozn">Legenda a nastavení jsou ve Vrstvách.</p>`) : ''}
    ${skupina('Co ukázat', () => `${radek('Terén a zahrada', prepinac(s.volby.teren, 'teren', 'Terén a zahrada'))}${s.okoli || M.dum.okoli?.stavby?.length ? radek('Okolí', prepinac(s.volby.okoli, 'okoli', 'Sousední domy a krajina (O)')) : ''}${radek('Mřížka po metru', prepinac(s.mrizka, 'mrizka', 'Mřížka se souřadnicemi'))}`)}
    ${M.dum.poloha ? `<div class="p-tlacitka">${tlacitko('Natočit na sever', 'sever', undefined, 'siroke', 'Shift + N')}</div>` : ''}`
}

let nalezyDat: { dum: Dum; n: ReturnType<typeof zkontroluj> } | null = null
/** Kontrola dat; počítá se jen po změně dat domu nebo nábytku. */
export function kontrola() {
  if (nalezyDat?.dum !== M.dum) nalezyDat = { dum: M.dum, n: zkontroluj(M.dum, KATALOG) }
  return nalezyDat.n
}
function tipy() {
  const s = M.v.stav, { pohyb, svetlo, teplo } = s.vysledky
  const n = kontrola()
  const nalezy = [
    ...(pohyb?.nedostupne ?? []).map((x) => `<div class="tip-radek chyba bez-akce"><div class="tip-hlava"><b>${t(x)}</b></div><span>Kvůli nábytku se sem nedá dojít.</span></div>`),
    ...(pohyb?.hrdla ?? []).map((h) => `<button class="tip-radek hrdlo" data-a="misto" data-v="${[h.podlazi, h.x, h.z, 4].join('|')}"><span class="tip-hlava"><b>Úzké místo</b><span class="tip-cislo">${Math.round(h.sirka * 100)} cm</span></span><span>Pohodlný průchod má aspoň 80 cm.</span></button>`),
    ...(svetlo?.mistnosti ?? []).filter((m) => m.stav !== 'ok').map((m) => `<button class="tip-radek varovani" data-a="misto" data-v="${[m.zona.m.podlazi, ...teziste(m.zona.body)].join('|')}"><span class="tip-hlava"><b>${t(m.zona.jmeno)}</b><span class="tip-cislo">${Math.round(m.lx)} lx</span></span><span>Málo světla, doporučeno je ${m.cil} lx.</span></button>`),
    ...(teplo?.mistnosti ?? []).filter((m) => m.stav === 'malo').map((m) => `<button class="tip-radek varovani" data-a="misto" data-v="${[m.zona.m.podlazi, ...teziste(m.zona.body)].join('|')}"><span class="tip-hlava"><b>${t(m.zona.jmeno)}</b><span class="tip-cislo">${cislo(m.teplota)} °C</span></span><span>${m.teplota > m.cil ? 'Přehřívá se. Pomůže stínění oken.' : 'Je tu chladno.'}</span></button>`),
  ]
  const w = s.vrstvy
  return `
    ${skupina('Jak se v domě žije', () => `
      ${radek('Projít cesty mezi nábytkem', prepinac(w.pohyb.zap, 'pohyb', 'Průchodnost'))}
      ${radek('Zkontrolovat světlo', prepinac(w.svetlo.zap, 'svetlo', 'Osvětlení (K)'))}
      ${radek('Zkontrolovat teplo', prepinac(w.teplo.zap, 'teplo', 'Teplo'))}
      ${nalezy.length ? `<div class="tipy-seznam">${nalezy.join('')}</div>` : `<p class="p-pozn">${pohyb || svetlo || teplo ? 'Bez nálezů.' : 'Zapněte kontrolu a tady uvidíte, co by šlo zlepšit.'}</p>`}`)}
    ${skupina('Kontrola dat modelu', () => (n.length ? `<div class="tipy-seznam">${n.map((x) => `<div class="tip-radek bez-akce ${x.uroven}"><span>${t(x.text)}</span></div>`).join('')}</div>` : '<p class="p-pozn">Stěny, otvory i plochy místností spolu souhlasí.</p>'))}`
}

export function panelOvladani() {
  const obsah = { navrh, interier, pozemek, tipy }[U.zalozka]
  return `<div class="model3d-panel dolni-pop ovladani-pop" role="dialog" aria-label="Ovládání" data-k="ovladani">
    <div class="panel-head"><span class="panel-title">Ovládání</span>${DOTYK ? '' : '<button class="panel-btn" data-a="napoveda" title="Klávesové zkratky (?)" aria-label="Klávesové zkratky">?</button>'}<button class="panel-btn" data-a="panel" data-v="ovladani" title="Zavřít (Tab)" aria-label="Zavřít">✕</button></div>
    <div class="panel-body" data-k="${U.zalozka}">${obsah()}</div>
    <div class="p-taby" role="tablist">${ZALOZKY.map(([k, i, n]) => `<button role="tab" aria-selected="${k === U.zalozka}" class="${k === U.zalozka ? 'on' : ''}" data-a="zalozka" data-v="${k}"><span class="p-tab-ico" aria-hidden="true">${i}</span>${n}</button>`).join('')}</div>
  </div>`
}
