"use client"

import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { notify } from "@/lib/notify"
import { inventoryApi } from "@/lib/api"
import { parseQuantityInput } from "@/lib/context-menu/targets"

export type QuickNumberField = "minStock" | "packQuantity"

const FIELDS: Record<QuickNumberField, { title: string; help: (name: string) => string; placeholder: string; allowEmpty: boolean }> = {
  minStock: {
    title: "Scorta minima",
    help: name => `Sotto questa quantità «${name}» risulta in scorta bassa.`,
    placeholder: "Es. 10",
    allowEmpty: false,
  },
  packQuantity: {
    title: "Pezzi per scatola",
    help: name => `Quanti pezzi di «${name}» ci sono di norma in una scatola. Lascia vuoto per toglierlo.`,
    placeholder: "Es. 100",
    allowEmpty: true,
  },
}

interface Props {
  // Articolo e campo da cambiare (null = finestra chiusa)
  target: { id: string; name: string; field: QuickNumberField } | null
  onClose: () => void
}

// Scorciatoia del tasto destro: cambia un solo numero dell'articolo senza aprire la sua scheda
export function QuickItemNumberDialog({ target, onClose }: Props) {
  // Il testo scritto vale solo per l'articolo e il campo con cui è stato caricato (chiave): cambiando articolo riparte da zero
  const [entry, setEntry] = useState<{ key: string; text: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const targetId = target?.id
  const field = target?.field
  const key = target ? `${target.id}:${target.field}` : ""
  const loading = !!target && entry?.key !== key
  const text = entry?.key === key ? entry.text : ""

  // Al momento dell'apertura si legge il valore attuale
  useEffect(() => {
    if (!targetId || !field) return
    let cancelled = false
    const k = `${targetId}:${field}`
    inventoryApi.getById(targetId)
      .then(item => {
        if (cancelled) return
        const v = item ? (field === "minStock" ? item.minStock : item.packQuantity) : null
        setEntry({ key: k, text: v === null || v === undefined ? "" : String(v) })
      })
      .catch(e => { console.error(e); if (!cancelled) setEntry({ key: k, text: "" }) })
    return () => { cancelled = true }
  }, [targetId, field])

  const cfg = field ? FIELDS[field] : null

  const save = async () => {
    if (!target || !cfg || saving || loading) return
    const value = parseQuantityInput(text)
    if (value === null && !cfg.allowEmpty) { notify.error("Scrivi un numero"); return }
    if (value !== null && value < 0) { notify.error("Il numero non può essere negativo"); return }
    setSaving(true)
    try {
      await inventoryApi.update(target.id, target.field === "minStock" ? { minStock: value ?? 0 } : { packQuantity: value })
      notify.success(`${cfg.title} aggiornata`)
      onClose()
    } catch (e) {
      console.error(e)
      notify.error("Non sono riuscito a salvare")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={!!target} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{cfg?.title}</DialogTitle>
          <DialogDescription>{cfg && target ? cfg.help(target.name) : ""}</DialogDescription>
        </DialogHeader>
        <Input
          autoFocus
          inputMode="decimal"
          value={text}
          disabled={loading}
          placeholder={cfg?.placeholder}
          onChange={e => setEntry({ key, text: e.target.value })}
          onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); void save() } }}
        />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Annulla</Button>
          <Button onClick={() => void save()} disabled={saving || loading}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Salva"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
