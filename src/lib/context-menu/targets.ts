// Logica pura del menu tasto destro: cosa c'è sotto il cursore e se lasciare il menu del browser.
// Tenuta fuori dal componente per poterla provare con i test.

// Le righe cliccabili che usano router.push dichiarano il loro indirizzo con questo attributo
export const CTX_HREF_ATTR = "data-ctx-href"
// Un elemento (o un suo contenitore) con questo attributo mantiene sempre il menu del browser
export const NATIVE_MENU_ATTR = "data-native-menu"

const TEXT_FIELD_SELECTOR = "input, textarea, select, [contenteditable=''], [contenteditable='true'], [contenteditable='plaintext-only']"
// Tipi di input che non sono campi di testo (pulsanti, caselle): lì il nostro menu va bene
const NON_TEXT_INPUTS = new Set(["button", "submit", "reset", "checkbox", "radio", "image", "range", "color", "file"])

export function isTextField(el: Element | null): boolean {
  const field = el?.closest(TEXT_FIELD_SELECTOR)
  if (!field) return false
  if (field instanceof HTMLInputElement && NON_TEXT_INPUTS.has(field.type)) return false
  return true
}

// true = non intercettare: resta il menu del browser
export function shouldUseNativeMenu(target: EventTarget | null, opts: { shiftKey?: boolean; pathname?: string }): boolean {
  if (opts.shiftKey) return true
  const path = opts.pathname ?? ""
  if (path === "/print" || path.startsWith("/print/")) return true
  if (!(target instanceof Element)) return true
  if (target.closest(`[${NATIVE_MENU_ATTR}]`)) return true
  return isTextField(target)
}

// Indirizzo (assoluto) dell'elemento sotto il cursore, se è un link o una riga cliccabile
export function findLinkHref(target: EventTarget | null, base: string): string | null {
  if (!(target instanceof Element)) return null
  const holder = target.closest(`a[href], [${CTX_HREF_ATTR}]`)
  if (!holder) return null
  const raw = holder.getAttribute("href") ?? holder.getAttribute(CTX_HREF_ATTR)
  if (!raw) return null
  const lower = raw.trim().toLowerCase()
  if (lower.startsWith("javascript:") || lower === "#" || lower.startsWith("#")) return null
  try {
    return new URL(raw, base).toString()
  } catch {
    return null
  }
}

// --- Articoli (materiali) ---------------------------------------------------
// Una riga che mostra un articolo del magazzino lo dichiara con questi attributi (si usa con lo spread:
// <TableRow {...ctxItem(id, nome, codice)}>). Il menu del tasto destro offre allora le azioni sull'articolo.
export const CTX_ITEM_ATTR = "data-ctx-item"

export interface CtxItem { id: string; name: string; code: string | null }

export function ctxItem(id: string | null | undefined, name?: string | null, code?: string | null): Record<string, string> {
  if (!id) return {}
  const attrs: Record<string, string> = { [CTX_ITEM_ATTR]: id, "data-ctx-item-name": name ?? "" }
  if (code) attrs["data-ctx-item-code"] = code
  return attrs
}

export function findCtxItem(target: EventTarget | null): CtxItem | null {
  if (!(target instanceof Element)) return null
  const holder = target.closest(`[${CTX_ITEM_ATTR}]`)
  const id = holder?.getAttribute(CTX_ITEM_ATTR)
  if (!holder || !id) return null
  return { id, name: holder.getAttribute("data-ctx-item-name") ?? "", code: holder.getAttribute("data-ctx-item-code") || null }
}

// Numero scritto a mano («1,5» o «1.5»): null se vuoto o non valido
export function parseQuantityInput(text: string): number | null {
  const t = text.trim().replace(",", ".")
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

// Pagine dove si sta creando o modificando qualcosa (nuova bolla, acquisto, fattura, commessa...):
// qui il menu non deve mai portare via dalla pagina, altrimenti si perde il lavoro in corso
export function isCreationPath(pathname: string): boolean {
  return /(^|\/)(new|edit)(\/|$)/.test(pathname)
}

// --- Segnala un elemento --------------------------------------------------------
export interface ElementInfo {
  kind: string          // pulsante, link, campo, cella, riga...
  label: string         // scritta o etichetta (mai il valore scritto nei campi)
  row: string           // testo della riga/scheda che lo contiene (breve)
  path: string          // percorso tecnico, es. main > table > tr > td > button
  x: number; y: number; width: number; height: number
}

const SIGNIFICANT = "button, a[href], [role='button'], [role='menuitem'], [role='tab'], input, select, textarea, label, img, th, td, tr, li, [data-ctx-item], h1, h2, h3, h4"

const short = (t: string | null | undefined, max: number) => {
  const clean = (t ?? "").replace(/\s+/g, " ").trim()
  return clean.length > max ? clean.slice(0, max - 1) + "…" : clean
}

function kindOf(el: Element): string {
  const tag = el.tagName.toLowerCase()
  if (tag === "button" || el.getAttribute("role") === "button") return "pulsante"
  if (tag === "a") return "link"
  if (tag === "input" || tag === "select" || tag === "textarea") return "campo"
  if (tag === "label") return "etichetta"
  if (tag === "img") return "immagine"
  if (tag === "td" || tag === "th") return "cella"
  if (tag === "tr" || el.hasAttribute(CTX_ITEM_ATTR)) return "riga"
  if (tag === "li") return "voce di elenco"
  if (/^h[1-4]$/.test(tag)) return "titolo"
  if (el.getAttribute("role") === "tab") return "scheda"
  return "elemento"
}

function labelOf(el: Element): string {
  const aria = el.getAttribute("aria-label") || el.getAttribute("title")
  if (aria) return short(aria, 80)
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    // per privacy non si registra mai quello che l'utente ha scritto
    const ph = el.getAttribute("placeholder") || el.getAttribute("name") || el.id
    return short(ph, 80)
  }
  if (el instanceof HTMLImageElement) return short(el.alt, 80)
  return short(el.textContent, 80)
}

function pathOf(el: Element): string {
  const parts: string[] = []
  let cur: Element | null = el
  while (cur && cur !== document.body && parts.length < 5) {
    let p = cur.tagName.toLowerCase()
    const testId = cur.getAttribute("data-testid")
    if (testId) p += `[${testId}]`
    else if (cur.id) p += `#${cur.id}`
    else if (typeof cur.className === "string" && cur.className.trim()) {
      const first = cur.className.trim().split(/\s+/).find(c => /^[a-z][\w-]{2,}$/i.test(c))
      if (first) p += `.${first}`
    }
    parts.unshift(p)
    cur = cur.parentElement
  }
  return parts.join(" > ")
}

// Descrive l'elemento sotto il mouse; null se è solo lo sfondo della pagina
export function describeElement(target: EventTarget | null): ElementInfo | null {
  if (!(target instanceof Element)) return null
  const el = target.closest(SIGNIFICANT) ?? target
  if (el === document.body || el === document.documentElement) return null
  const rect = el.getBoundingClientRect()
  const rowEl = el.closest("tr, li, [data-ctx-item]")
  return {
    kind: kindOf(el),
    label: labelOf(el),
    row: rowEl && rowEl !== el ? short(rowEl.textContent, 100) : "",
    path: pathOf(el),
    x: Math.round(rect.left), y: Math.round(rect.top), width: Math.round(rect.width), height: Math.round(rect.height),
  }
}

export interface DeviceInfo {
  viewport: string; screen: string; pixelRatio: number; touch: boolean; userAgent: string; version: string
}

export function formatElementReport(el: ElementInfo | null, dev: DeviceInfo): string {
  const lines = ["", "— Dettagli tecnici (scritti in automatico) —"]
  if (el) {
    lines.push(`Elemento: ${el.kind}${el.label ? ` «${el.label}»` : ""}`)
    if (el.row) lines.push(`Nella riga: ${el.row}`)
    lines.push(`Posizione: x ${el.x}, y ${el.y}, ${el.width}×${el.height} px`)
    lines.push(`Percorso: ${el.path}`)
  }
  lines.push(`Schermo: finestra ${dev.viewport}, schermo ${dev.screen}, zoom schermo ${dev.pixelRatio}, ${dev.touch ? "touch" : "mouse"}`)
  lines.push(`Browser: ${dev.userAgent}`)
  lines.push(`Versione del sito: ${dev.version}`)
  return lines.join("\n")
}
