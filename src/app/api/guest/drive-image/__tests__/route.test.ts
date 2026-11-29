/** @jest-environment node */
import { NextRequest } from "next/server"
import { GET } from "../route"
import { Readable } from "stream"
import { guestDriveLink } from "@/lib/guest-drive-link"

const file = (content: string, mimeType: string, name: string) =>
    ({ stream: Readable.from([Buffer.from(content)]), mimeType, name, size: content.length })

const mockDownload = jest.fn()
const mockCapture = jest.fn()
jest.mock("@sentry/nextjs", () => ({ captureException: (...a: unknown[]) => mockCapture(...a) }))
jest.mock("@/lib/google-drive", () => ({ streamFile: (...a: unknown[]) => mockDownload(...a) }))

const FILE = "1AbCdEfGhIjKlMnOpQrStUvWxYz012345"
const call = (path: string) => GET(new NextRequest(`https://esempio.test${path}`))

describe("GET /api/guest/drive-image", () => {
    beforeAll(() => { process.env.GUEST_LINK_SECRET = "segreto-di-prova" })
    beforeEach(() => { mockDownload.mockReset(); mockCapture.mockReset() })

    it("403 senza firma e non scarica nulla da Drive", async () => {
        const res = await call(`/api/guest/drive-image?fileId=${FILE}`)
        expect(res.status).toBe(403)
        expect(mockDownload).not.toHaveBeenCalled()
    })

    it("403 con link scaduto", async () => {
        const vecchio = guestDriveLink(FILE, Date.now() - 5 * 60 * 60 * 1000)
        const res = await call(vecchio)
        expect(res.status).toBe(403)
        expect(mockDownload).not.toHaveBeenCalled()
    })

    it("un PDF con link firmato si scarica (prima rispondeva 404)", async () => {
        mockDownload.mockResolvedValue(file("%PDF", "application/pdf", "Scheda tecnica è.pdf"))
        const res = await call(guestDriveLink(FILE))
        expect(res.status).toBe(200)
        expect(res.headers.get("content-type")).toBe("application/pdf")
        expect(res.headers.get("content-disposition")).toMatch(/^attachment;/)
        expect(res.headers.get("content-security-policy")).toContain("sandbox")
        expect(res.headers.get("content-length")).toBe("4")
        expect(await res.text()).toBe("%PDF") // il contenuto arriva intero, anche in streaming
    })

    it("una foto si apre nella pagina", async () => {
        mockDownload.mockResolvedValue(file("x", "image/jpeg", "foto.jpg"))
        const res = await call(guestDriveLink(FILE))
        expect(res.status).toBe(200)
        expect(res.headers.get("content-disposition")).toMatch(/^inline;/)
    })

    it("un SVG si scarica, non si apre (puo' contenere script)", async () => {
        mockDownload.mockResolvedValue(file("<svg/>", "image/svg+xml", "logo.svg"))
        const res = await call(guestDriveLink(FILE))
        expect(res.headers.get("content-disposition")).toMatch(/^attachment;/)
    })

    it("500 se Drive non risponde", async () => {
        mockDownload.mockRejectedValue(new Error("Drive giu'"))
        jest.spyOn(console, "error").mockImplementation(() => {})
        const res = await call(guestDriveLink(FILE))
        expect(res.status).toBe(500)
        expect(mockCapture).toHaveBeenCalledTimes(1) // l'errore arriva a Sentry
    })
})
