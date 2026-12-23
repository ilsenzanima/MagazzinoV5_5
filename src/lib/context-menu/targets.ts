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
