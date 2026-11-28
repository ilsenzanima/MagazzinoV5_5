import { NextRequest, NextResponse } from "next/server"
import { requireStaff } from "@/lib/supabase/require-staff"
import { ensureFolderPath } from "@/lib/google-drive"

export async function POST(req: NextRequest) {
    const auth = await requireStaff()
    if (auth.error) return auth.error

    const { segments } = await req.json()
    if (!Array.isArray(segments) || segments.length === 0 || segments.some((s: any) => typeof s !== 'string')) {
        return NextResponse.json({ error: 'segments deve essere un array non vuoto di stringhe' }, { status: 400 })
    }

    try {
        const folderId = await ensureFolderPath(segments)
        return NextResponse.json({ folderId })
    } catch (err: any) {
        return NextResponse.json({ error: err.message ?? 'Errore creazione cartella su Google Drive' }, { status: 500 })
    }
}
