/** @jest-environment node */
import { generateInventoryCountPDF } from "../inventory-count-pdf"
import type { ReviewRow } from "@/components/inventory/count/review-utils"

const saved: string[] = []
jest.mock("jspdf", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const real = jest.requireActual("jspdf")
  const Real = real.default ?? real.jsPDF
  return { __esModule: true, default: class extends Real { constructor(...a: unknown[]) { super(...a); (this as unknown as { save: unknown }).save = (name: string) => { saved.push(name) } } } }
})

const row = (kind: ReviewRow["kind"], counted: number | null, sys: number, priority = true): ReviewRow => ({
  line: { id: "l" + kind, itemId: "i", sortRank: 1, usageCount: 1, hasStockElsewhere: false, isPriority: priority, status: "contato", code: "C1", name: "Articolo", model: "", brand: "", category: "Silicone", unit: "PZ", coefficient: 1, packQuantity: null, imageUrl: null, finalPieces: null, note: null },
  theory: { lineId: "l", systemPieces: sys, systemQuantity: sys, systemValue: sys * 2, otherWarehousesPieces: 0 },
  counted, diff: counted === null ? null : counted - sys, diffValue: counted === null ? null : (counted - sys) * 2,
  snapshotPieces: sys, movedCounted: 0, movedNotCounted: 0, kind,
})

it("crea il verbale PDF senza errori", async () => {
  await generateInventoryCountPDF(
    { id: "c", name: "Inventario 2026", referenceDate: "2026-12-31", status: "chiusa", notes: null, createdAt: "", closedAt: null },
    [row("differenza", 200, 362), row("non_contato", null, 5), row("senza_differenza", 3, 3), row("non_contato", null, 1, false)],
  )
  expect(saved[0]).toMatch(/^inventario-2026-12-31-/)
})
