import { matchesSearch, normalizeSearchText, wordMatches } from "../search/tolerant-search"

const vite = ["VC-35", "Vite cartongesso punta chiodo 3,5x35 nero", "Fischer", "Viteria", "conf. da 1000"]

describe("ricerca tollerante", () => {
  it("ignora maiuscole e accenti", () => {
    expect(normalizeSearchText("Perché ÈÀ")).toBe("perche ea")
    expect(matchesSearch(["Perché"], "PERCHE")).toBe(true)
  })

  it("trova con le parole in disordine", () => {
    expect(matchesSearch(vite, "nero cartongesso vite")).toBe(true)
    expect(matchesSearch(vite, "vite martello")).toBe(false)
  })

  it("accetta un piccolo errore di battitura", () => {
    expect(matchesSearch(vite, "catongesso")).toBe(true)
    expect(matchesSearch(vite, "cartongeso vite")).toBe(true)
    expect(matchesSearch(["Avvitatore Makita"], "avvitattore")).toBe(true)
    // due errori in una parola lunga (manca una r e una s)
    expect(matchesSearch(vite, "catongeso")).toBe(true)
  })

  it("non confonde parole diverse", () => {
    expect(matchesSearch(["Martello da carpentiere"], "trapano")).toBe(false)
    expect(matchesSearch(["Cartongesso"], "cartuccia")).toBe(false)
  })

  it("non applica errori ai numeri e alle parole corte", () => {
    expect(wordMatches("3,5x30", "vite 3,5x35")).toBe(false)
    expect(wordMatches("viti", "vite")).toBe(false)
  })

  it("capisce il carattere jolly *", () => {
    expect(matchesSearch(vite, "vite*cartong*")).toBe(true)
    expect(matchesSearch(vite, "vite*martello")).toBe(false)
    expect(matchesSearch(vite, "*chiodo*nero")).toBe(true)
  })

  it("capisce ? come una sola lettera e tratta il resto come testo", () => {
    expect(wordMatches("vi?e", "vite nera")).toBe(true)
    expect(wordMatches("3,5x(*", "vite 3,5x(35)")).toBe(true)
  })

  it("senza testo cercato mostra tutto", () => {
    expect(matchesSearch(["x"], "   ")).toBe(true)
  })
})
