/** @jest-environment node */
import { unsharePublicFiles } from "../drive-unshare"

// Drive finto: cartelle e file con i loro permessi
const FOLDER = "application/vnd.google-apps.folder"
const tree: Record<string, { id: string; name: string; mimeType: string }[]> = {
    root: [
        { id: "sub", name: "Sottocartella", mimeType: FOLDER },
        { id: "f1", name: "pubblico.pdf", mimeType: "application/pdf" },
        { id: "f2", name: "privato.pdf", mimeType: "application/pdf" },
    ],
    sub: [{ id: "f3", name: "annidato.pdf", mimeType: "application/pdf" }],
}
const perms: Record<string, { id: string; type: string }[]> = {
    f1: [{ id: "p1", type: "anyone" }, { id: "o1", type: "user" }],
    f2: [{ id: "o2", type: "user" }],
    f3: [{ id: "p3", type: "anyone" }],
}

const makeDrive = () => {
    const deleted: string[] = []
    const drive = {
        files: { list: jest.fn(async ({ q }: { q: string }) => ({ data: { files: tree[q.match(/'([^']+)' in parents/)![1]] ?? [] } })) },
        permissions: {
            list: jest.fn(async ({ fileId }: { fileId: string }) => ({ data: { permissions: perms[fileId] ?? [] } })),
            delete: jest.fn(async ({ fileId, permissionId }: { fileId: string; permissionId: string }) => { deleted.push(`${fileId}:${permissionId}`) }),
        },
    }
    return { drive: drive as never, deleted, raw: drive }
}

describe("unsharePublicFiles", () => {
    it("prova a vuoto: trova i file pubblici (anche nelle sottocartelle) e non cancella nulla", async () => {
        const { drive, deleted } = makeDrive()
        const r = await unsharePublicFiles(drive, "root", true)
        expect(r.publicFiles.map(f => f.id).sort()).toEqual(["f1", "f3"])
        expect(r.foldersScanned).toBe(2)
        expect(r.filesScanned).toBe(3)
        expect(deleted).toEqual([])
        expect(r.removedPermissions).toBe(0)
    })

    it("in esecuzione toglie solo i permessi 'anyone', non quelli degli utenti", async () => {
        const { drive, deleted } = makeDrive()
        const r = await unsharePublicFiles(drive, "root", false)
        expect(deleted.sort()).toEqual(["f1:p1", "f3:p3"])
        expect(r.removedPermissions).toBe(2)
    })

    it("si ferma se i file sono troppi", async () => {
        const { drive } = makeDrive()
        await expect(unsharePublicFiles(drive, "root", true, 1)).rejects.toThrow("Troppi file")
    })
})
