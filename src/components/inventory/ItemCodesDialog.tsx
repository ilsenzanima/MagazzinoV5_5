"use client"

import { useEffect, useState } from "react"
import { Check, Copy, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { notify } from "@/lib/notify"
import { inventoryApi, inventorySupplierCodesApi } from "@/lib/services/inventory"

interface Props {
  // Articolo di cui mostrare i codici (null = finestra chiusa)
  item: { id: string; name: string } | null
  onClose: () => void
}

interface CodeRow { key: string; label: string; code: string; note?: string }

// Riga con il codice e l'icona per copiarlo
function CodeLine({ row }: { row: CodeRow }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(row.code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      notify.error("Non sono riuscito a copiare")
    }
  }
  return (
    <div className="flex items-center gap-2 rounded-md border px-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="text-xs text-slate-500">{row.label}</div>
        <div className="break-all font-mono text-sm font-medium">{row.code}</div>
        {row.note && <div className="text-xs text-slate-400">{row.note}</div>}
      </div>
      <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={copy} aria-label={`Copia ${row.code}`} title="Copia">
        {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
      </Button>
    </div>
  )
}

// Finestra «Visualizza codici»: codice del nostro magazzino, codice produttore e altri codici, ognuno con l'icona per copiarlo
export function ItemCodesDialog({ item, onClose }: Props) {
  const [rows, setRows] = useState<CodeRow[] | null>(null)

  useEffect(() => {
    if (!item) return
    let cancelled = false
    ;(async () => {
      try {
        const [full, others] = await Promise.all([inventoryApi.getById(item.id), inventorySupplierCodesApi.getByItemId(item.id)])
        if (cancelled) return
        const list: CodeRow[] = [{ key: "own", label: "Codice articolo (nostro)", code: full.code }]
        if (full.supplierCode) list.push({ key: "maker", label: "Codice produttore", code: full.supplierCode })
        others.forEach(o => list.push({ key: o.id, label: o.supplierName ? `Altro codice · ${o.supplierName}` : "Altro codice", code: o.code, note: o.note || undefined }))
        setRows(list)
      } catch (e) {
        console.error(e)
        if (!cancelled) { notify.error("Non sono riuscito a leggere i codici"); onClose() }
      }
    })()
    return () => { cancelled = true; setRows(null) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id])

  return (
    <Dialog open={!!item} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Codici dell&apos;articolo</DialogTitle>
          <DialogDescription>{item?.name}</DialogDescription>
        </DialogHeader>
        {rows === null ? (
          <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-slate-400" /></div>
        ) : (
          <div className="space-y-2">{rows.map(r => <CodeLine key={r.key} row={r} />)}</div>
        )}
      </DialogContent>
    </Dialog>
  )
}
