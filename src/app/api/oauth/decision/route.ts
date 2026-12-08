import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

// "Accedi con Magazzino": l'utente ha premuto Autorizza o Annulla.
// POST /api/oauth/decision  { authorization_id, decision: "approve" | "deny" }
// Risponde con { redirect_url }: la pagina porta l'utente lì (di nuovo nell'app che ha chiesto l'accesso).
export async function POST(request: Request) {
  let body: { authorization_id?: unknown; decision?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Richiesta non valida" }, { status: 400 })
  }

  const { authorization_id: authorizationId, decision } = body
  if (typeof authorizationId !== "string" || !authorizationId || (decision !== "approve" && decision !== "deny")) {
    return NextResponse.json({ error: "Richiesta non valida" }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 })
  }

  const { data, error } =
    decision === "approve"
      ? await supabase.auth.oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true })
      : await supabase.auth.oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true })

  if (error || !data?.redirect_url) {
    return NextResponse.json({ error: "Impossibile completare la richiesta, riprova" }, { status: 400 })
  }
  return NextResponse.json({ redirect_url: data.redirect_url })
}
