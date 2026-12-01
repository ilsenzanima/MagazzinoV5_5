"use client"

import { useEffect, useState } from "react"
import { Check, ChevronDown, Loader2, Shield, ShieldAlert, UserCog } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { createClient } from "@/lib/supabase/client"
import { useAuth } from "@/components/auth-provider"

const pill = "inline-flex h-8 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-medium normal-case tracking-normal text-white"

const ROLE_LABEL: Record<string, string> = { admin: "Admin", operativo: "Operativo", user: "User (sola lettura)" }

// Pillole per la fascia scura degli Strumenti admin: stato della connessione al database e simulatore di ruolo
export function AdminStatusPills() {
  const { user, userRole, realRole, setSimulatedRole } = useAuth()
  const [status, setStatus] = useState<"checking" | "ok" | "error">("checking")
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const check = async () => {
      try {
        const { error } = await createClient().from("inventory").select("id").limit(1)
        if (error) throw error
        if (!cancelled) setStatus("ok")
      } catch (err) {
        if (cancelled) return
        setStatus("error")
        setMessage(err instanceof Error ? err.message : "Impossibile connettersi a Supabase")
      }
    }
    check()
    return () => { cancelled = true }
  }, [user])

  const current = userRole ?? "admin"
  return (
    <>
      <span className={pill} title={status === "error" ? message ?? undefined : "Stato della connessione al database (Supabase)"}>
        {status === "checking" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        {status === "ok" && <Shield className="h-3.5 w-3.5 text-emerald-300" />}
        {status === "error" && <ShieldAlert className="h-3.5 w-3.5 text-red-300" />}
        {status === "checking" ? "Verifica database…" : status === "ok" ? "Database connesso" : "Database non raggiungibile"}
      </span>
      {realRole === "admin" && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={`${pill} outline-none transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-blue-400`} title="Vedi il sito come se avessi un altro ruolo">
              <UserCog className="h-3.5 w-3.5 text-amber-300" />
              Ruolo: {ROLE_LABEL[current] ?? current}
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {([["admin", "Admin (nessuna simulazione)"], ["operativo", "Simula Operativo"], ["user", "Simula User (sola lettura)"]] as const).map(([role, label]) => (
              <DropdownMenuItem key={role} onClick={() => setSimulatedRole(role === "admin" ? null : role)} className="gap-2">
                <span className="flex-1">{label}</span>
                {current === role && <Check className="h-4 w-4 text-blue-600" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  )
}
