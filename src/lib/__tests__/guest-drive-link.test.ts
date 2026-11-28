/** @jest-environment node */
import { guestDriveLink, verifyGuestDriveLink, GUEST_LINK_TTL_SECONDS } from "../guest-drive-link"

const FILE = "1AbCdEfGhIjKlMnOpQrStUvWxYz012345"
const NOW = Date.UTC(2026, 10, 28, 12, 0, 0)

// Estrae exp e sig dal link generato, come farebbe il browser quando lo richiama
const parts = (link: string) => {
    const q = new URL(link, "https://esempio.test").searchParams
    return { exp: q.get("exp"), sig: q.get("sig") }
}

describe("link firmati portale ospiti", () => {
    beforeAll(() => { process.env.GUEST_LINK_SECRET = "segreto-di-prova" })
    afterAll(() => { delete process.env.GUEST_LINK_SECRET })

    it("un link appena creato e' valido", () => {
        const { exp, sig } = parts(guestDriveLink(FILE, NOW))
        expect(verifyGuestDriveLink(FILE, exp, sig, NOW + 1000)).toBe("ok")
    })

    it("senza firma non passa", () => {
        expect(verifyGuestDriveLink(FILE, null, null, NOW)).toBe("missing")
        const { exp } = parts(guestDriveLink(FILE, NOW))
        expect(verifyGuestDriveLink(FILE, exp, null, NOW)).toBe("missing")
    })

    it("la firma vale solo per quel file", () => {
        const { exp, sig } = parts(guestDriveLink(FILE, NOW))
        expect(verifyGuestDriveLink("1ZzZzZzZzZzZzZzZzZzZzZzZzZzZ99999", exp, sig, NOW)).toBe("invalid")
    })

    it("cambiare la scadenza invalida la firma", () => {
        const { exp, sig } = parts(guestDriveLink(FILE, NOW))
        expect(verifyGuestDriveLink(FILE, String(Number(exp) + 99999), sig, NOW)).toBe("invalid")
    })

    it("una firma inventata non passa", () => {
        const { exp } = parts(guestDriveLink(FILE, NOW))
        expect(verifyGuestDriveLink(FILE, exp, "abc", NOW)).toBe("invalid")
        expect(verifyGuestDriveLink(FILE, "non-un-numero", "abc", NOW)).toBe("invalid")
    })

    it("scade dopo la durata prevista", () => {
        const { exp, sig } = parts(guestDriveLink(FILE, NOW))
        const dopo = NOW + (GUEST_LINK_TTL_SECONDS + 5) * 1000
        expect(verifyGuestDriveLink(FILE, exp, sig, dopo)).toBe("expired")
    })

    it("con un altro segreto la firma non vale", () => {
        const { exp, sig } = parts(guestDriveLink(FILE, NOW))
        process.env.GUEST_LINK_SECRET = "altro-segreto"
        expect(verifyGuestDriveLink(FILE, exp, sig, NOW)).toBe("invalid")
        process.env.GUEST_LINK_SECRET = "segreto-di-prova"
    })
})
