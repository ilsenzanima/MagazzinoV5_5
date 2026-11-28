import { NextRequest, NextResponse } from "next/server";
import { downloadFile } from "@/lib/google-drive";
import { verifyGuestDriveLink } from "@/lib/guest-drive-link";

// Serve i byte di un'immagine Google Drive dal nostro dominio, così la CSP
// (img-src 'self') resta invariata e non serve esporre link diretti a Drive.
// Nessun login Supabase: l'ospite entra con il passcode, e solo allora il server gli consegna
// link firmati (exp + sig, vedi lib/guest-drive-link) validi per quel file e per un tempo limitato.
// Senza una firma valida il file non viene servito.
export async function GET(req: NextRequest) {
    const fileId = req.nextUrl.searchParams.get("fileId");
    // Gli id Drive sono alfanumerici (con - e _): niente altro deve arrivare alla chiamata verso Drive
    if (fileId && !/^[A-Za-z0-9_-]{10,100}$/.test(fileId)) {
        return NextResponse.json({ error: "fileId non valido" }, { status: 400 });
    }
    if (!fileId) return NextResponse.json({ error: "fileId mancante" }, { status: 400 });

    const check = verifyGuestDriveLink(fileId, req.nextUrl.searchParams.get("exp"), req.nextUrl.searchParams.get("sig"));
    if (check === "expired") return NextResponse.json({ error: "Link scaduto: riapri il portale" }, { status: 403 });
    if (check !== "ok") return NextResponse.json({ error: "Link non valido" }, { status: 403 });

    try {
        const { buffer, mimeType } = await downloadFile(fileId, { onlyMimePrefix: "image/" });
        return new NextResponse(new Uint8Array(buffer), {
            headers: {
                "Content-Type": mimeType,
                "Cache-Control": "private, max-age=3600",
            },
        });
    } catch (err: any) {
        if (err?.code === "NOT_AN_IMAGE") return NextResponse.json({ error: "File non disponibile" }, { status: 404 });
        console.error("Errore proxy immagine ospiti:", err);
        return NextResponse.json({ error: "Errore caricamento immagine" }, { status: 500 });
    }
}
