// Ricerca tollerante usata dagli elenchi che filtrano gia' nel browser (selettori di articoli, righe di movimento).
// Stesse regole della ricerca del database (funzione get_inventory_search):
//  - le parole possono stare in disordine;
//  - maiuscole e accenti non contano;
//  - * vale "qualsiasi testo" e ? vale "una lettera" (es. "vite*cartong*");
//  - un piccolo errore di battitura non impedisce di trovare la parola (solo per parole di sole lettere, almeno 5).

/** Minuscolo e senza accenti */
export function normalizeSearchText(value: string | null | undefined): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
}

/** Parole da cercare: normalizzate, senza vuoti, massimo 8 */
export function searchWords(query: string | null | undefined): string[] {
  return normalizeSearchText(query).split(/\s+/).filter(Boolean).slice(0, 8)
}

const escapeRegex = (s: string) => s.replace(/[.+^${}()|[\]\\]/g, "\\$&")

// Distanza di modifica massima tra due parole (inserire, togliere o cambiare una lettera = 1)
function editDistanceWithin(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      cur.push(v)
      if (v < rowMin) rowMin = v
    }
    if (rowMin > max) return false
    prev = cur
  }
  return prev[b.length] <= max
}

/**
 * Una parola cercata corrisponde al testo?
 * @param word parola gia' normalizzata
 * @param haystack testo gia' normalizzato
 * @param fuzzy se true accetta anche un piccolo errore di battitura
 */
export function wordMatches(word: string, haystack: string, fuzzy = true): boolean {
  if (!word) return true
  if (/[*?]/.test(word)) {
    const pattern = word.split("").map(ch => (ch === "*" ? ".*" : ch === "?" ? "." : escapeRegex(ch))).join("")
    return new RegExp(pattern).test(haystack)
  }
  if (haystack.includes(word)) return true
  if (!fuzzy || !/^[a-z]{5,}$/.test(word)) return false
  const max = word.length >= 9 ? 2 : 1
  return haystack.split(/[^a-z0-9]+/).some(token => {
    if (token.length < 4) return false
    // la parola puo' essere scritta intera o solo l'inizio di quella dell'articolo
    return editDistanceWithin(word, token, max) || editDistanceWithin(word, token.slice(0, word.length), max)
  })
}

/** Tutte le parole cercate (in qualsiasi ordine) devono corrispondere ad almeno uno dei campi */
export function matchesSearch(fields: Array<string | null | undefined>, query: string, fuzzy = true): boolean {
  const words = searchWords(query)
  if (words.length === 0) return true
  const normalized = fields.map(normalizeSearchText)
  return words.every(w => normalized.some(f => wordMatches(w, f, fuzzy)))
}
