import { rankSimilar, SimilarCandidate } from "../search/similar-items"

const base = (o: Partial<SimilarCandidate>): SimilarCandidate => ({ id: "x", code: "C", name: "", model: "", brand: "", quantity: 0, ...o })

describe("avviso doppioni: motivi e ordine", () => {
  it("riconosce stesso nome e stessa variante, senza badare a maiuscole e spazi", () => {
    const r = rankSimilar({ name: "Vite  Cartongesso", model: "3,5x35" }, [base({ id: "a", name: "vite cartongesso", model: "3,5X35", byNameSearch: true })])
    expect(r[0].exact).toBe(true)
    expect(r[0].reasons[0]).toMatch(/stesso nome e stessa variante/)
  })

  it("stesso nome ma altra variante non è identico", () => {
    const r = rankSimilar({ name: "Vite", model: "3,5x35" }, [base({ id: "a", name: "Vite", model: "3,5x30", byNameSearch: true })])
    // la variante scritta è diversa: non è più un doppione, l'avviso sparisce
    expect(r).toHaveLength(0)
  })

  it("senza variante scritta mostra lo stesso nome con le sue varianti", () => {
    const r = rankSimilar({ name: "Vite" }, [base({ id: "a", name: "Vite", model: "3,5x30", byNameSearch: true })])
    expect(r[0].exact).toBe(false)
    expect(r[0].reasons).toEqual(["stesso nome (variante: 3,5x30)"])
  })

  it("stessa marca e variante ma nome diverso non basta", () => {
    expect(rankSimilar({ name: "Porta REI", model: "60", brand: "Promat" }, [base({ id: "a", name: "Pannello", model: "60", brand: "Promat", byBrandModel: true })])).toHaveLength(0)
    expect(rankSimilar({ name: "Porta REI", model: "60", brand: "Promat" }, [base({ id: "b", name: "Porta REI 60 min", model: "60", brand: "Promat", byBrandModel: true, byNameSearch: true })])[0].reasons).toContain("stessa marca e stessa variante")
  })

  it("trova un nome completamente diverso dal codice fornitore o dall'alias", () => {
    const r = rankSimilar({ name: "viti nere" }, [
      base({ id: "a", name: "Fosfatate DG 35", aliases: ["viti nere da cartongesso"], byNameSearch: true }),
      base({ id: "b", name: "Altro articolo", bySupplierCode: true }),
    ])
    expect(r.map(x => x.id)).toEqual(["b", "a"])
    expect(r[1].reasons[0]).toMatch(/alias/)
    expect(r[0].reasons).toEqual(["stesso codice fornitore"])
  })

  it("mette prima i più probabili, al massimo 5, e scarta chi non ha motivi", () => {
    const many = Array.from({ length: 8 }, (_, i) => base({ id: `n${i}`, name: `Simile ${i}`, byNameSearch: true }))
    const r = rankSimilar({ name: "qualcosa" }, [base({ id: "no", name: "Mai trovato" }), ...many, base({ id: "bm", name: "Zeta", bySupplierCode: true })])
    expect(r).toHaveLength(5)
    expect(r[0].id).toBe("bm")
    expect(r.find(x => x.id === "no")).toBeUndefined()
  })
})
