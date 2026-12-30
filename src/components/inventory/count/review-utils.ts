import type { CountLine, CountMovements, CountTheory, LineSummary } from "@/lib/services/inventory-counts"

export type ReviewKind = "non_contato" | "discordante" | "riconteggio" | "differenza" | "senza_differenza" | "confermato"

export interface ReviewRow {
  line: CountLine
  theory: CountTheory | null
  summary?: LineSummary
  counted: number | null   // valore contato: scelto dall'admin, oppure quello su cui tutti concordano
  diff: number | null      // contato - giacenza del sistema, in pezzi
  diffValue: number | null // differenza in euro (prezzo medio dei lotti alla data)
  snapshotPieces: number | null // fotografia alla data di riferimento (theory.systemPieces e' gia il teorico atteso)
  movedCounted: number     // movimenti dopo la fotografia e prima della conta: gia sommati al sistema
  movedNotCounted: number  // movimenti registrati dopo la conta: solo avviso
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
    const t0 = theoryByLine.get(line.id) ?? null
    const mv = moveByItem.get(line.itemId)
    const movedCounted = mv?.movedCounted ?? 0
    // Teorico atteso = fotografia + movimenti (uscite meno, entrate e rientri piu) fatti prima della conta dell'articolo
    const t = t0 ? { ...t0, systemPieces: round5(t0.systemPieces + movedCounted) } : null
    const summary = summaries.get(line.id)
    const counted = countedValue(line, summary)
    const diff = counted !== null && t ? round5(counted - t.systemPieces) : null
    const unit = t0 && t0.systemPieces > EPS ? t0.systemValue / t0.systemPieces : null
    const diffValue = diff !== null && unit !== null ? round5(diff * unit) : null
    let kind: ReviewKind
    if (line.status === "confermato") kind = "confermato"
    else if (line.status === "riconteggio") kind = "riconteggio"
    else if (counted === null) kind = summary ? "discordante" : "non_contato"
    else if (diff !== null && Math.abs(diff) > EPS) kind = "differenza"
    else kind = "senza_differenza"
    return { line, theory: t, summary, counted, diff, diffValue, snapshotPieces: t0 ? t0.systemPieces : null, movedCounted, movedNotCounted: mv?.movedNotCounted ?? 0, kind }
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

// Somma delle discrepanze dell'articolo: conte attive (contati - sistema) e rettifiche gia fatte in bolla.
// Esempio: conta A = -1, conta B = -10 -> -11 = "Eccesso a sistema: 11". Una rettifica con uscita di 5 -> -6.
export const sumDiscrepancies = (items: { diffPieces: number }[]): number =>
  round5(items.reduce((s, i) => s + i.diffPieces, 0))

// Come discrepancyOf, ma partendo dalla differenza gia calcolata (contati - sistema)
export const discrepancyFromDiff = (diff: number): Discrepancy => discrepancyOf(diff, 0)
