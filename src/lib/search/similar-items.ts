// Calcolo del «perché» un articolo esistente assomiglia a quello che si sta scrivendo (avviso doppioni).
// Parte pura, senza database: la ricerca dei candidati sta in inventoryApi.findSimilar.
import { matchesSearch, normalizeSearchText } from "./tolerant-search"

export interface SimilarCandidate {
  id: string
  code: string
  name: string
  model: string
  brand: string
  quantity: number
  supplierCode?: string | null
  aliases?: string[]
  // Come è stato trovato (per i segnali che non dipendono dal nome)
  bySupplierCode?: boolean
  byBrandModel?: boolean
  byNameSearch?: boolean
}

export interface SimilarItem extends SimilarCandidate {
  reasons: string[]
  score: number
  exact: boolean
}

export interface SimilarQuery { name: string; model?: string; brand?: string }

export const norm = (v: string | null | undefined) => normalizeSearchText(v).replace(/\s+/g, " ").trim()

// Punteggio e motivi per un candidato: più alto = più probabile doppione
export function describeCandidate(q: SimilarQuery, c: SimilarCandidate): SimilarItem | null {
  const qName = norm(q.name)
  const qModel = norm(q.model)
  const reasons: string[] = []
  let score = 0
  let exact = false

  const sameName = !!qName && norm(c.name) === qName
  if (sameName && norm(c.model) === qModel) {
    exact = true
    score = 100
    reasons.push(qModel ? "stesso nome e stessa variante" : "stesso nome")
  } else if (sameName && !qModel) {
    // Variante non ancora indicata: si mostrano gli articoli con lo stesso nome (e le loro varianti).
    // Se la variante è scritta e diversa, non è più un doppione: l'avviso sparisce.
    score = Math.max(score, 30)
    reasons.push(c.model ? `stesso nome (variante: ${c.model})` : "stesso nome")
  }

  if (c.bySupplierCode) {
    score = Math.max(score, 80)
    reasons.push("stesso codice fornitore")
  }

  if (qName.length >= 3 && !sameName) {
    const alias = (c.aliases ?? []).find(a => norm(a) === qName || matchesSearch([a], q.name))
    if (alias) {
      score = Math.max(score, 60)
      reasons.push(`è un alias («${alias}»)`)
    }
  }

  // Stessa marca e variante da sola non basta (la stessa misura esiste su prodotti diversi): conta solo se anche il nome è affine
  if (c.byBrandModel && c.byNameSearch) {
    score = Math.max(score, 50)
    reasons.push("stessa marca e stessa variante")
  }

  if (!reasons.length && !sameName && c.byNameSearch) {
    score = 20
    reasons.push("nome simile")
  }

  return reasons.length ? { ...c, reasons, score, exact } : null
}

// Ordina per probabilità e tiene i primi
export function rankSimilar(q: SimilarQuery, candidates: SimilarCandidate[], limit = 5): SimilarItem[] {
  return candidates
    .map(c => describeCandidate(q, c))
    .filter((r): r is SimilarItem => !!r)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, limit)
}
