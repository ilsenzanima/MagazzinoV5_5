"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { notify } from "@/lib/notify"
import { inventorySupplierCodesApi } from "@/lib/services/inventory"

interface Props {
  // Articolo a cui aggiungere il codice (null = finestra chiusa)
  item: { id: string; name: string } | null
  onClose: () => void
}

// Scorciatoia del tasto destro: aggiunge un altro codice (produttore o fornitore) senza aprire la scheda articolo
export function QuickSupplierCodeDialog({ item, onClose }: Props) {
  // Il testo vale solo per l'articolo con cui è stato scritto: cambiando articolo riparte vuoto
  const [draft, setDraft] = useState<{ id: string; code: string; who: string; note: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const cur = draft && item && draft.id === item.id ? draft : { id: item?.id ?? "", code: "", who: "", note: "" }
  const set = (patch: Partial<typeof cur>) => setDraft({ ...cur, ...patch })

  const close = () => { setDraft(null); onClose() }

  const save = async () => {
    if (!item || saving) return
    const code = cur.code.trim()
    if (!code) { notify.error("Scrivi il codice"); return }
    setSaving(true)
    try {
      await inventorySupplierCodesApi.create({
        inventoryId: item.id,
        code,
        supplierName: cur.who.trim() || undefined,
        note: cur.note.trim() || undefined,
      })
      notify.success("Codice aggiunto")
      close()
    } catch (e) {
      console.error(e)
      notify.error("Non sono riuscito a salvare il codice")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={!!item} onOpenChange={o => { if (!o) close() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Aggiungi codice produttore</DialogTitle>
          <DialogDescription>Un altro codice con cui è conosciuto «{item?.name}». Compare nella scheda articolo.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label>Codice</Label>
            <Input
              autoFocus
              value={cur.code}
              maxLength={100}
              onChange={e => set({ code: e.target.value })}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); void save() } }}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>Produttore o fornitore (facoltativo)</Label>
            <Input value={cur.who} maxLength={100} onChange={e => set({ who: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label>Nota (facoltativa)</Label>
            <Input value={cur.note} maxLength={200} onChange={e => set({ note: e.target.value })} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={close}>Annulla</Button>
          <Button onClick={() => void save()} disabled={saving || !cur.code.trim()}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Aggiungi"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
