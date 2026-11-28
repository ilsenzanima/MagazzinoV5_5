import { NextRequest, NextResponse } from "next/server"
import { requireStaff } from "@/lib/supabase/require-staff"
import { ensureFolderPath, createResumableUploadSession } from "@/lib/google-drive"

export async function POST(req: NextRequest) {
    const auth = await requireStaff()
    if (auth.error) return auth.error

    const { fileName, mimeType, folderPath, folderId: clientFolderId } = await req.json()
    
    if (!clientFolderId && (!Array.isArray(folderPath) || folderPath.some((s: any) => typeof s !== 'string'))) {
        return NextResponse.json({ error: 'folderPath o folderId mancante/non valido' }, { status: 400 })
    }

    try {
        const folderId = clientFolderId || (await ensureFolderPath(folderPath))
        
        // Se non viene specificato fileName, il client vuole solo pre-risolvere o creare la cartella
        if (!fileName) {
            return NextResponse.json({ folderId })
        }

        const uploadUrl = await createResumableUploadSession(
            folderId,
            fileName,
            typeof mimeType === 'string' && mimeType ? mimeType : 'application/octet-stream'
        )
        return NextResponse.json({ uploadUrl, folderId })
    } catch (err: any) {
        console.error('drive/upload-session error', err)
        return NextResponse.json({ error: err.message ?? "Errore nell'avvio dell'upload su Google Drive" }, { status: 500 })
    }
}
