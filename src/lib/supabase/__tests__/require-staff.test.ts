/** @jest-environment node */
import { requireStaff } from "../require-staff"

// Il client Supabase del server e' simulato: qui si prova solo la regola sui ruoli
const mockGetUser = jest.fn()
const mockMaybeSingle = jest.fn()
jest.mock("@/lib/supabase/server", () => ({
    createClient: async () => ({
        auth: { getUser: mockGetUser },
        from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mockMaybeSingle }) }) }),
    }),
}))

const asRole = (role: string | null) => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "u1" } } })
    mockMaybeSingle.mockResolvedValue({ data: role ? { role } : null })
}

describe("requireStaff", () => {
    it("401 se nessuno e' collegato", async () => {
        mockGetUser.mockResolvedValue({ data: { user: null } })
        const res = await requireStaff()
        expect(res.error?.status).toBe(401)
    })

    it.each(["user", null])("403 per il ruolo %s", async (role) => {
        asRole(role)
        const res = await requireStaff()
        expect(res.error?.status).toBe(403)
    })

    it.each(["admin", "operativo"])("lascia passare il ruolo %s", async (role) => {
        asRole(role)
        const res = await requireStaff()
        expect(res.error).toBeUndefined()
        expect(res.role).toBe(role)
    })
})
