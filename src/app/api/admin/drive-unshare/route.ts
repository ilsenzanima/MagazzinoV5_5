import { NextResponse } from "next/server"
import * as Sentry from "@sentry/nextjs"
import { requireAdmin } from "@/lib/supabase/require-staff"
import { unshareAppFiles } from "@/lib/google-drive"

// Manutenzione una tantum, solo admin.
// GET  = prova a vuoto: elenca i file di Drive ancora condivisi con "chiunque abbia il link", non cambia nulla.
// POST = toglie quella condivisione.
// Eseguire il POST solo dopo che il portale ospiti usa i link firmati (altrimenti i vecchi link pubblici si rompono).
export const maxDuration = 300

async function run(dryRun: boolean) {
    const auth = await requireAdmin()
    if (auth.error) return auth.error
    try {
        const result = await unshareAppFiles(dryRun)
        return NextResponse.json({
            ...result,
            // Elenco completo (id e nome): serve anche come copia di sicurezza per poter rimettere i link
            publicFiles: result.publicFiles,
            publicFilesCount: result.publicFiles.length,
        })
    } catch (err) {
        console.error("Errore drive-unshare:", err)
        Sentry.captureException(err, { tags: { area: "drive-unshare" } })
        return NextResponse.json({ error: err instanceof Error ? err.message : "Errore" }, { status: 500 })
    }
}

export async function GET() {
    return run(true)
}

export async function POST() {
    return run(false)
}
