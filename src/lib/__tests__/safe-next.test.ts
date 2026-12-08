import { safeNextPath } from "../safe-next"

describe("safeNextPath", () => {
  it("accetta percorsi interni con parametri", () => {
    expect(safeNextPath("/oauth/consent?authorization_id=abc")).toBe("/oauth/consent?authorization_id=abc")
  })
  it("usa il valore di riserva se manca", () => {
    expect(safeNextPath(null)).toBe("/dashboard")
    expect(safeNextPath("")).toBe("/dashboard")
  })
  it("rifiuta indirizzi esterni", () => {
    expect(safeNextPath("https://evil.com")).toBe("/dashboard")
    expect(safeNextPath("//evil.com")).toBe("/dashboard")
    expect(safeNextPath("/\\evil.com")).toBe("/dashboard")
    expect(safeNextPath("javascript:alert(1)")).toBe("/dashboard")
  })
})
