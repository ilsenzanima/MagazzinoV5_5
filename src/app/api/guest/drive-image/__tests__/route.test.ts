/** @jest-environment node */
import { NextRequest } from "next/server"
import { GET } from "../route"
import { guestDriveLink } from "@/lib/guest-drive-link"

const mockDownload = jest.fn()
const mockCapture = jest.fn()
jest.mock("@sentry/nextjs", () => ({ captureException: (...a: unknown[]) => mockCapture(...a) }))
jest.mock("@/lib/google-drive", () => ({ downloadFile: (...a: unknown[]) => mockDownload(...a) }))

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
        mockDownload.mockResolvedValue({ buffer: Buffer.from("%PDF"), mimeType: "application/pdf", name: "Scheda tecnica è.pdf" })
        const res = await call(guestDriveLink(FILE))
        expect(res.status).toBe(200)
        expect(res.headers.get("content-type")).toBe("application/pdf")
        expect(res.headers.get("content-disposition")).toMatch(/^attachment;/)
        expect(res.headers.get("content-security-policy")).toContain("sandbox")
    })

    it("una foto si apre nella pagina", async () => {
        mockDownload.mockResolvedValue({ buffer: Buffer.from("x"), mimeType: "image/jpeg", name: "foto.jpg" })
        const res = await call(guestDriveLink(FILE))
        expect(res.status).toBe(200)
        expect(res.headers.get("content-disposition")).toMatch(/^inline;/)
    })

    it("un SVG si scarica, non si apre (puo' contenere script)", async () => {
        mockDownload.mockResolvedValue({ buffer: Buffer.from("<svg/>"), mimeType: "image/svg+xml", name: "logo.svg" })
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
