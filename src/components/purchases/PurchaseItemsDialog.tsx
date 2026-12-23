"use client"

import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Loader2 } from "lucide-react"
import { purchasesApi } from "@/lib/api"
import { formatCurrency } from "@/lib/utils/format"

interface Line { id: string; itemName?: string; itemModel?: string; itemCode?: string; itemUnit?: string; quantity: number; price: number }

// Elenco dei materiali di una bolla (acquisto o ordine): serve per vederli tutti senza aprire la bolla
export function PurchaseItemsDialog({ purchaseId, title, showPrices, onClose }: { purchaseId: string | null; title?: string; showPrices: boolean; onClose: () => void }) {
  const [loaded, setLoaded] = useState<{ id: string; lines: Line[] | null } | null>(null)

  useEffect(() => {
    if (!purchaseId) return
    let alive = true
    purchasesApi.getItems(purchaseId)
      .then(items => { if (alive) setLoaded({ id: purchaseId, lines: items as Line[] }) })
      .catch(() => { if (alive) setLoaded({ id: purchaseId, lines: null }) })
    return () => { alive = false }
  }, [purchaseId])

  const loading = !!purchaseId && loaded?.id !== purchaseId
  const lines = loaded?.id === purchaseId ? loaded.lines : null

  return (
    <Dialog open={!!purchaseId} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Materiali in bolla</DialogTitle>
          {title && <DialogDescription>{title}</DialogDescription>}
        </DialogHeader>
        {loading ? (
          <div className="py-6 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-slate-400" /></div>
        ) : !lines ? (
          <p className="py-4 text-sm text-red-600">Non sono riuscito a caricare i materiali.</p>
        ) : lines.length === 0 ? (
          <p className="py-4 text-sm text-slate-500">Nessun materiale in questa bolla.</p>
        ) : (
          <ul className="divide-y text-sm">
            {lines.map(l => (
              <li key={l.id} className="flex items-start justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block font-medium">{l.itemName}{l.itemModel ? ` (${l.itemModel})` : ""}</span>
                  {l.itemCode && <span className="block font-mono text-xs text-slate-500">{l.itemCode}</span>}
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-semibold tabular-nums">{String(l.quantity).replace(".", ",")} {l.itemUnit ?? ""}</span>
                  {showPrices && l.price > 0 && <span className="block text-xs text-slate-500">{formatCurrency(l.price)}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
