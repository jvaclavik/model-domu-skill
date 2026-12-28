// Datový formát modelu domu. Dům se popisuje v src/dum/dum.ts – engine z těchto dat postaví 3D model.
//
// SOUŘADNICE (stejné jako na výkrese půdorysu, který leží „normálně“ – popisové pole vpravo dole):
//   x = doprava (m), z = dolů po výkrese (m), y = výška (m).
//   ±0,000 = čistá podlaha 1. NP (y = 0). Počátek [0, 0] = zvolený roh domu (obvykle levý horní vnější roh).
//   Všechny délky v metrech (výkresové kóty v mm ÷ 1000).

/** Bod v půdorysu [x, z] v metrech. */
export type Bod = [number, number]
/** Obdélník [x1, z1, x2, z2]. */
export type Obdelnik = [number, number, number, number]

/**
 * Materiál: jméno z palety (viz engine/materialy.ts – MATERIALY) nebo vlastní barva.
 * Příklad: 'omitka', 'drevo', { barva: '#b5651d' }, { barva: '#ddd', textura: 'cihla' }.
 */
export type Material = string | { barva: string; drsnost?: number; textura?: 'drevo' | 'cihla' | 'sterka' | 'obklad' | 'taska' | 'dlazba' }

export interface Dum {
  nazev: string
  /** Kde dům stojí – pro polohu slunce. azimutSeveru = kam míří „nahoru na výkrese“ (osa −z) ve stupních od skutečného severu po směru hodin (0 = výkres má sever nahoře, 90 = nahoře je východ). Šipku severu najdeš v situaci. */
  poloha?: { lat: number; lon: number; azimutSeveru?: number }
  /** Výchozí barvy výplní otvorů. */
  barvy?: { ram?: string; dvere?: string; vstupniDvere?: string }
  podlazi: Podlazi[]
  steny: Stena[]
  mistnosti?: Mistnost[]
  /** Další vodorovné desky (balkon, římsa, podesta, strop nad garáží…). Podlahy a stropy podlaží vznikají samy z `Podlazi.obrys`. */
  desky?: Deska[]
  strechy?: Strecha[]
  schodiste?: Schodiste[]
  zabradli?: Zabradli[]
  teren?: Teren
  /** Venkovní zpevněné plochy: terasa, chodník, příjezd, štěrk, trávník jiné barvy… */
  plochy?: Plocha[]
  ploty?: Plot[]
  /** Ulice u pozemku – nakreslí se a počítá se z nich hluk a pohledy na zahradu. */
  ulice?: Ulice[]
  /** Trasy rozvodů z projektu (topení, voda, kanalizace, elektřina) – vrstva Rozvody. */
  rozvody?: Rozvod[]
  /** Jednoduché kvádry pro všechno ostatní: sloupy, pergola, komín, markýza, sousední dům… */
  kvadry?: Kvadr[]
  /** Skutečné okolí z dat ČÚZK (vygeneruje `npm run okoli`) – tady jen ruční doplňky. */
  okoli?: Okoli
  nabytek?: Polozka[]
  /** Výkresy jako podklad pod modelem (ověření polohy stěn v pohledu shora). Jen při vývoji – na web se nedávají. */
  podklady?: Podklad[]
}

export interface Podlazi {
  id: string // '1NP', '2NP', '1PP', 'podkrovi'
  nazev: string // jak se má ukazovat: '1. NP', 'Podkroví'
  /** Výška čisté podlahy vůči ±0,000 (m). 1. NP = 0, 2. NP např. 2.9, sklep např. -2.7. */
  uroven: number
  /** Konstrukční výška = od čisté podlahy k čisté podlaze podlaží nad (m). Výchozí výška stěn. */
  vyska: number
  /** Tloušťka stropu nad podlažím včetně podlahy nad ním (m), výchozí 0,3. Světlá výška = vyska − strop. */
  strop?: number
  /** Obrys podlaží po vnějším líci nosných stěn (bez zateplení) – z něj vznikne podlahová deska a strop. */
  obrys?: Bod[]
  /** Díry v podlaze tohoto podlaží (schodiště z podlaží pod ním, galerie). */
  otvoryVPodlaze?: Bod[][]
  /** Nekreslit strop nad tímto podlažím (podkroví pod šikmou střechou, galerie). */
  bezStropu?: boolean
}

export interface Stena {
  id?: string
  podlazi: string
  od: Bod
  do: Bod
  /** Celková tloušťka (m) včetně zateplení/obkladu (`fasada`). */
  tl: number
  /**
   * Kde leží čára od→do vůči tloušťce stěny (při pohledu na výkres, jdeš od `od` k `do`):
   * 'osa' = čára je osa stěny (výchozí), 'vlevo' = stěna leží vlevo od čáry, 'vpravo' = vpravo.
   * Pro obvodové stěny zadané po vnějším líci a po směru hodin použij 'vpravo' (nebo helper `obvod`).
   */
  strana?: 'osa' | 'vlevo' | 'vpravo'
  /** Výška stěny nad podlahou podlaží (m), výchozí `Podlazi.vyska`. */
  vyska?: number
  /** Začátek stěny vůči podlaze podlaží (m), výchozí 0 (obvodové stěny nejnižšího podlaží automaticky sahají až k terénu). */
  odY?: number
  /** Povrch stěny (vnitřní líc a jádro), výchozí 'malba'. */
  material?: Material
  /** Vnější vrstva (zateplení s omítkou, obklad) – je součástí `tl` a leží na vnější straně. */
  fasada?: { tl: number; material: Material; /** spodek vrstvy vůči podlaze (sokl) */ odY?: number }
  /** Která strana je venku – výchozí se určí sama (strana dál od středu podlaží). */
  venku?: 'vlevo' | 'vpravo'
  otvory?: Otvor[]
  popis?: string
}

export type DruhOtvoru =
  | 'okno' // okno s rámem a sklem, parapety
  | 'dvere' // vnitřní dveře s otevíravým křídlem a obložkovou zárubní
  | 'vstupni' // plné venkovní dveře
  | 'balkonove' // prosklené dveře až k podlaze (otevíravé)
  | 'posuvne' // velká posuvná prosklená stěna (HS portál)
  | 'pruchod' // otvor bez výplně
  | 'garazova' // sekční garážová vrata

export interface Otvor {
  druh: DruhOtvoru
  /** Vzdálenost začátku otvoru od bodu `od` stěny, měřeno podél stěny (m) – na té čáře, kterou stěna zadává. */
  od: number
  sirka: number
  vyska: number
  /** Výška spodní hrany nad podlahou podlaží (m). Okna typicky 0,85–0,9; dveře 0. */
  parapet?: number
  /** Poměry šířek křídel / fixů okna zleva doprava, např. [1, 2, 1]. Výchozí podle šířky 1–3 stejná. */
  kridla?: number[]
  /** Vodorovná příčka okna – výška od spodní hrany okna (m). */
  pricka?: number
  /** Dveře: na kterou stranu stěny se otevírají (při pohledu od `od` k `do`). Výchozí: vnitřní 'vlevo', venkovní dovnitř. */
  otevira?: 'vlevo' | 'vpravo'
  /** Dveře: pant u konce blíž k `od` (výchozí) nebo k `do`. */
  pant?: 'od' | 'do'
  popis?: string
}

export interface Mistnost {
  cislo?: string // '101'
  nazev: string
  podlazi: string
  /** Obrys podlahy po vnitřních lících stěn (světlé rozměry). Obdélník [x1,z1,x2,z2] nebo mnohoúhelník. */
  obrys: Obdelnik | Bod[]
  /** Plocha z tabulky místností na výkrese (m²) – kontrola ji porovná se spočtenou plochou obrysu. */
  plocha?: number
  /** Nášlapná vrstva: 'drevo', 'dlazba', 'beton', 'koberec', 'vinyl'… (výchozí 'drevo') */
  podlaha?: Material
}

export interface Deska {
  obrys: Obdelnik | Bod[]
  /** Horní povrch desky (absolutní y, m). */
  y: number
  tl?: number // výchozí 0,25
  material?: Material
  otvory?: Bod[][]
  /** Ke kterému podlaží deska patří (kvůli skrývání pater), nebo 'strecha' / 'venku'. */
  skupina?: string
  popis?: string
}

interface StrechaZaklad {
  /** Tloušťka střešního souvrství (m), výchozí 0,3. */
  tl?: number
  material?: Material
  popis?: string
}
/** Plochá střecha s atikou. */
export interface StrechaPlocha extends StrechaZaklad {
  typ: 'plocha'
  obrys: Obdelnik | Bod[]
  /** Horní povrch střechy (absolutní y). */
  y: number
  /** Výška atiky nad povrchem střechy (m), 0 = bez atiky. */
  atika?: number
  atikaTl?: number
  atikaMaterial?: Material // výchozí 'omitka'
}
/** Šikmé střechy: obdélník = vnější líc stěn pod střechou (bez přesahu). */
export interface StrechaSikma extends StrechaZaklad {
  typ: 'sedlova' | 'valbova' | 'pultova'
  obdelnik: Obdelnik
  /** Výška okapové hrany nad vnějším lícem stěny (absolutní y) – horní povrch střechy v místě líce stěny. */
  okap: number
  /** Sklon ve stupních. */
  sklon: number
  /** Směr hřebene u sedlové a valbové ('x' = hřeben vede vodorovně po výkrese). Výchozí delší strana. */
  hreben?: 'x' | 'z'
  /** Pultová: kam střecha padá (nízká strana). */
  spad?: 'x+' | 'x-' | 'z+' | 'z-'
  /** Přesah u okapu a u štítu (m), výchozí 0,5 a 0,3. */
  presah?: number
  presahStit?: number
  /** Dozdít štíty pod střechou (výchozí ano) – materiál a tloušťka. */
  stity?: { material?: Material; tl?: number } | false
}
export type Strecha = StrechaPlocha | StrechaSikma

export type Smer = 'x+' | 'x-' | 'z+' | 'z-'
export interface RamenoSchodiste {
  /** Střed nástupní hrany prvního stupně. */
  od: Bod
  /** Kam rameno stoupá. */
  smer: Smer
  sirka: number
  /** Počet výšek (podstupnic) – z výkresu „16 × 172/280“ je to 16. */
  stupnu: number
  vyskaStupne: number // 0.172
  hloubkaStupne: number // 0.28
  /** Výška nástupu nad podlahou podlaží (m), výchozí 0 (u dalšího ramene výška podesty). */
  y0?: number
  /** Kreslit i poslední stupeň (výstup na podestu, která není podlahou). Výchozí ne – poslední „stupeň“ je podlaha nebo podesta. */
  posledniStupen?: boolean
}
export interface Schodiste {
  podlazi: string
  ramena: RamenoSchodiste[]
  podesty?: { obrys: Obdelnik; y: number }[] // y = výška povrchu podesty nad podlahou podlaží
  /** 'deska' = monolitické (zespodu uzavřené), 'stupne' = jen nášlapy na schodnicích. */
  konstrukce?: 'deska' | 'stupne'
  material?: Material
}

export interface Zabradli {
  podlazi: string
  /** Body zábradlí; třetí číslo = výška spodku nad podlahou podlaží (u schodů stoupá). */
  body: (Bod | [number, number, number])[]
  vyska?: number // 1.0
  druh?: 'tyce' | 'sklo' | 'plne'
}

export interface Teren {
  /** Výška upraveného terénu vůči ±0 (m), když nejsou body. Výchozí −0,3. */
  vyska?: number
  /** Výškové body z situace [x, z, y] (y vůči ±0,000). Mezi nimi se terén dopočítá. */
  body?: [number, number, number][]
  /** Hranice pozemku (tenká čára na terénu). */
  pozemek?: Bod[]
  /** Jak daleko od domu kreslit terén (m), výchozí 25. */
  okraj?: number
}

export interface Plocha {
  obrys: Obdelnik | Bod[]
  /** Horní povrch (absolutní y). Když chybí, plocha leží na terénu. */
  y?: number
  tl?: number // výchozí 0,15
  material: Material // 'dlazba', 'drevo' (paluby), 'strk', 'beton', 'trava'…
  popis?: string
}

export interface Plot {
  body: Bod[]
  vyska?: number // 1.5
  druh?: 'pletivo' | 'latky' | 'plny' | 'zivy'
  material?: Material
  /** Podezdívka (m), výchozí 0. */
  podezdivka?: number
}

export interface Ulice {
  /** Osa ulice. */
  body: Bod[]
  sirka?: number // vozovka, výchozí 5,5
  /** Chodník po obou stranách (m), výchozí 1,5; 0 = bez chodníku. */
  chodnik?: number
  /** Hluk ve vzdálenosti 10 m od osy (dB), výchozí 58. Klidná vedlejší ulice 52, hlavní silnice 68. */
  hluk?: number
  popis?: string
}

export type DruhRozvodu = 'topeni' | 'voda' | 'kanalizace' | 'elektro'
export interface Rozvod {
  druh: DruhRozvodu
  /** Trasa [x, y, z] (y absolutně, pod podlahou i pod zemí záporné). */
  body: [number, number, number][]
  prumer?: number // m, výchozí podle druhu
  barva?: string // např. studená #3e7fd6, teplá #d6453e
  popis?: string // „studená voda“ – ukáže se v legendě
}

export interface Kvadr {
  /** Protější rohy [x, y, z] (y absolutně). */
  od: [number, number, number]
  do: [number, number, number]
  material: Material
  /** Ke kterému podlaží patří (skrývání pater), nebo 'strecha' / 'venku' (výchozí). */
  skupina?: string
  popis?: string
}

export interface Okoli {
  /** Ručně vymodelované stavby v okolí: výrazná budova, kterou katastr nemá nebo má špatně. Nahradí stavby z katastru, které v ní leží. */
  stavby?: StavbaOkoli[]
  /** Obrysy, ve kterých se stavby z katastru nemají kreslit (zbořený dům, chyba v datech). */
  vynechat?: Bod[][]
}
/** Jeden kvádr / křídlo budovy v okolí; složitější budova = víc kusů. */
export interface StavbaOkoli {
  obrys: Bod[]
  /** Výška okapu (u ploché střechy horní hrany) nad patou (m). */
  vyska: number
  /** Pata (absolutní y modelu); výchozí terén uprostřed obrysu. Níž se zdi samy protáhnou až pod terén. */
  pata?: number
  /** Výchozí 'plocha'. Hřeben sedlové střechy vede podél nejdelší strany. */
  strecha?: 'plocha' | 'sedlova' | 'valbova'
  sklon?: number // stupně, výchozí 35
  barva?: string // fasáda
  barvaStrechy?: string
  /** Řady oken: počet podlaží, rozteč a rozměr oken (m), parapet nad podlahou. Bez `okna` je stavba bez oken. */
  okna?: { podlazi: number; vyskaPodlazi?: number; roztec?: number; sirka?: number; vyska?: number; parapet?: number }
  popis?: string
}

export interface Polozka {
  id?: string
  typ: string // klíč z KATALOG (src/nabytek/katalog.ts)
  /** Podlaží, nebo 'venku' (položka stojí na terénu). */
  podlazi: string
  x: number
  z: number
  rot?: number // stupně, po směru hodin při pohledu shora
  y?: number // výška nad podlahou (m)
  seed?: number // stromy: tvar
  /** Stromy: kdy byl vysazen (rok, např. 2024.25 = jaro 2024) a jak vysoký (m). Bez toho má výchozí stáří z katalogu. */
  vysazeno?: number
  vyska0?: number
  /** Zamčený kus nejde omylem přesunout. */
  zamceno?: boolean
  popis?: string
}

export interface Podklad {
  /** Soubor ve složce vykresy/, např. 'pudorys-1np.pdf'. */
  soubor: string
  strana?: number // výchozí 1
  podlazi: string
  /** Dva body, které znáš na výkrese i v modelu: [mm na papíře x, y] → [x, z] v modelu. Získáš je nástrojem `npm run vykres`. */
  body: [{ papir: Bod; model: Bod }, { papir: Bod; model: Bod }]
}
