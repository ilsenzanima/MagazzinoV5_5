/** @jest-environment node */
import { NextRequest } from "next/server"
import { GET } from "../route"

// Il client Supabase del server e' simulato: qui si prova solo la regola di accesso
const mockGetUser = jest.fn()
jest.mock("@/lib/supabase/server", () => ({
    createClient: async () => ({ auth: { getUser: mockGetUser } }),
}))

const call = (address?: string) =>
    GET(new NextRequest(`http://localhost/api/weather${address === undefined ? "" : `?address=${encodeURIComponent(address)}`}`))

describe("GET /api/weather", () => {
    beforeEach(() => {
        global.fetch = jest.fn() as unknown as typeof fetch
        mockGetUser.mockReset()
    })

    it("401 senza login e non contatta servizi esterni", async () => {
        mockGetUser.mockResolvedValue({ data: { user: null } })
        const res = await call("Via Roma 1, 30100 Venezia")
        expect(res.status).toBe(401)
        expect(global.fetch).not.toHaveBeenCalled()
    })

    it("400 se manca l'indirizzo", async () => {
        mockGetUser.mockResolvedValue({ data: { user: { id: "u1" } } })
        expect((await call()).status).toBe(400)
    })

    it("400 se l'indirizzo e' troppo lungo", async () => {
        mockGetUser.mockResolvedValue({ data: { user: { id: "u1" } } })
        const res = await call("a".repeat(201))
        expect(res.status).toBe(400)
        expect(global.fetch).not.toHaveBeenCalled()
    })

    it("con login restituisce il meteo", async () => {
        mockGetUser.mockResolvedValue({ data: { user: { id: "u1" } } })
        ;(global.fetch as jest.Mock)
            .mockResolvedValueOnce({ json: async () => ({ results: [{ latitude: 45, longitude: 12 }] }) })
            .mockResolvedValueOnce({ ok: true, json: async () => ({ daily: { weather_code: [1] } }) })
        const res = await call("Via Roma 1, 30100 Venezia")
        expect(res.status).toBe(200)
        expect(await res.json()).toEqual({ weather_code: [1] })
    })
})
