"use client"

import { useState } from "react"
import { ClipboardCheck, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { notify } from "@/lib/notify"
import { confirmDialog } from "@/components/ui/confirm-host"
import { InventoryCount, countErrorMessage, inventoryCountsApi } from "@/lib/services/inventory-counts"

const STATUS_LABEL: Record<string, string> = { chiusa: "Chiuso", annullata: "Annullato", in_corso: "In corso", in_revisione: "In revisione" }
const todayIso = () => new Date().toISOString().slice(0, 10)

interface Props {
  isAdmin: boolean
  past: InventoryCount[]
  onStarted: () => void
  onChanged?: () => void // dopo l'eliminazione di una conta annullata
  fmtDate: (d: string) => string
  onOpenPast?: (id: string) => void // solo admin: rivede un inventario chiuso
}

// Quando non c'e una conta aperta: l'admin la avvia (nome + data della giacenza), gli altri trovano un avviso
export function StartCountCard({ isAdmin, past, onStarted, onChanged, fmtDate, onOpenPast }: Props) {
  const [name, setName] = useState("")
  const [date, setDate] = useState(todayIso())
  const [notes, setNotes] = useState("")
  const [saving, setSaving] = useState(false)

  const start = async () => {
    if (!name.trim()) { notify.error("Dai un nome all'inventario (es. Inventario 31/12/2026)"); return }
    if (!date) { notify.error("Scegli la data della giacenza"); return }
    setSaving(true)
    try {
      await inventoryCountsApi.start(name, date, notes)
      notify.success("Inventario avviato: ora tutti possono contare")
      onStarted()
    } catch (e) {
      console.error(e)
      notify.error((e as { message?: string })?.message?.includes("aperto") ? "C'è già un inventario aperto" : "Avvio non riuscito")
    } finally {
      setSaving(false)
    }
  }

  // Conte annullate rimaste da prima: si possono eliminare del tutto
  const removePast = async (p: InventoryCount) => {
    const closed = p.status === "chiusa"
    if (!await confirmDialog(`Eliminare «${p.name}»? Verrà cancellato del tutto, con le quantità inserite${closed ? " e i risultati dell'inventario chiuso" : ""} (le foto restano sull'articolo; le giacenze del magazzino non vengono toccate). Non si può tornare indietro.`)) return
    try { await inventoryCountsApi.remove(p.id); notify.success("Inventario eliminato"); onChanged?.() }
    catch (e) { console.error(e); notify.error(countErrorMessage(e, "Eliminazione non riuscita")) }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-4 md:grid-cols-2 md:items-start">
      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5 text-slate-500" />
          <h1 className="text-lg font-semibold">Conta inventario</h1>
        </div>
        {isAdmin ? (
          <div className="grid gap-4">
            <p className="text-sm text-slate-600">
              Avvia un nuovo inventario: il sito salva le giacenze alla data scelta (i movimenti successivi non le cambiano) e prepara l&apos;elenco
              degli articoli, dai più usati ai meno usati. Da quel momento tutti possono inserire le quantità contate, anche da telefono.
            </p>
            <div className="grid gap-1.5">
              <Label>Nome</Label>
              <Input value={name} onChange={e => setName(e.target.value)} maxLength={200} placeholder="Inventario 31/12/2026" />
            </div>
            <div className="grid gap-1.5">
              <Label>Data della giacenza</Label>
              <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
              <p className="text-xs text-slate-500">Le giacenze vengono ricostruite a questa data, escludendo i movimenti registrati dopo.</p>
            </div>
            <div className="grid gap-1.5">
              <Label>Note (facoltative)</Label>
              <Textarea rows={2} maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} />
            </div>
            <div className="flex justify-end">
              <Button onClick={start} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Avvia inventario"}</Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-600">Al momento non c&apos;è nessun inventario aperto. Quando l&apos;amministratore ne avvia uno, potrai contare da qui.</p>
        )}
      </div>

      <div className="rounded-xl border bg-card p-4 shadow-sm">
          <h2 className="mb-2 text-sm font-semibold">Inventari precedenti</h2>
          {past.length === 0 && <p className="text-sm text-slate-500">Nessun inventario eseguito finora. Quelli chiusi compariranno qui.</p>}
          <ul className="divide-y text-sm">
            {past.map(p => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-1.5">
                <span>{p.name} <span className="text-xs text-slate-500">· giacenza al {fmtDate(p.referenceDate)}</span></span>
                <span className="flex items-center gap-2 text-xs text-slate-500">
                  {STATUS_LABEL[p.status] ?? p.status}
                  {onOpenPast && p.status === "chiusa" && <Button size="sm" variant="outline" onClick={() => onOpenPast(p.id)}>Apri</Button>}
                  {isAdmin && <Button size="sm" variant="outline" onClick={() => removePast(p)}>Elimina</Button>}
                </span>
              </li>
            ))}
          </ul>
      </div>
    </div>
  )
}
