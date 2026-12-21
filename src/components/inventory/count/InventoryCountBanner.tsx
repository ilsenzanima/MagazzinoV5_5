"use client"

import Link from "next/link"
import { ClipboardCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useAuth } from "@/components/auth-provider"
import { useOpenInventoryCount } from "@/hooks/useOpenInventoryCount"

// Riquadro in cima al report Inventario: porta alla conta collaborativa (avvio per l'admin, conta per tutti)
export function InventoryCountBanner() {
  const { userRole } = useAuth()
  const open = useOpenInventoryCount()
  const isAdmin = userRole === "admin"
  if (!open && !isAdmin) return null
  return (
    <Card className="border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950">
      <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div className="flex items-start gap-2 text-sm text-emerald-900 dark:text-emerald-100">
          <ClipboardCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {open
              ? "C'è un inventario in corso: tutti possono inserire le quantità contate, anche da telefono."
              : "Inventario collaborativo: scegli la data della giacenza e fai contare tutti insieme, da PC e da telefono."}
          </span>
        </div>
        <Button asChild size="sm">
          <Link href="/inventory/conta">{open ? "Vai alla conta" : "Avvia inventario"}</Link>
        </Button>
      </CardContent>
    </Card>
  )
}
