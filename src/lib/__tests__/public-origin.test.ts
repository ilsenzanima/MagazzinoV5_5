import { getPublicOrigin } from "../public-origin"

const req = (h: Record<string, string>) => ({ headers: new Headers(h), nextUrl: { origin: "http://localhost:8080" } })

describe("getPublicOrigin", () => {
  afterEach(() => { delete process.env.PUBLIC_BASE_URL })
  it("usa gli header del proxy", () => {
    expect(getPublicOrigin(req({ "x-forwarded-host": "a.up.railway.app", "x-forwarded-proto": "https" }))).toBe("https://a.up.railway.app")
  })
  it("senza x-forwarded-proto assume https per un host pubblico", () => {
    expect(getPublicOrigin(req({ host: "a.up.railway.app" }))).toBe("https://a.up.railway.app")
  })
  it("in locale resta http", () => {
    expect(getPublicOrigin(req({ host: "localhost:3000" }))).toBe("http://localhost:3000")
  })
  it("PUBLIC_BASE_URL vince su tutto", () => {
    process.env.PUBLIC_BASE_URL = "https://fire-block.org/"
    expect(getPublicOrigin(req({ host: "x" }))).toBe("https://fire-block.org")
  })
})
