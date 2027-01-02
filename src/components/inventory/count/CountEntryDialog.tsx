"use client"

import { PhotoPickerDialog } from "@/components/ui/photo-picker-dialog"
import { useEffect, useMemo, useRef, useState } from "react"
import { Camera, Loader2, Trash2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { notify } from "@/lib/notify"
import { useAuth } from "@/components/auth-provider"
import {
  COUNT_PHOTO_TYPES, CountEntry, CountLine, LineSummary, checkCountPhoto, inventoryCountsApi,
} from "@/lib/services/inventory-counts"
import { confirmDialog } from "@/components/ui/confirm-host"

const num = (v: string): number | null => {
  const n = parseFloat(v.replace(",", "."))
  return Number.isFinite(n) ? n : null
}
// Pezzi per scatola noti sull'articolo: la confezione e' salvata in unita' dell'articolo, quindi si divide per il coefficiente
const piecesPerPackOf = (l: CountLine | null): number | null =>
  l?.packQuantity && l.packQuantity > 0 ? Math.round((l.packQuantity / (l.coefficient || 1)) * 1e4) / 1e4 : null
const fmt = (n: number) => (Math.round(n * 1e5) / 1e5).toLocaleString("it-IT")
const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString("it-IT", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })

interface Props {
  countId: string
  line: CountLine | null
  summary?: LineSummary
  onClose: () => void
  onSaved: () => void
  // Dopo "Salva e prossimo": il genitore apre l'articolo successivo da contare
  onNext?: () => void
}

// Inserimento di una conta: pezzi totali, oppure pacchi x pezzi per pacco + sfusi. "Stima" per i pacchi aperti.
export function CountEntryDialog({ countId, line, summary, onClose, onSaved, onNext }: Props) {
  const { user, userRole } = useAuth()
  const isAdmin = userRole === "admin"
  const [packs, setPacks] = useState("")
  const savedPerPack = piecesPerPackOf(line)
  const [packSize, setPackSize] = useState(savedPerPack ? String(savedPerPack) : "")
  // Aggiorna anche l'articolo: acceso se l'articolo non ha ancora i pezzi per scatola, spento se si tratta di una correzione
  const [savePack, setSavePack] = useState(!savedPerPack)
  const [loose, setLoose] = useState("")
  const [total, setTotal] = useState("")
  const [estimate, setEstimate] = useState(false)
  const [note, setNote] = useState("")
  const [photo, setPhoto] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)

  // Il modulo riparte pulito a ogni articolo (il genitore cambia la `key`), con i pezzi per pacco gia noti

  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  if (!line) return null

  // Il totale si calcola da pacchi, pezzi per pacco e sfusi finche si usano quei campi
  // Con scatole ma senza pezzi per scatola non si calcola nulla (prima il totale andava a zero)
  const recompute = (p: string, s: string, l: string) => {
    const pn = num(p), sn = num(s), ln = num(l)
    if (pn === null && ln === null) return
    if (pn !== null && sn === null) return
    setTotal(String(Math.round(((pn ?? 0) * (sn ?? 0) + (ln ?? 0)) * 1e5) / 1e5))
  }

  const sizeNum = num(packSize)
  const staff = userRole === "admin" || userRole === "operativo"
  const packDiffers = sizeNum !== null && (savedPerPack === null || Math.abs(sizeNum - savedPerPack) > 0.0001)
  const canSavePack = staff && packDiffers
  const packsNum = num(packs), looseNum = num(loose)

  const save = async (andNext = false) => {
    const t = num(total)
    if (num(packs) !== null && num(packSize) === null) { notify.error("Scrivi quanti pezzi ci sono in una scatola"); return }
    if (t === null || t < 0) { notify.error("Scrivi quanti pezzi hai contato (anche 0)"); return }
    setSaving(true)
    try {
      const photoOk = await inventoryCountsApi.addEntry(countId, line.id, {
        countedPieces: t, packs: num(packs), packSize: num(packSize), loosePieces: num(loose),
        isEstimate: estimate, note, photo,
      })
      let packFailed = false
      if (canSavePack && savePack && sizeNum !== null) {
        try { await inventoryCountsApi.savePackSize(line.itemId, sizeNum, line.coefficient || 1) } catch { packFailed = true }
      }
      if (packFailed) notify.warning("Conta salvata, ma i pezzi per scatola non sono stati aggiornati sull'articolo")
      else if (!photoOk) notify.warning("Conta salvata, ma la foto non è stata caricata")
      else notify.success("Conta salvata")
      onSaved()
      if (andNext && onNext) onNext(); else onClose()
    } catch (e) {
      console.error(e)
      notify.error("Salvataggio non riuscito: la conta potrebbe essere stata chiusa")
    } finally {
      setSaving(false)
    }
  }

  const removeEntry = async (e: CountEntry) => {
    if (!await confirmDialog("Togliere questa conta?")) return
    try { await inventoryCountsApi.removeEntry(e); onSaved() } catch { notify.error("Non puoi togliere questa conta") }
  }

  return (
    <Dialog open={!!line} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base leading-tight">
            <span className="text-slate-500">{line.code}</span> {line.name}{line.model ? ` (${line.model})` : ""}
          </DialogTitle>
          <p className="text-xs text-slate-500">
            Unità: {line.unit || "pezzi"}{line.coefficient !== 1 ? ` · 1 pezzo = ${fmt(line.coefficient)} ${line.unit || ""}` : ""}
            {line.hasStockElsewhere ? " · merce presente anche in un'altra sede" : ""}
          </p>
        </DialogHeader>

        <div className="grid gap-3 py-1">
          <div className="grid gap-1.5">
            <Label>Pezzi contati (totale)</Label>
            <Input inputMode="decimal" className="h-12 text-lg" autoFocus value={total} onChange={e => setTotal(e.target.value)} placeholder="0" />
          </div>

          <div className="rounded-lg border bg-slate-50 p-2.5 dark:bg-slate-900">
            <p className="mb-2 text-xs font-medium text-slate-600 dark:text-slate-300">Oppure conta a scatole (il totale si calcola da solo)</p>
            <div className="grid grid-cols-3 gap-2">
              <div className="grid gap-1"><Label className="text-xs">Scatole</Label>
                <Input inputMode="decimal" value={packs} onChange={e => { setPacks(e.target.value); recompute(e.target.value, packSize, loose) }} /></div>
              <div className="grid gap-1"><Label className="text-xs">Pezzi per scatola</Label>
                <Input inputMode="decimal" value={packSize} onChange={e => { setPackSize(e.target.value); recompute(packs, e.target.value, loose) }}
                  className={packsNum !== null && sizeNum === null ? "border-amber-500" : ""} /></div>
              <div className="grid gap-1"><Label className="text-xs">Sfusi</Label>
                <Input inputMode="decimal" value={loose} onChange={e => { setLoose(e.target.value); recompute(packs, packSize, e.target.value) }} /></div>
            </div>
            {packsNum !== null && sizeNum === null && (
              <p className="mt-1.5 text-xs text-amber-700">Scrivi quanti pezzi ci sono in una scatola per calcolare il totale.</p>
            )}
            {packsNum !== null && sizeNum !== null && (
              <p className="mt-1.5 text-xs text-slate-600">{fmt(packsNum)} × {fmt(sizeNum)}{looseNum ? ` + ${fmt(looseNum)}` : ""} = <strong>{fmt(packsNum * sizeNum + (looseNum ?? 0))} pezzi</strong></p>
            )}
            {savedPerPack !== null && !packDiffers && (
              <p className="mt-1.5 text-xs text-slate-500">Sull&apos;articolo: {fmt(savedPerPack)} pezzi per scatola. Puoi cambiarlo se oggi è diverso.</p>
            )}
            {packDiffers && staff && (
              <label className="mt-1.5 flex items-start gap-2 text-xs text-slate-700">
                <input type="checkbox" className="mt-0.5" checked={savePack} onChange={e => setSavePack(e.target.checked)} />
                <span>
                  {savedPerPack === null
                    ? "Salva i pezzi per scatola anche sull'articolo (ora non sono indicati)"
                    : `Correggi anche sull'articolo (ora: ${fmt(savedPerPack)} pezzi per scatola)`}
                </span>
              </label>
            )}
            {packDiffers && !staff && (
              <p className="mt-1.5 text-xs text-slate-500">Il valore resta salvato con la conta: l&apos;admin potrà metterlo sull&apos;articolo.</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant={estimate ? "default" : "outline"} onClick={() => setEstimate(v => !v)}>
              Stima{estimate ? " ✓" : ""}
            </Button>
            <span className="text-xs text-slate-500">Attiva se hai stimato (es. pacco aperto): la conta viene segnata come stimata.</span>
          </div>

          <div className="grid gap-1.5">
            <Label>Nota (facoltativa)</Label>
            <Textarea rows={2} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} />
          </div>

          <div className="flex items-center gap-2">
            {preview ? (
              <div className="relative h-16 w-16 overflow-hidden rounded-md border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="Foto articolo" className="h-full w-full object-cover" />
                <button type="button" aria-label="Togli la foto" onClick={() => setPhoto(null)}
                  className="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-slate-900/70 text-white"><X className="h-3 w-3" /></button>
              </div>
            ) : (
              <Button type="button" variant="outline" size="sm" onClick={() => setPickerOpen(true)}>
                <Camera className="mr-1.5 h-4 w-4" />Foto dell&apos;articolo
              </Button>
            )}
            <PhotoPickerDialog open={pickerOpen} onOpenChange={setPickerOpen} onPicked={setPhoto} crop={false}
              validate={checkCountPhoto} accept={COUNT_PHOTO_TYPES.join(",")} title="Foto dell'articolo" />
            <span className="text-xs text-slate-500">Facoltativa: utile per l&apos;anagrafica.</span>
          </div>

          {summary && summary.entries.length > 0 && (
            <div className="rounded-lg border p-2.5">
              <p className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                Conte già inserite{summary.discordant ? " · attenzione: i valori non coincidono" : ""}
              </p>
              <ul className="space-y-1">
                {summary.entries.map(e => (
                  <li key={e.id} className="flex items-center justify-between gap-2 text-sm">
                    <span>
                      <strong>{fmt(e.countedPieces)}</strong>{e.isEstimate ? " (stima)" : ""}
                      <span className="text-xs text-slate-500"> · {e.createdByName || "—"} · {fmtTime(e.createdAt)}</span>
                      {e.note && <span className="block text-xs text-slate-500">{e.note}</span>}
                    </span>
                    {(isAdmin || e.createdBy === user?.id) && (
                      <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-red-500" title="Togli questa conta" onClick={() => removeEntry(e)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onClose}>Annulla</Button>
          {onNext && <Button variant="secondary" onClick={() => save(true)} disabled={saving}>Salva e prossimo</Button>}
          <Button onClick={() => save(false)} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Salva"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
