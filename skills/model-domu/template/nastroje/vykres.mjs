#!/usr/bin/env node
// Nástroj na výkresy v PDF (půdorysy, řezy, pohledy, situace).
//
//   npm run vykres -- info vykresy/pudorys.pdf
//   npm run vykres -- nahled vykresy/pudorys.pdf [-s 1]                     celá stránka + mřížka po 10 mm
//   npm run vykres -- vyrez vykresy/pudorys.pdf -s 1 --oblast 120,80,200,140 [--dpi 300]
//                    [--pocatek 52.3,41 --meritko 50]                        mřížka v metrech modelu
//   npm run vykres -- cary vykresy/pudorys.pdf -s 1 [--oblast …] [--min-tl 1.5] [--min-delka 5] [--pocatek … --meritko …]
//   npm run vykres -- texty vykresy/pudorys.pdf -s 1 [--hledej "1\.NP"]
//   npm run vykres -- prevod --pocatek 52.3,41 --meritko 50 120.5,80 130,95
//
// Souřadnice na papíře jsou v mm od levého horního rohu stránky (tak, jak se stránka zobrazuje).
// Model: x = (papír_x − počátek_x) · měřítko / 1000, z = (papír_y − počátek_y) · měřítko / 1000.
// Obrázky se ukládají do složky pracovni/ (nejde do gitu ani na web).
import fs from 'node:fs'
import path from 'node:path'
import { getDocument, OPS, Util } from 'pdfjs-dist/legacy/build/pdf.mjs'

const MM = 72 / 25.4
const [prikaz, ...zbytek] = process.argv.slice(2)
const arg = {}
const poz = []
for (let i = 0; i < zbytek.length; i++) {
  const a = zbytek[i]
  if (a.startsWith('-')) arg[a.replace(/^-+/, '')] = zbytek[i + 1]?.startsWith('-') && isNaN(Number(zbytek[i + 1])) ? true : zbytek[++i]
  else poz.push(a)
}
const cisla = (s) => String(s).split(',').map(Number)
const f1 = (x) => x.toFixed(1)
const f2 = (x) => x.toFixed(2)
const pocatek = arg.pocatek ? cisla(arg.pocatek) : null
const meritko = arg.meritko ? Number(arg.meritko) : null
const naModel = (x, y) => [((x - pocatek[0]) * meritko) / 1000, ((y - pocatek[1]) * meritko) / 1000]

function napoveda() {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((r) => r.startsWith('//')).map((r) => r.slice(3)).join('\n'))
  process.exit(1)
}

async function otevri(soubor) {
  if (!soubor || !fs.existsSync(soubor)) {
    console.error(`Soubor nenalezen: ${soubor}`)
    process.exit(1)
  }
  return getDocument({ data: new Uint8Array(fs.readFileSync(soubor)), verbosity: 0, useSystemFonts: true }).promise
}

async function canvas(w, h) {
  try {
    const { createCanvas } = await import('@napi-rs/canvas')
    return createCanvas(w, h)
  } catch {
    console.error('Chybí balíček @napi-rs/canvas – spusť npm install.')
    process.exit(1)
  }
}

function vystup(soubor, s, pripona) {
  fs.mkdirSync('pracovni', { recursive: true })
  return path.join('pracovni', `${path.basename(soubor, '.pdf')}-s${s}${pripona}.png`)
}

/** Vykreslí oblast stránky [x0,y0,x1,y1] v mm do PNG s mřížkou. */
async function vykresli(soubor, s, oblast, dpi, mrizka, pripona) {
  const doc = await otevri(soubor)
  const page = await doc.getPage(s)
  const vp1 = page.getViewport({ scale: 1 })
  const [W, H] = [vp1.width / MM, vp1.height / MM]
  let [x0, y0, x1, y1] = oblast ?? [0, 0, W, H]
  ;[x0, x1] = [Math.max(0, Math.min(x0, x1)), Math.min(W, Math.max(x0, x1))]
  ;[y0, y1] = [Math.max(0, Math.min(y0, y1)), Math.min(H, Math.max(y0, y1))]
  // aspoň ~1400 px (malé výřezy se zvětší), nejvýš 6000 px na delší stranu
  dpi = Math.max(dpi, (1400 * 25.4) / Math.max(x1 - x0, y1 - y0))
  dpi = Math.min(dpi, (6000 * 25.4) / Math.max(x1 - x0, y1 - y0))
  const k = dpi / 25.4 // px na mm
  const vp = page.getViewport({ scale: dpi / 72 })
  const c = await canvas(Math.round((x1 - x0) * k), Math.round((y1 - y0) * k))
  const g = c.getContext('2d')
  g.fillStyle = '#fff'
  g.fillRect(0, 0, c.width, c.height)
  g.save()
  g.translate(-x0 * k, -y0 * k)
  await page.render({ canvasContext: g, viewport: vp }).promise
  g.restore()
  // mřížka
  const pis = (t, x, y) => {
    g.font = `${Math.max(11, Math.round(c.width / 110))}px sans-serif`
    g.lineWidth = 3
    g.strokeStyle = '#fff'
    g.strokeText(t, x, y)
    g.fillStyle = '#c0392b'
    g.fillText(t, x, y)
  }
  if (mrizka === 'model' && pocatek && meritko) {
    // čáry po 0,5 m (silnější po 1 m) v souřadnicích modelu
    const krok = Number(arg.krok ?? (meritko <= 50 ? 0.5 : 1))
    const mmNaM = 1000 / meritko
    const [mx0, mz0] = naModel(x0, y0), [mx1, mz1] = naModel(x1, y1)
    for (let x = Math.ceil(mx0 / krok) * krok; x <= mx1; x += krok) {
      const px = (pocatek[0] + x * mmNaM - x0) * k
      const cela = Math.abs(x - Math.round(x)) < 1e-6
      g.strokeStyle = cela ? 'rgba(192,57,43,0.7)' : 'rgba(41,128,185,0.45)'
      g.lineWidth = cela ? 1.5 : 1
      g.beginPath(); g.moveTo(px, 0); g.lineTo(px, c.height); g.stroke()
      if (cela) pis(`x ${Math.round(x)}`, px + 3, 16)
    }
    for (let z = Math.ceil(mz0 / krok) * krok; z <= mz1; z += krok) {
      const py = (pocatek[1] + z * mmNaM - y0) * k
      const cela = Math.abs(z - Math.round(z)) < 1e-6
      g.strokeStyle = cela ? 'rgba(192,57,43,0.7)' : 'rgba(41,128,185,0.45)'
      g.lineWidth = cela ? 1.5 : 1
      g.beginPath(); g.moveTo(0, py); g.lineTo(c.width, py); g.stroke()
      if (cela) pis(`z ${Math.round(z)}`, 3, py - 3)
    }
  } else if (mrizka) {
    const krok = Number(arg.krok ?? (x1 - x0 > 150 ? 10 : x1 - x0 > 40 ? 5 : 1))
    for (let x = Math.ceil(x0 / krok) * krok; x <= x1; x += krok) {
      const px = (x - x0) * k
      const hl = Math.round(x) % (krok * 5) === 0
      g.strokeStyle = hl ? 'rgba(192,57,43,0.6)' : 'rgba(41,128,185,0.35)'
      g.lineWidth = 1
      g.beginPath(); g.moveTo(px, 0); g.lineTo(px, c.height); g.stroke()
      if (hl) pis(String(Math.round(x)), px + 3, 16)
    }
    for (let y = Math.ceil(y0 / krok) * krok; y <= y1; y += krok) {
      const py = (y - y0) * k
      const hl = Math.round(y) % (krok * 5) === 0
      g.strokeStyle = hl ? 'rgba(192,57,43,0.6)' : 'rgba(41,128,185,0.35)'
      g.beginPath(); g.moveTo(0, py); g.lineTo(c.width, py); g.stroke()
      if (hl) pis(String(Math.round(y)), 3, py - 3)
    }
  }
  const out = arg.o ?? vystup(soubor, s, pripona)
  fs.writeFileSync(out, c.toBuffer('image/png'))
  console.log(`${out}  (${c.width} × ${c.height} px, oblast ${f1(x0)},${f1(y0)} – ${f1(x1)},${f1(y1)} mm, ${Math.round(dpi)} dpi)`)
  if (mrizka === 'model') console.log(`mřížka: souřadnice modelu po ${arg.krok ?? (meritko <= 50 ? 0.5 : 1)} m (červeně celé metry)`)
  else if (mrizka) console.log('mřížka: mm na papíře (červeně popsané čáry)')
}

/** Úsečky tahů z PDF v mm na papíře (zobrazená stránka) s tloušťkou čáry v bodech. */
async function usecky(soubor, s) {
  const doc = await otevri(soubor)
  const page = await doc.getPage(s)
  const vp = page.getViewport({ scale: 1 })
  const ops = await page.getOperatorList()
  let ctm = [1, 0, 0, 1, 0, 0]
  let lw = 1
  const zas = []
  const out = []
  let cesta = []
  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i], a = ops.argsArray[i]
    if (fn === OPS.save) zas.push([ctm, lw])
    else if (fn === OPS.restore) [ctm, lw] = zas.pop() ?? [ctm, lw]
    else if (fn === OPS.transform) ctm = Util.transform(ctm, a)
    else if (fn === OPS.setLineWidth) lw = a[0]
    else if (fn === OPS.constructPath) {
      const [sub, args] = a
      let k = 0, cx = 0, cy = 0, sx = 0, sy = 0
      cesta = []
      for (const o of sub) {
        if (o === OPS.moveTo) { cx = sx = args[k++]; cy = sy = args[k++] }
        else if (o === OPS.lineTo) { const x = args[k++], y = args[k++]; cesta.push([cx, cy, x, y]); cx = x; cy = y }
        else if (o === OPS.curveTo) { k += 4; cx = args[k++]; cy = args[k++] }
        else if (o === OPS.curveTo2 || o === OPS.curveTo3) { k += 2; cx = args[k++]; cy = args[k++] }
        else if (o === OPS.rectangle) { const x = args[k++], y = args[k++], w = args[k++], h = args[k++]; cesta.push([x, y, x + w, y], [x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y]) }
        else if (o === OPS.closePath) { if (cx !== sx || cy !== sy) cesta.push([cx, cy, sx, sy]); cx = sx; cy = sy }
      }
      // tah: tloušťka v mm na papíře
      const t = Util.transform(vp.transform, ctm)
      const sk = Math.hypot(ctm[0], ctm[1])
      const nasl = ops.fnArray[i + 1]
      if (nasl === OPS.stroke || nasl === OPS.closeStroke || nasl === OPS.fillStroke || nasl === OPS.eoFillStroke || nasl === OPS.closeFillStroke)
        for (const [x1, y1, x2, y2] of cesta) {
          const [a1, b1] = Util.applyTransform([x1, y1], t)
          const [a2, b2] = Util.applyTransform([x2, y2], t)
          out.push({ x1: a1 / MM, y1: b1 / MM, x2: a2 / MM, y2: b2 / MM, tl: lw * sk })
        }
    }
  }
  return out
}

async function info(soubor) {
  const doc = await otevri(soubor)
  console.log(`${soubor}: ${doc.numPages} stran`)
  for (let s = 1; s <= doc.numPages; s++) {
    const page = await doc.getPage(s)
    const vp = page.getViewport({ scale: 1 })
    const tc = await page.getTextContent()
    const texty = tc.items.filter((x) => x.str?.trim()).length
    const cary = await usecky(soubor, s)
    const tl = new Map()
    for (const c of cary) tl.set(f2(c.tl), (tl.get(f2(c.tl)) ?? 0) + 1)
    const tloustky = [...tl].sort((a, b) => Number(b[0]) - Number(a[0])).slice(0, 6).map(([t, n]) => `${t} pt ×${n}`).join(', ')
    const mer = tc.items.map((x) => x.str).join(' ').match(/1\s*:\s*\d{2,4}/g)
    console.log(`  strana ${s}: ${f1(vp.width / MM)} × ${f1(vp.height / MM)} mm, otočení ${page.rotate}°, ${texty ? `${texty} textů` : 'BEZ textové vrstvy (texty jsou křivky – čti z výřezů)'}, ${cary.length} čar`)
    if (tloustky) console.log(`    tloušťky čar (nejtlustší = obvykle řezané stěny): ${tloustky}`)
    if (mer) console.log(`    měřítko v textu: ${[...new Set(mer)].join(', ')}`)
  }
}

async function cary(soubor, s) {
  const vse = await usecky(soubor, s)
  const minTl = Number(arg['min-tl'] ?? Math.max(...vse.map((c) => c.tl)) * 0.6)
  const minDelka = Number(arg['min-delka'] ?? 3)
  const obl = arg.oblast ? cisla(arg.oblast) : null
  const v = obl ? (x, y) => x >= Math.min(obl[0], obl[2]) - 0.5 && x <= Math.max(obl[0], obl[2]) + 0.5 && y >= Math.min(obl[1], obl[3]) - 0.5 && y <= Math.max(obl[1], obl[3]) + 0.5 : () => true
  const tlust = vse.filter((c) => c.tl >= minTl && v(c.x1, c.y1) && v(c.x2, c.y2))
  // sloučit vodorovné a svislé úsečky na stejné přímce
  const skup = { H: new Map(), V: new Map() }
  const sikme = []
  for (const c of tlust) {
    if (Math.abs(c.y1 - c.y2) < 0.05) { const k = (Math.round(((c.y1 + c.y2) / 2) * 10) / 10).toFixed(1); (skup.H.get(k) ?? skup.H.set(k, []).get(k)).push([Math.min(c.x1, c.x2), Math.max(c.x1, c.x2), c.tl]) }
    else if (Math.abs(c.x1 - c.x2) < 0.05) { const k = (Math.round(((c.x1 + c.x2) / 2) * 10) / 10).toFixed(1); (skup.V.get(k) ?? skup.V.set(k, []).get(k)).push([Math.min(c.y1, c.y2), Math.max(c.y1, c.y2), c.tl]) }
    else sikme.push(c)
  }
  const vypis = []
  for (const [smer, m] of Object.entries(skup))
    for (const [k, list] of m) {
      list.sort((a, b) => a[0] - b[0])
      const sl = []
      for (const [a, b, t] of list) {
        const p = sl[sl.length - 1]
        if (p && a <= p[1] + 0.3) { p[1] = Math.max(p[1], b); p[2] = Math.max(p[2], t) } else sl.push([a, b, t])
      }
      for (const [a, b, t] of sl) if (b - a >= minDelka) vypis.push({ smer, k: Number(k), a, b, t })
    }
  vypis.sort((p, q) => (p.smer === q.smer ? p.k - q.k || p.a - q.a : p.smer < q.smer ? -1 : 1))
  console.log(`Čáry tloušťky ≥ ${f2(minTl)} pt, délky ≥ ${minDelka} mm${obl ? ` v oblasti ${obl.join(',')}` : ''}: ${vypis.length} (+ ${sikme.length} šikmých)`)
  for (const c of vypis) {
    const papir = c.smer === 'H' ? `H  y ${f1(c.k).padStart(6)}   x ${f1(c.a).padStart(6)} → ${f1(c.b).padStart(6)}` : `V  x ${f1(c.k).padStart(6)}   y ${f1(c.a).padStart(6)} → ${f1(c.b).padStart(6)}`
    let model = ''
    if (pocatek && meritko) {
      if (c.smer === 'H') { const [xa, z] = naModel(c.a, c.k), [xb] = naModel(c.b, c.k); model = `| model z ${f2(z).padStart(6)}   x ${f2(xa)} → ${f2(xb)}  (${f2(xb - xa)} m)` }
      else { const [x, za] = naModel(c.k, c.a), [, zb] = naModel(c.k, c.b); model = `| model x ${f2(x).padStart(6)}   z ${f2(za)} → ${f2(zb)}  (${f2(zb - za)} m)` }
    }
    console.log(`${papir} mm  ${f2(c.t)} pt  ${model}`)
  }
  if (sikme.length && arg.sikme) for (const c of sikme) console.log(`/  ${f1(c.x1)},${f1(c.y1)} → ${f1(c.x2)},${f1(c.y2)} mm  ${f2(c.tl)} pt`)
}

async function texty(soubor, s) {
  const doc = await otevri(soubor)
  const page = await doc.getPage(s)
  const vp = page.getViewport({ scale: 1 })
  const tc = await page.getTextContent()
  const re = arg.hledej ? new RegExp(arg.hledej, 'i') : null
  let n = 0
  for (const it of tc.items) {
    if (!it.str?.trim() || (re && !re.test(it.str))) continue
    const [x, y] = Util.applyTransform([it.transform[4], it.transform[5]], vp.transform)
    const m = pocatek && meritko ? `  | model ${naModel(x / MM, y / MM).map(f2).join(', ')}` : ''
    console.log(`${f1(x / MM).padStart(7)} ${f1(y / MM).padStart(7)}  ${it.str}${m}`)
    n++
  }
  if (!n) console.log(tc.items.length ? 'Nic neodpovídá hledání.' : 'Stránka nemá textovou vrstvu (texty jsou nakreslené křivkami) – použij nahled / vyrez a čti z obrázku.')
}

const soubor = poz[0]
const s = Number(arg.s ?? 1)
switch (prikaz) {
  case 'info': await info(soubor); break
  case 'nahled': await vykresli(soubor, s, null, Number(arg.dpi ?? 60), 'mm', '-nahled'); break
  case 'vyrez': {
    if (!arg.oblast) { console.error('Chybí --oblast x0,y0,x1,y1 (mm na papíře; najdeš je v náhledu).'); process.exit(1) }
    const o = cisla(arg.oblast)
    await vykresli(soubor, s, o, Number(arg.dpi ?? 300), pocatek && meritko ? 'model' : arg.mrizka === 'ne' ? null : 'mm', `-vyrez-${o.map(Math.round).join('_')}`)
    break
  }
  case 'cary': await cary(soubor, s); break
  case 'texty': await texty(soubor, s); break
  case 'prevod': {
    if (!pocatek || !meritko) { console.error('Zadej --pocatek x,y (mm) a --meritko (50 = 1:50).'); process.exit(1) }
    for (const p of poz) { const [x, y] = cisla(p); console.log(`papír ${f1(x)}, ${f1(y)} mm → model x ${f2(naModel(x, y)[0])}, z ${f2(naModel(x, y)[1])} m`) }
    break
  }
  default: napoveda()
}
