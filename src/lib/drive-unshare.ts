import type { drive_v3 } from "googleapis"

// Strumento una tantum: toglie la condivisione "chiunque abbia il link" dai file dentro la cartella
// radice dell'app. Prima il portale ospiti rendeva pubblici i file su Drive; ora li serve il nostro
// proxy con link firmati, quindi quei permessi non servono piu'.
//
// Con dryRun=true non cambia nulla: elenca soltanto cosa verrebbe tolto.
// Viaggia solo dentro la cartella radice (sottocartelle comprese), mai su altri file dell'account.

export interface UnshareResult {
    foldersScanned: number
    filesScanned: number
    publicFiles: { id: string; name: string }[]
    removedPermissions: number
    dryRun: boolean
}

const FOLDER_MIME = "application/vnd.google-apps.folder"

export async function unsharePublicFiles(
    drive: Pick<drive_v3.Drive, "files" | "permissions">,
    rootFolderId: string,
    dryRun: boolean,
    maxFiles = 5000
): Promise<UnshareResult> {
    const result: UnshareResult = { foldersScanned: 0, filesScanned: 0, publicFiles: [], removedPermissions: 0, dryRun }
    const queue = [rootFolderId]

    while (queue.length > 0) {
        const folderId = queue.shift()!
        result.foldersScanned += 1
        let pageToken: string | undefined
        do {
            const res = await drive.files.list({
                q: `'${folderId}' in parents and trashed = false`,
                fields: "nextPageToken, files(id, name, mimeType)",
                pageSize: 200,
                pageToken,
            })
            for (const f of res.data.files ?? []) {
                if (!f.id) continue
                if (f.mimeType === FOLDER_MIME) {
                    queue.push(f.id)
                    continue
                }
                result.filesScanned += 1
                if (result.filesScanned > maxFiles) throw new Error(`Troppi file (oltre ${maxFiles}): interrotto`)
                const perms = await drive.permissions.list({ fileId: f.id, fields: "permissions(id, type)" })
                const anyone = (perms.data.permissions ?? []).filter(p => p.type === "anyone" && p.id)
                if (anyone.length === 0) continue
                result.publicFiles.push({ id: f.id, name: f.name ?? "" })
                if (!dryRun) {
                    for (const p of anyone) {
                        await drive.permissions.delete({ fileId: f.id, permissionId: p.id! })
                        result.removedPermissions += 1
                    }
                }
            }
            pageToken = res.data.nextPageToken ?? undefined
        } while (pageToken)
    }
    return result
}
