import { adjustCapacity, type AdjustLine } from "../discrepancy-adjust"

const l = (tempId: string, itemId: string, pieces: string, adj = false): AdjustLine => ({ tempId, itemId, pieces, adjustsDiscrepancy: adj })

describe("adjustCapacity", () => {
  it("eccesso a sistema (residuo negativo) si sistema solo con uscita o vendita", () => {
    const lines = [l("a", "i1", "")]
    expect(adjustCapacity(lines[0], lines, "exit", { i1: -162 }, {})).toEqual({ eligible: true, max: 162 })
    expect(adjustCapacity(lines[0], lines, "sale", { i1: -162 }, {}).eligible).toBe(true)
    expect(adjustCapacity(lines[0], lines, "entry", { i1: -162 }, {}).eligible).toBe(false)
  })
  it("difetto a sistema (residuo positivo) si sistema solo con entrata", () => {
    const lines = [l("a", "i1", "")]
    expect(adjustCapacity(lines[0], lines, "entry", { i1: 6 }, {})).toEqual({ eligible: true, max: 6 })
    expect(adjustCapacity(lines[0], lines, "exit", { i1: 6 }, {}).eligible).toBe(false)
  })
  it("non c'e' discrepanza o tipo di bolla diverso: niente spunta", () => {
    const lines = [l("a", "i1", "")]
    expect(adjustCapacity(lines[0], lines, "exit", {}, {}).eligible).toBe(false)
    expect(adjustCapacity(lines[0], lines, "waste", { i1: -5 }, {}).eligible).toBe(false)
  })
  it("il massimo tiene conto delle altre righe dello stesso articolo", () => {
    const lines = [l("a", "i1", "100", true), l("b", "i1", "")]
    expect(adjustCapacity(lines[1], lines, "exit", { i1: -162 }, {}).max).toBe(62)
  })
  it("modificando una bolla la quota gia rettificata da questa bolla torna disponibile", () => {
    const lines = [l("a", "i1", "100", true)]
    // residuo attuale -62 (100 gia rettificati da questa bolla: contributo +100)
    expect(adjustCapacity(lines[0], lines, "exit", { i1: -62 }, { i1: 100 }).max).toBe(162)
  })
})
