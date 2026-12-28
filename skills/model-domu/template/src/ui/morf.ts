// Překreslování bez knihovny: šablona vrátí HTML a `prekresli` upraví jen to, co se liší.
// (Prvek s `data-tazeni` si nechá polohu, na kterou ho člověk odtáhl.)
// Zaměření, rozepsaný text, posun seznamů i tažené posuvníky díky tomu zůstanou, jak byly.

/** Text z dat (názvy místností, popisy) bezpečně do HTML. */
export const t = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

export function prekresli(cil: Element, html: string) {
  const sablona = document.createElement('template')
  sablona.innerHTML = html
  deti(cil, sablona.content)
}

const klic = (n: Node) => (n instanceof Element ? n.getAttribute('data-k') : null)
const shodne = (a: Node, b: Node) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && klic(a) === klic(b)

function deti(stare: Node, nove: Node) {
  let a = stare.firstChild
  for (const b of [...nove.childNodes]) {
    if (a && !shodne(a, b)) {
      // klíčovaný prvek může být o kus dál (sousedé zmizeli)
      let c: ChildNode | null = klic(b) ? a.nextSibling : null
      while (c && !shodne(c, b)) c = c.nextSibling
      if (c) while (a && a !== c) {
        const dalsi: ChildNode | null = a.nextSibling
        a.remove()
        a = dalsi
      }
    }
    if (a && shodne(a, b)) {
      uprav(a, b)
      a = a.nextSibling
    } else stare.insertBefore(b, a)
  }
  while (a) {
    const dalsi = a.nextSibling
    a.remove()
    a = dalsi
  }
}

function uprav(a: Node, b: Node) {
  if (!(a instanceof Element) || !(b instanceof Element)) {
    if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue
    return
  }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(name === 'style' && a.hasAttribute('data-tazeni'))) a.removeAttribute(name)
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value)
  if (a instanceof HTMLInputElement) {
    // do políčka, kam se zrovna píše, nesahat; posuvník se řídí modelem vždy
    const pise = document.activeElement === a && a.type !== 'range'
    const v = b.getAttribute('value') ?? ''
    if (!pise && a.value !== v) a.value = v
  } else deti(a, b)
  if (a instanceof HTMLSelectElement) {
    const v = (b as HTMLSelectElement).querySelector('option[selected]')?.getAttribute('value')
    if (v !== null && v !== undefined && a.value !== v) a.value = v
  }
}
