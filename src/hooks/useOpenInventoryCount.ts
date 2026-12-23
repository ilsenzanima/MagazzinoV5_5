"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { supabase } from "@/lib/supabase"

// true se c'e un inventario aperto (in corso o in revisione): serve al menu per mostrare «Conta inventario» a tutti.
// Si ricontrolla a ogni cambio pagina; costa una sola riga letta.
export function useOpenInventoryCount(): boolean {
  const { user } = useAuth()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!user) return
    let alive = true
    supabase.from("inventory_counts").select("id").in("status", ["in_corso", "in_revisione"]).limit(1)
      .then(({ data, error }) => { if (alive) setOpen(!error && !!data && data.length > 0) })
    return () => { alive = false }
  }, [user, pathname])
  return !!user && open
}
