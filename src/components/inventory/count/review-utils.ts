import type { CountLine, CountMovements, CountTheory, LineSummary } from "@/lib/services/inventory-counts"

export type ReviewKind = "non_contato" | "discordante" | "riconteggio" | "differenza" | "senza_differenza" | "confermato"

export interface ReviewRow {
  line: CountLine
  theory: CountTheory | null
  summary?: LineSummary
  counted: number | null   // valore contato: scelto dall'admin, oppure quello su cui tutti concordano
  diff: number | null      // contato - giacenza del sistema, in pezzi
  diffValue: number | null // differenza in euro (prezzo medio dei lotti alla data)
  movedAfter: number
  movedLate: number
  kind: ReviewKind
}

const EPS = 0.0001
const round5 = (n: number) => Math.round(n * 1e5) / 1e5

// Valore contato di una riga: la scelta dell'admin vince; altrimenti l'ultima conta di ogni persona, se coincidono
export const countedValue = (line: CountLine, summary?: LineSummary): number | null => {
  if (line.finalPieces !== null) return line.finalPieces
  if (!summary) return null
  if (summary.discordant) return null
  return summary.last.countedPieces
}

export const buildReviewRows = (
  lines: CountLine[],
  theory: CountTheory[],
  summaries: Map<string, LineSummary>,
  movements: CountMovements[],
): ReviewRow[] => {
  const theoryByLine = new Map(theory.map(t => [t.lineId, t]))
  const moveByItem = new Map(movements.map(m => [m.itemId, m]))
  return lines.map(line => {
    const t = theoryByLine.get(line.id) ?? null
    const summary = summaries.get(line.id)
    const counted = countedValue(line, summary)
    const diff = counted !== null && t ? round5(counted - t.systemPieces) : null
    const unit = t && t.systemPieces > EPS ? t.systemValue / t.systemPieces : null
    const diffValue = diff !== null && unit !== null ? round5(diff * unit) : null
    const mv = moveByItem.get(line.itemId)
    let kind: ReviewKind
    if (line.status === "confermato") kind = "confermato"
    else if (line.status === "riconteggio") kind = "riconteggio"
    else if (counted === null) kind = summary ? "discordante" : "non_contato"
    else if (diff !== null && Math.abs(diff) > EPS) kind = "differenza"
    else kind = "senza_differenza"
    return { line, theory: t, summary, counted, diff, diffValue, movedAfter: mv?.movedAfter ?? 0, movedLate: mv?.movedLate ?? 0, kind }
  })
}

export interface ReviewTotals {
  total: number
  counted: number
  notCounted: number
  discordant: number
  recount: number
  withDiff: number
  toReview: number    // da rivedere: differenze non confermate, conte diverse, riconteggi
  confirmed: number
  plusValue: number   // somma delle differenze in piu, in euro
  minusValue: number  // somma delle differenze in meno, in euro (negativa)
}

export const reviewTotals = (rows: ReviewRow[]): ReviewTotals => {
  const t: ReviewTotals = { total: rows.length, counted: 0, notCounted: 0, discordant: 0, recount: 0, withDiff: 0, toReview: 0, confirmed: 0, plusValue: 0, minusValue: 0 }
  for (const r of rows) {
    if (r.counted !== null) t.counted++
    if (r.kind === "non_contato") t.notCounted++
    if (r.kind === "discordante") t.discordant++
    if (r.kind === "riconteggio") t.recount++
    if (r.kind === "confermato") t.confirmed++
    if (r.kind === "differenza" || r.kind === "discordante" || r.kind === "riconteggio") t.toReview++
    if (r.diff !== null && Math.abs(r.diff) > EPS) {
      t.withDiff++
      if (r.diffValue !== null) { if (r.diffValue > 0) t.plusValue += r.diffValue; else t.minusValue += r.diffValue }
    }
  }
  t.plusValue = round5(t.plusValue); t.minusValue = round5(t.minusValue)
  return t
}

// Discrepanza espressa rispetto al MAGAZZINO (sistema), non rispetto al contato:
// contati < sistema  -> la merce risulta a sistema ma non c'e': "Eccesso a sistema"
// contati > sistema  -> la merce c'e' ma non risulta a sistema: "Difetto a sistema"
export interface Discrepancy {
  kind: "eccesso" | "difetto" | "nessuna"
  qty: number     // sempre positiva
  text: string
}

export const discrepancyOf = (counted: number, system: number): Discrepancy => {
  const diff = round5(counted - system)
  if (Math.abs(diff) <= EPS) return { kind: "nessuna", qty: 0, text: "Nessuna discrepanza" }
  const qty = Math.abs(diff)
  const n = qty.toLocaleString("it-IT")
  return diff < 0
    ? { kind: "eccesso", qty, text: `Eccesso a sistema: ${n}` }
    : { kind: "difetto", qty, text: `Difetto a sistema: ${n}` }
}

// Somma delle discrepanze di piu conte attive sullo stesso articolo (contati - sistema, conta per conta).
// Esempio: conta A = -1, conta B = -10 -> -11 = "Eccesso a sistema: 11". Eliminando B resta -1.
export const sumDiscrepancies = (items: { systemPieces: number | null; countedPieces: number | null }[]): { total: number; used: number } => {
  let total = 0, used = 0
  for (const i of items) {
    if (i.systemPieces === null || i.countedPieces === null) continue
    total += i.countedPieces - i.systemPieces
    used++
  }
  return { total: round5(total), used }
}

// Come discrepancyOf, ma partendo dalla differenza gia calcolata (contati - sistema)
export const discrepancyFromDiff = (diff: number): Discrepancy => discrepancyOf(diff, 0)
