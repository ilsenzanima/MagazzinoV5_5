import type { InventoryCount } from "@/lib/services/inventory-counts"
import type { ReviewRow } from "@/components/inventory/count/review-utils"
import { discrepancyOf, reviewTotals } from "@/components/inventory/count/review-utils"

const fmt = (n: number) => (Math.round(n * 1e5) / 1e5).toLocaleString("it-IT")
const eur = (n: number) => n.toLocaleString("it-IT", { style: "currency", currency: "EUR" })
const itDate = (d: string) => d.split("-").reverse().join("/")

const KIND_TEXT: Record<ReviewRow["kind"], string> = {
  non_contato: "Non contato",
  discordante: "Conte diverse",
  riconteggio: "Da riconteggiare",
  differenza: "Differenza",
  senza_differenza: "Coincide",
  confermato: "Confermato",
}

/**
 * Verbale finale della conta inventario: riepilogo, differenze per categoria,
 * articoli non contati e spazio per le firme. Solo admin (usa la giacenza del sistema).
 */
export async function generateInventoryCountPDF(count: InventoryCount, rows: ReviewRow[]): Promise<void> {
  const { default: jsPDF } = await import("jspdf")
  const { default: autoTable } = await import("jspdf-autotable")
  const doc = new jsPDF()
  const margin = 14
  const totals = reviewTotals(rows)

  // Intestazione
  doc.setFont("helvetica", "bold")
  doc.setFontSize(16)
  doc.text("VERBALE DI INVENTARIO", margin, 18)
  doc.setFontSize(11)
  doc.setFont("helvetica", "normal")
  doc.text(`${count.name}`, margin, 25)
  doc.setFontSize(9)
  const stato = count.status === "chiusa" ? "chiuso" : count.status === "in_revisione" ? "in revisione (bozza)" : count.status
  doc.text(`Giacenza di riferimento: ${itDate(count.referenceDate)}  ·  Stato: ${stato}  ·  Stampato il ${new Date().toLocaleDateString("it-IT")}`, margin, 31)
  if (count.notes) doc.text(`Note: ${count.notes}`, margin, 36)

  // Riepilogo
  autoTable(doc, {
    startY: count.notes ? 41 : 37,
    head: [["Riepilogo", ""]],
    body: [
      ["Articoli nell'elenco", String(totals.total)],
      ["Contati", String(totals.counted)],
      ["Non contati", String(totals.notCounted)],
      ["Con differenza", String(totals.withDiff)],
      ["Conte diverse / da riconteggiare", `${totals.discordant} / ${totals.recount}`],
      ["Difetto a sistema (merce in più del previsto)", eur(totals.plusValue)],
      ["Eccesso a sistema (merce a sistema non trovata)", eur(Math.abs(totals.minusValue))],
      ["Netto (difetto - eccesso)", eur(totals.plusValue + totals.minusValue)],
    ],
    theme: "grid",
    styles: { fontSize: 9 },
    headStyles: { fillColor: [30, 41, 59] },
    columnStyles: { 1: { halign: "right" } },
    tableWidth: 100,
  })

  // Per categoria
  const byCat = new Map<string, { n: number; diffs: number; plus: number; minus: number }>()
  for (const r of rows) {
    const c = r.line.category || "Senza categoria"
    const e = byCat.get(c) ?? { n: 0, diffs: 0, plus: 0, minus: 0 }
    e.n++
    if (r.diff !== null && Math.abs(r.diff) > 0.0001) {
      e.diffs++
      if (r.diffValue !== null) { if (r.diffValue > 0) e.plus += r.diffValue; else e.minus += r.diffValue }
    }
    byCat.set(c, e)
  }
  type Last = { lastAutoTable?: { finalY: number } }
  const after = () => ((doc as unknown as Last).lastAutoTable?.finalY ?? 40) + 8
  autoTable(doc, {
    startY: after(),
    head: [["Categoria", "Articoli", "Con discrepanza", "Difetto a sistema", "Eccesso a sistema"]],
    body: Array.from(byCat.entries()).sort((a, b) => a[0].localeCompare(b[0], "it")).map(([c, e]) => [c, String(e.n), String(e.diffs), eur(e.plus), eur(Math.abs(e.minus))]),
    theme: "striped",
    styles: { fontSize: 8 },
    headStyles: { fillColor: [30, 41, 59] },
    columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } },
  })

  // Differenze
  const diffRows = rows.filter(r => r.diff !== null && Math.abs(r.diff) > 0.0001)
    .sort((a, b) => Math.abs(b.diffValue ?? 0) - Math.abs(a.diffValue ?? 0))
  doc.setFontSize(11); doc.setFont("helvetica", "bold")
  doc.text(`Discrepanze (${diffRows.length})`, margin, after())
  autoTable(doc, {
    startY: after() + 3,
    head: [["Codice", "Articolo", "Sistema", "Contati", "Discrepanza (rispetto al magazzino)", "Valore", "Esito"]],
    body: diffRows.map(r => [
      r.line.code,
      [r.line.name, r.line.model].filter(Boolean).join(" "),
      fmt(r.theory?.systemPieces ?? 0),
      fmt(r.counted ?? 0),
      discrepancyOf(r.counted ?? 0, r.theory?.systemPieces ?? 0).text,
      r.diffValue !== null ? eur(Math.abs(r.diffValue)) : "-",
      KIND_TEXT[r.kind],
    ]),
    theme: "striped",
    styles: { fontSize: 7.5 },
    headStyles: { fillColor: [30, 41, 59] },
    columnStyles: { 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" } },
  })

  // Da rivedere (conte diverse / riconteggi) e non contati
  const open = rows.filter(r => r.kind === "discordante" || r.kind === "riconteggio")
  if (open.length > 0) {
    doc.setFontSize(11); doc.setFont("helvetica", "bold")
    doc.text(`Conte diverse o da riconteggiare (${open.length})`, margin, after())
    autoTable(doc, {
      startY: after() + 3,
      head: [["Codice", "Articolo", "Stato"]],
      body: open.map(r => [r.line.code, [r.line.name, r.line.model].filter(Boolean).join(" "), KIND_TEXT[r.kind]]),
      theme: "striped", styles: { fontSize: 7.5 }, headStyles: { fillColor: [30, 41, 59] },
    })
  }
  // Gli articoli "non più usati" non sono obbligatori: si elencano solo quelli da contare per primi
  const notCounted = rows.filter(r => r.kind === "non_contato" && r.line.isPriority)
  if (notCounted.length > 0) {
    doc.setFontSize(11); doc.setFont("helvetica", "bold")
    doc.text(`Articoli più usati non contati (${notCounted.length})`, margin, after())
    autoTable(doc, {
      startY: after() + 3,
      head: [["Codice", "Articolo", "Sistema"]],
      body: notCounted.map(r => [r.line.code, [r.line.name, r.line.model].filter(Boolean).join(" "), fmt(r.theory?.systemPieces ?? 0)]),
      theme: "striped", styles: { fontSize: 7.5 }, headStyles: { fillColor: [30, 41, 59] },
      columnStyles: { 2: { halign: "right" } },
    })
  }

  // Firme (sempre su una pagina con spazio sufficiente)
  const pageH = doc.internal.pageSize.height
  let y = after() + 6
  if (y > pageH - 50) { doc.addPage(); y = 30 }
  doc.setFontSize(10); doc.setFont("helvetica", "normal")
  doc.text("Firme", margin, y)
  const lineY = y + 22
  doc.setLineWidth(0.3)
  doc.line(margin, lineY, margin + 75, lineY)
  doc.line(110, lineY, 110 + 75, lineY)
  doc.setFontSize(8)
  doc.text("Chi ha effettuato la conta", margin, lineY + 5)
  doc.text("Responsabile / Amministrazione", 110, lineY + 5)
  doc.text("Data ____ / ____ / ________", margin, lineY + 14)

  // Numero di pagina
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i); doc.setFontSize(8)
    doc.text(`Pagina ${i} di ${pages}`, doc.internal.pageSize.width - margin, pageH - 8, { align: "right" })
  }

  doc.save(`inventario-${count.referenceDate}-${count.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.pdf`)
}
