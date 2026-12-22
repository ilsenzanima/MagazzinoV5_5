// Rettifica delle discrepanze di inventario in bolla ("Sistemo la discrepanza").
// residual = somma delle discrepanze dell'articolo in pezzi (contati - sistema, meno le rettifiche gia fatte):
//   negativo = eccesso a sistema (si compensa con un'uscita/vendita), positivo = difetto a sistema (si compensa con un'entrata).
// originalSigned = contributo delle righe che QUESTA bolla gia rettifica (uscita +pezzi, entrata -pezzi), da togliere
// quando si modifica una bolla esistente.

export interface AdjustLine {
  tempId: string
  itemId: string
  pieces: string
  adjustsDiscrepancy?: boolean
}

export interface AdjustCapacity {
  eligible: boolean
  max: number // pezzi ancora rettificabili da questa riga
}

export const adjustCapacity = (
  line: AdjustLine,
  lines: AdjustLine[],
  tab: string,
  residualByItem: Record<string, number>,
  originalSigned: Record<string, number>,
): AdjustCapacity => {
  if (!line.itemId || (tab !== "exit" && tab !== "sale" && tab !== "entry")) return { eligible: false, max: 0 }
  const residual = residualByItem[line.itemId] ?? 0
  const r0 = residual - (originalSigned[line.itemId] ?? 0)
  const available = tab === "entry" ? r0 : -r0
  if (available <= 0.0001) return { eligible: false, max: 0 }
  const others = lines
    .filter(l => l.tempId !== line.tempId && l.itemId === line.itemId && l.adjustsDiscrepancy)
    .reduce((s, l) => s + (parseFloat(l.pieces) || 0), 0)
  const max = Math.max(0, Math.round((available - others) * 1e5) / 1e5)
  return { eligible: true, max }
}
