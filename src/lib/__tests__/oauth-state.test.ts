/** @jest-environment node */
import { createOAuthState, isValidOAuthState } from "../oauth-state"

describe("oauth-state", () => {
    it("crea codici lunghi e diversi ogni volta", () => {
        const a = createOAuthState()
        expect(a).toHaveLength(64)
        expect(createOAuthState()).not.toBe(a)
    })

    it("accetta solo un codice uguale a quello del cookie", () => {
        const s = createOAuthState()
        expect(isValidOAuthState(s, s)).toBe(true)
        expect(isValidOAuthState(s, createOAuthState())).toBe(false)
    })

    it.each([[undefined, "x"], ["x", undefined], [null, null], ["", ""], ["abc", "abcd"]])("rifiuta %s / %s", (c, q) => {
        expect(isValidOAuthState(c as string | undefined, q as string | undefined)).toBe(false)
    })
})
