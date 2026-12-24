"use client"

import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Loader2 } from "lucide-react"
import { deliveryNotesApi, type DeliveryNoteItem } from "@/lib/api"

// Elenco dei materiali di una bolla di movimentazione (tasto destro sulla riga dell'elenco)
export function MovementItemsDialog({ noteId, title, onClose }: { noteId: string | null; title?: string; onClose: () => void }) {
  const [loaded, setLoaded] = useState<{ id: string; lines: DeliveryNoteItem[] | null } | null>(null)

  useEffect(() => {
    if (!noteId) return
    let alive = true
    deliveryNotesApi.getById(noteId)
      .then(n => { if (alive) setLoaded({ id: noteId, lines: n?.items ?? [] }) })
      .catch(() => { if (alive) setLoaded({ id: noteId, lines: null }) })
    return () => { alive = false }
  }, [noteId])

  const loading = !!noteId && loaded?.id !== noteId
  const lines = loaded?.id === noteId ? loaded.lines : null

  return (
    <Dialog open={!!noteId} onOpenChange={o => { if (!o) onClose() }}>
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
                  <span className="block font-medium">{l.inventoryName}{l.inventoryModel ? ` (${l.inventoryModel})` : ""}</span>
                  {l.inventoryCode && <span className="block font-mono text-xs text-slate-500">{l.inventoryCode}</span>}
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-semibold tabular-nums">{String(l.quantity).replace(".", ",")} {l.inventoryUnit ?? ""}</span>
                  {l.pieces ? <span className="block text-xs text-slate-500">{String(l.pieces).replace(".", ",")} pz</span> : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
