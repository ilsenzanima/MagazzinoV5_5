import { NextRequest, NextResponse } from "next/server"
import { createClient as createAdmin } from "@supabase/supabase-js"
import { FEEDBACK_BUCKET } from "@/lib/services/feedback-notes"

// Quanti giorni dopo la risoluzione di una segnalazione si cancellano le sue foto
const KEEP_PHOTOS_DAYS = 30

// Pulizia notturna: toglie dall'archivio privato le foto delle segnalazioni risolte da piu' di 30 giorni.
// Il testo della segnalazione resta. Lo chiama Vercel Cron (vercel.json) con Authorization: Bearer CRON_SECRET.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret) return NextResponse.json({ error: "CRON_SECRET non configurata" }, { status: 500 })
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 })

  const admin = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
  const cutoff = new Date(Date.now() - KEEP_PHOTOS_DAYS * 86400000).toISOString()

  const { data: notes, error: notesError } = await admin.from("feedback_notes").select("id").eq("status", "risolta").lt("status_changed_at", cutoff).limit(500)
  if (notesError) return NextResponse.json({ error: notesError.message }, { status: 500 })
  const ids = (notes ?? []).map(n => n.id as string)
  if (ids.length === 0) return NextResponse.json({ deleted: 0 })

  const { data: atts, error: attsError } = await admin.from("feedback_note_attachments").select("id, path").in("note_id", ids)
  if (attsError) return NextResponse.json({ error: attsError.message }, { status: 500 })
  if (!atts || atts.length === 0) return NextResponse.json({ deleted: 0 })

  // Prima i file, poi le righe: se i file non si cancellano le righe restano e riproviamo domani
  const removed = await admin.storage.from(FEEDBACK_BUCKET).remove(atts.map(a => a.path as string))
  if (removed.error) return NextResponse.json({ error: removed.error.message }, { status: 500 })
  const { error: delError } = await admin.from("feedback_note_attachments").delete().in("id", atts.map(a => a.id as string))
  if (delError) return NextResponse.json({ error: delError.message }, { status: 500 })

  return NextResponse.json({ deleted: atts.length })
}
