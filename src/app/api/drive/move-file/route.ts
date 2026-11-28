import { NextRequest, NextResponse } from "next/server"
import { requireStaff } from "@/lib/supabase/require-staff"
import { moveFile } from "@/lib/google-drive"

export async function POST(req: NextRequest) {
    const auth = await requireStaff()
    if (auth.error) return auth.error

    const { fileId, newParentId } = await req.json()
    if (!fileId || typeof fileId !== 'string') {
        return NextResponse.json({ error: 'fileId mancante' }, { status: 400 })
    }
    if (!newParentId || typeof newParentId !== 'string') {
        return NextResponse.json({ error: 'newParentId mancante' }, { status: 400 })
    }

    try {
        await moveFile(fileId, newParentId)
        return NextResponse.json({ ok: true })
    } catch (err: any) {
        return NextResponse.json({ error: err.message ?? 'Errore spostamento file su Google Drive' }, { status: 500 })
    }
}
