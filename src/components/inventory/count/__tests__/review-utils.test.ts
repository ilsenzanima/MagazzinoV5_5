import { discrepancyOf, discrepancyFromDiff, sumDiscrepancies, buildReviewRows, countedValue, reviewTotals } from "../review-utils"
import { summarizeEntries, type CountEntry, type CountLine } from "@/lib/services/inventory-counts"

const line = (id: string, over: Partial<CountLine> = {}): CountLine => ({
  id, itemId: "item-" + id, sortRank: 1, usageCount: 0, hasStockElsewhere: false, isPriority: true, status: "da_contare",
  code: id, name: id, model: "", brand: "", category: "", unit: "pz", coefficient: 1, packQuantity: null, imageUrl: null,
  finalPieces: null, note: null, ...over,
})
const entry = (lineId: string, user: string, pieces: number, at = "2026-12-31T10:00:00Z"): CountEntry => ({
  id: `${lineId}-${user}-${pieces}-${at}`, lineId, countedPieces: pieces, packs: null, packSize: null, loosePieces: null, isEstimate: false,
  note: null, photoPath: null, createdBy: user, createdByName: user, createdAt: at,
})
const theory = (lineId: string, pieces: number, value: number) => ({ lineId, systemPieces: pieces, systemQuantity: pieces, systemValue: value, otherWarehousesPieces: 0 })

describe("revisione inventario", () => {
  it("somma al teorico i movimenti fatti dopo la fotografia e prima della conta (uscite e rientri)", () => {
    const lines = [line("u"), line("r"), line("n")]
    const entries = [entry("u", "u1", 50), entry("r", "u1", 130), entry("n", "u1", 50)]
    const mv = [
      { itemId: "item-u", movedCounted: -50, movedNotCounted: 0 },   // escono 50 prima della conta: 100 -> 50
      { itemId: "item-r", movedCounted: 30, movedNotCounted: 0 },    // rientrano 30: 100 -> 130
      { itemId: "item-n", movedCounted: 0, movedNotCounted: -50 },   // uscita dopo la conta: solo avviso
    ]
    const rows = buildReviewRows(lines, [theory("u", 100, 100), theory("r", 100, 100), theory("n", 100, 100)], summarizeEntries(entries), mv)
    const by = Object.fromEntries(rows.map(r => [r.line.id, r]))
    expect(by.u.theory?.systemPieces).toBe(50)
    expect(by.u.snapshotPieces).toBe(100)
    expect(by.u.diff).toBe(0)
    expect(by.u.kind).toBe("senza_differenza")
    expect(by.r.diff).toBe(0)
    expect(by.n.diff).toBe(-50) // l'uscita dopo la conta non cambia il teorico
    expect(by.n.movedNotCounted).toBe(-50)
  })

  it("classifica le righe e calcola differenze e valori", () => {
    const lines = [line("a"), line("b"), line("c"), line("d"), line("e", { status: "confermato", finalPieces: 7 })]
    // entries dalla piu recente
    const entries = [
      entry("a", "u1", 8),               // sistema 10 -> -2
      entry("b", "u1", 5), entry("b", "u2", 6), // discordanti
      entry("c", "u1", 20),              // coincide con 20
      // d non contato
    ]
    const rows = buildReviewRows(lines, [theory("a", 10, 100), theory("b", 5, 5), theory("c", 20, 40), theory("d", 3, 3), theory("e", 10, 10)], summarizeEntries(entries), [])
    const k = Object.fromEntries(rows.map(r => [r.line.id, r.kind]))
    expect(k).toEqual({ a: "differenza", b: "discordante", c: "senza_differenza", d: "non_contato", e: "confermato" })
    const a = rows.find(r => r.line.id === "a")!
    expect(a.diff).toBe(-2)
    expect(a.diffValue).toBe(-20) // 10 euro a pezzo
    const t = reviewTotals(rows)
    expect(t).toMatchObject({ total: 5, counted: 3, notCounted: 1, discordant: 1, toReview: 2, confirmed: 1 })
    expect(t.minusValue).toBe(-20 + -3) // a: -20; e confermato a 7 su 10 pezzi da 1 euro = -3
  })

  it("la scelta dell'admin vince sulle conte; senza scelta servono conte concordi", () => {
    const l = line("x", { finalPieces: 9 })
    expect(countedValue(l, summarizeEntries([entry("x", "u1", 5), entry("x", "u2", 6)]).get("x"))).toBe(9)
    expect(countedValue(line("y"), summarizeEntries([entry("y", "u1", 5), entry("y", "u2", 5)]).get("y"))).toBe(5)
    expect(countedValue(line("z"), undefined)).toBeNull()
  })

  it("una persona che si corregge non crea conte diverse", () => {
    const s = summarizeEntries([entry("w", "u1", 7, "2026-12-31T11:00:00Z"), entry("w", "u1", 5, "2026-12-31T10:00:00Z")]).get("w")!
    expect(s.discordant).toBe(false)
    expect(s.last.countedPieces).toBe(7)
  })
})

describe("discrepancyOf", () => {
  it("dice eccesso a sistema se i contati sono meno del sistema", () => {
    expect(discrepancyOf(200, 362)).toEqual({ kind: "eccesso", qty: 162, text: "Eccesso a sistema: 162" })
  })
  it("dice difetto a sistema se i contati sono piu del sistema", () => {
    expect(discrepancyOf(10, 4).text).toBe("Difetto a sistema: 6")
  })
  it("nessuna discrepanza se coincidono", () => {
    expect(discrepancyOf(5, 5).kind).toBe("nessuna")
  })
})

describe("sumDiscrepancies", () => {
  it("somma le differenze di piu conte attive", () => {
    const total = sumDiscrepancies([{ diffPieces: -1 }, { diffPieces: -10 }])
    expect(total).toBe(-11)
    expect(discrepancyFromDiff(total).text).toBe("Eccesso a sistema: 11")
  })
  it("una rettifica in uscita scala l'eccesso, eliminando la conta resta il resto", () => {
    expect(sumDiscrepancies([{ diffPieces: -162 }, { diffPieces: 100 }])).toBe(-62)
    expect(sumDiscrepancies([{ diffPieces: -1 }])).toBe(-1)
  })
})
