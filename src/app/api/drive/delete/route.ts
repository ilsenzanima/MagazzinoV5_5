import { NextRequest, NextResponse } from "next/server"
import { requireStaff } from "@/lib/supabase/require-staff"
import { deleteFile } from "@/lib/google-drive"

export async function POST(req: NextRequest) {
    const auth = await requireStaff()
    if (auth.error) return auth.error

    const { fileId } = await req.json()
    if (!fileId || typeof fileId !== 'string') {
        return NextResponse.json({ error: 'fileId mancante' }, { status: 400 })
    }

    try {
        await deleteFile(fileId)
        return NextResponse.json({ ok: true })
    } catch (err: any) {
        console.error('drive/delete error', err)
        return NextResponse.json({ error: err.message ?? 'Errore eliminazione da Google Drive' }, { status: 500 })
    }
}
