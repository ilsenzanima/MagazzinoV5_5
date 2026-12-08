import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

// "Accedi con Magazzino": dice alla pagina di consenso chi sta chiedendo l'accesso.
// GET /api/oauth/authorization?authorization_id=...
// Serve un utente collegato (altrimenti 401: la pagina lo manda al login).
export async function GET(request: Request) {
  const authorizationId = new URL(request.url).searchParams.get("authorization_id")
  if (!authorizationId) {
    return NextResponse.json({ error: "Richiesta non valida: manca authorization_id" }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 })
  }

  const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(authorizationId)
  if (error || !data) {
    return NextResponse.json({ error: "Richiesta di accesso non valida o scaduta" }, { status: 400 })
  }

  // Ha già dato il consenso in passato: Supabase ci dà direttamente l'indirizzo di ritorno
  if (!("authorization_id" in data)) {
    return NextResponse.json({ redirect_url: (data as { redirect_url: string }).redirect_url })
  }

  return NextResponse.json({
    authorization_id: data.authorization_id,
    client_name: data.client.name,
    scopes: data.scope ? data.scope.split(" ") : [],
    user_email: data.user.email,
  })
}
