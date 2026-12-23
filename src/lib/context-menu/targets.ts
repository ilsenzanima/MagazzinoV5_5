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
