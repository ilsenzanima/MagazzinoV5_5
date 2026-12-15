import { cleanAliases, MAX_ALIASES, MAX_ALIAS_LENGTH } from "../services/inventory"

describe("alias degli articoli", () => {
  it("toglie vuoti, spazi doppi e doppioni (senza badare a maiuscole e accenti)", () => {
    expect(cleanAliases(["  viti   nere ", "", "Viti nere", "perché", "PERCHE"])).toEqual(["viti nere", "perché"])
  })

  it("limita lunghezza e numero", () => {
    expect(cleanAliases(["a".repeat(200)])[0]).toHaveLength(MAX_ALIAS_LENGTH)
    const many = Array.from({ length: 50 }, (_, i) => `nome ${i}`)
    expect(cleanAliases(many)).toHaveLength(MAX_ALIASES)
  })
})
