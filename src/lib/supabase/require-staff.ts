import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

// Controllo di accesso per le API che modificano dati o file: serve un utente collegato
// con ruolo admin o operativo (come le regole del database per documenti e fatture).
// Chi ha ruolo "user" puo' solo consultare: 403.
// Uso: const auth = await requireStaff(); if (auth.error) return auth.error
export async function requireStaff() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
        return { error: NextResponse.json({ error: "Non autenticato" }, { status: 401 }) }
    }

    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    if (profile?.role !== "admin" && profile?.role !== "operativo") {
        return { error: NextResponse.json({ error: "Non hai i permessi per questa operazione" }, { status: 403 }) }
    }

    return { user, role: profile.role as "admin" | "operativo" }
}

// Come requireStaff, ma solo per gli amministratori (operazioni di manutenzione una tantum).
export async function requireAdmin() {
    const auth = await requireStaff()
    if (auth.error) return auth
    if (auth.role !== "admin") {
        return { error: NextResponse.json({ error: "Solo gli admin possono eseguire questa operazione" }, { status: 403 }) }
    }
    return auth
}
