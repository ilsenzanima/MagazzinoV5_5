"use client"

import { ctxItem } from "@/lib/context-menu/targets"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { AlertTriangle, CheckCircle2, FileDown, Loader2, RotateCcw, Trash2, Warehouse } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { confirmDialog } from "@/components/ui/confirm-host"
import { notify } from "@/lib/notify"
import {
  CountEntry, CountLine, CountMovements, CountTheory, InventoryCount, countErrorMessage, inventoryCountsApi, summarizeEntries,
} from "@/lib/services/inventory-counts"
import { generateInventoryCountPDF } from "@/lib/pdf/inventory-count-pdf"
import { ReviewKind, ReviewRow, buildReviewRows, discrepancyOf, reviewTotals } from "./review-utils"

const STEP = 60
const NO_CAT = "Senza categoria"
type Tab = "rivedere" | "non_contati" | "senza_diff" | "confermati" | "tutti"

const fmt = (n: number) => (Math.round(n * 1e5) / 1e5).toLocaleString("it-IT")
const eur = (n: number) => n.toLocaleString("it-IT", { style: "currency", currency: "EUR" })
const sign = (n: number) => (n > 0 ? "+" : "") + fmt(n)

const KIND_LABEL: Record<ReviewKind, { text: string; cls: string }> = {
  non_contato: { text: "Non contato", cls: "border-slate-200 bg-slate-50 text-slate-600" },
  discordante: { text: "Conte diverse", cls: "border-amber-200 bg-amber-50 text-amber-700" },
  riconteggio: { text: "Da riconteggiare", cls: "border-blue-200 bg-blue-50 text-blue-700" },
  differenza: { text: "Differenza", cls: "border-red-200 bg-red-50 text-red-700" },
  senza_differenza: { text: "Coincide", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  confermato: { text: "Confermato", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
}

interface Props {
  count: InventoryCount
  lines: CountLine[]
  entries: CountEntry[]
  readOnly: boolean            // inventario chiuso o annullato: solo consultazione
  onChanged: () => void        // ricarica conta, righe e conte
  onDeleted?: () => void       // dopo l'eliminazione dell'inventario
}

// Revisione dell'admin: giacenza del sistema contro quanto contato, decisioni riga per riga e chiusura
export function CountReview({ count, lines, entries, readOnly, onChanged, onDeleted }: Props) {
  const [theory, setTheory] = useState<CountTheory[]>([])
  const [movements, setMovements] = useState<CountMovements[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>("rivedere")
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("all")
  const [minPct, setMinPct] = useState("")
  const [visible, setVisible] = useState({ key: "", n: STEP })
  const [valueFor, setValueFor] = useState<ReviewRow | null>(null)
  const [valueText, setValueText] = useState("")
  const [working, setBusy] = useState(false)

  const [movementsFailed, setMovementsFailed] = useState(false)

  // I movimenti fanno parte del sistema atteso: si rileggono quando cambia il momento di conta di una riga
  // (nuovi inserimenti o valore scelto dall'admin). Se la lettura fallisce la revisione non si mostra (con "Riprova")
  const cutoffKey = useMemo(
    () => lines.map(l => `${l.id}:${l.finalPieces ?? ""}:${l.status}:${l.updatedAt ?? ""}`).join("|") + `#${entries.map(e => e.id).join(",")}`,
    [lines, entries],
  )
  const [loadedKey, setLoadedKey] = useState("")
  const reqRef = useRef(0) // solo l'ultima lettura puo scrivere i risultati
  const loadExtra = useCallback(async () => {
    const req = ++reqRef.current
    const key = cutoffKey
    try {
      const t = await inventoryCountsApi.getTheory(count.id)
      if (req === reqRef.current) setTheory(t)
    } catch (e) {
      console.error(e)
      if (req === reqRef.current) notify.error("Non riesco a leggere la giacenza salvata all'avvio")
    }
    try {
      const m = await inventoryCountsApi.getMovementsAfter(count.id)
      if (req !== reqRef.current) return
      setMovements(m); setMovementsFailed(false); setLoadedKey(key)
    } catch (e) {
      console.error(e)
      if (req === reqRef.current) setMovementsFailed(true)
    }
    if (req === reqRef.current) setLoading(false)
  }, [count.id, cutoffKey])
  useEffect(() => { loadExtra() }, [loadExtra])

  const stale = loadedKey !== cutoffKey
  const busy = working || stale // movimenti ancora di prima: azioni e PDF bloccati finche' non arrivano quelli nuovi
  const summaries = useMemo(() => summarizeEntries(entries), [entries])
  const rows = useMemo(() => buildReviewRows(lines, theory, summaries, movements), [lines, theory, summaries, movements])
  const totals = useMemo(() => reviewTotals(rows), [rows])
  const categories = useMemo(() => Array.from(new Set(lines.map(l => l.category || NO_CAT))).sort((a, b) => a.localeCompare(b, "it")), [lines])

  const filtered = useMemo(() => {
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const pct = parseFloat(minPct.replace(",", "."))
    return rows.filter(r => {
      if (tab === "rivedere" && !["differenza", "discordante", "riconteggio"].includes(r.kind)) return false
      if (tab === "non_contati" && r.kind !== "non_contato") return false
      if (tab === "senza_diff" && r.kind !== "senza_differenza") return false
      if (tab === "confermati" && r.kind !== "confermato") return false
      if (category !== "all" && (r.line.category || NO_CAT) !== category) return false
      if (Number.isFinite(pct) && pct > 0 && r.diff !== null && r.theory) {
        const base = Math.max(r.theory.systemPieces, 1)
        if ((Math.abs(r.diff) / base) * 100 < pct) return false
      }
      if (words.length === 0) return true
      const hay = `${r.line.code} ${r.line.name} ${r.line.model} ${r.line.brand}`.toLowerCase()
      return words.every(w => hay.includes(w))
    }).sort((a, b) => Math.abs(b.diffValue ?? 0) - Math.abs(a.diffValue ?? 0) || a.line.sortRank - b.line.sortRank)
  }, [rows, tab, search, category, minPct])

  const filterKey = `${tab}|${search}|${category}|${minPct}`
  const shown = visible.key === filterKey ? visible.n : STEP

  const run = async (fn: () => Promise<void>, okMsg?: string) => {
    setBusy(true)
    try { await fn(); if (okMsg) notify.success(okMsg); onChanged() }
    catch (e) { console.error(e); notify.error("Operazione non riuscita") }
    finally { setBusy(false) }
  }

  const confirmRow = (r: ReviewRow) => r.counted !== null &&
    run(() => inventoryCountsApi.updateLine(r.line.id, { status: "confermato", finalPieces: r.counted }))
  const recountRow = (r: ReviewRow) => run(() => inventoryCountsApi.updateLine(r.line.id, { status: "riconteggio" }))
  const reopenRow = (r: ReviewRow) => run(() => inventoryCountsApi.updateLine(r.line.id, { status: "contato", finalPieces: null }))
  const saveValue = async () => {
    const v = parseFloat(valueText.replace(",", "."))
    if (!valueFor || !Number.isFinite(v) || v < 0) { notify.error("Scrivi un numero di pezzi (anche 0)"); return }
    await run(() => inventoryCountsApi.updateLine(valueFor.line.id, { status: "confermato", finalPieces: v }))
    setValueFor(null)
  }

  const confirmAllDiffs = async () => {
    const todo = filtered.filter(r => r.kind === "differenza" && r.counted !== null)
    if (todo.length === 0) { notify.info("Nessuna differenza da confermare con questi filtri"); return }
    if (!await confirmDialog(`Confermare il valore contato per ${todo.length} articoli con differenza (quelli mostrati)?`)) return
    await run(async () => { for (const r of todo) await inventoryCountsApi.updateLine(r.line.id, { status: "confermato", finalPieces: r.counted }) }, "Differenze confermate")
  }

  const reopenCount = async () => {
    if (!await confirmDialog("Riaprire la conta? Gli utenti potranno inserire di nuovo le quantità, ad esempio per i riconteggi.")) return
    await run(() => inventoryCountsApi.setStatus(count.id, "in_corso"), "Conta riaperta")
  }
  const closeCount = async () => {
    const warn = [
      totals.notCounted > 0 ? `${totals.notCounted} articoli non contati` : "",
      totals.discordant > 0 ? `${totals.discordant} con conte diverse` : "",
      totals.recount > 0 ? `${totals.recount} da riconteggiare` : "",
    ].filter(Boolean)
    const msg = `Chiudere l'inventario? Dopo la chiusura non si può più modificare.${warn.length ? `\n\nAttenzione: ${warn.join(", ")}.` : ""}`
    if (!await confirmDialog(msg)) return
    await run(() => inventoryCountsApi.setStatus(count.id, "chiusa"), "Inventario chiuso")
  }

  const deleteCount = async () => {
    const closed = count.status === "chiusa"
    const msg = `Eliminare l'inventario «${count.name}»?\n\nVerranno cancellati per sempre${closed ? " anche i risultati dell'inventario chiuso:" : ":"} le quantità contate e le note della conta. Non si può tornare indietro.\n\nLe foto scattate restano sull'articolo. Le giacenze del magazzino non vengono toccate.`
    if (!await confirmDialog(msg)) return
    setBusy(true)
    try {
      await inventoryCountsApi.remove(count.id)
      notify.success("Inventario eliminato")
      if (onDeleted) onDeleted(); else onChanged()
    } catch (e) { console.error(e); notify.error(countErrorMessage(e, "Eliminazione non riuscita")) }
    finally { setBusy(false) }
  }

  if (loading) return <div className="flex justify-center py-14"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
  if (movementsFailed) return (
    <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <p>Non riesco a leggere i movimenti fatti dopo la data di riferimento: senza di loro le differenze sarebbero sbagliate, quindi la revisione resta chiusa.</p>
      <p className="text-xs">{"Se l'errore continua, controlla che il file SQL 20261231 sia stato eseguito."}</p>
      <Button size="sm" variant="outline" onClick={loadExtra}>Riprova</Button>
    </div>
  )

  const tabBtn = (v: Tab, label: string, n?: number) => (
    <Button key={v} size="sm" variant={tab === v ? "default" : "outline"} onClick={() => setTab(v)}>{label}{n !== undefined ? ` (${n})` : ""}</Button>
  )
  const refDate = new Date(count.referenceDate + "T00:00:00").toLocaleDateString("it-IT")

  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-card p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-semibold">{count.name} · {readOnly ? (count.status === "chiusa" ? "chiuso" : "annullato") : "in revisione"}</div>
            <div className="text-xs text-slate-500">Giacenza del sistema al {refDate}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" disabled={busy} onClick={async () => {
              try { await generateInventoryCountPDF(count, rows) } catch (e) { console.error(e); notify.error("Non riesco a creare il PDF") }
            }}><FileDown className="mr-1.5 h-4 w-4" />Scarica PDF</Button>
            <Button variant="outline" size="sm" disabled={busy} onClick={deleteCount} className="text-red-600 hover:text-red-700"><Trash2 className="mr-1.5 h-4 w-4" />Elimina inventario</Button>
            {!readOnly && (<>
              <Button variant="outline" size="sm" disabled={busy} onClick={reopenCount}><RotateCcw className="mr-1.5 h-4 w-4" />Riapri la conta</Button>
              <Button size="sm" disabled={busy} onClick={closeCount}>Chiudi inventario</Button>
            </>)}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          <Stat label="Contati" value={`${totals.counted} / ${totals.total}`} />
          <Stat label="Non contati" value={String(totals.notCounted)} warn={totals.notCounted > 0} />
          <Stat label="Con discrepanza" value={String(totals.withDiff)} warn={totals.withDiff > 0} />
          <Stat label="Conte diverse" value={String(totals.discordant)} warn={totals.discordant > 0} />
          <Stat label="Difetto a sistema" value={eur(totals.plusValue)} />
          <Stat label="Eccesso a sistema" value={eur(Math.abs(totals.minusValue))} />
          <Stat label="Netto" value={eur(totals.plusValue + totals.minusValue)} />
          <Stat label="Confermati" value={String(totals.confirmed)} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {tabBtn("rivedere", "Da rivedere", totals.toReview)}
        {tabBtn("non_contati", "Non contati", totals.notCounted)}
        {tabBtn("senza_diff", "Coincidono")}
        {tabBtn("confermati", "Confermati", totals.confirmed)}
        {tabBtn("tutti", "Tutti")}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input className="h-9 w-full sm:w-64" placeholder="Cerca codice o nome..." value={search} onChange={e => setSearch(e.target.value)} />
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="h-9 w-full sm:w-52"><SelectValue placeholder="Tipologia" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutte le tipologie</SelectItem>
            {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Input className="h-9 w-36" inputMode="decimal" placeholder="Differenza oltre %" value={minPct} onChange={e => setMinPct(e.target.value)} />
        {!readOnly && tab === "rivedere" && <Button size="sm" variant="outline" disabled={busy} onClick={confirmAllDiffs}>Conferma le differenze mostrate</Button>}
        <span className="text-xs text-slate-500">{filtered.length} articoli</span>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        {filtered.length === 0 ? (
          <div className="py-14 text-center text-slate-400"><CheckCircle2 className="mx-auto mb-2 h-10 w-10 opacity-20" />Nessun articolo con questi filtri</div>
        ) : (
          <ul className="divide-y">
            {filtered.slice(0, shown).map(r => (
              <ReviewItem key={r.line.id} r={r} readOnly={readOnly} busy={busy}
                onConfirm={() => confirmRow(r)} onRecount={() => recountRow(r)} onReopen={() => reopenRow(r)}
                onValue={() => { setValueFor(r); setValueText(r.counted !== null ? String(r.counted) : "") }} />
            ))}
          </ul>
        )}
      </div>
      {filtered.length > shown && (
        <div className="text-center"><Button variant="outline" onClick={() => setVisible({ key: filterKey, n: shown + STEP })}>Mostra altri ({filtered.length - shown})</Button></div>
      )}

      <Dialog open={!!valueFor} onOpenChange={o => { if (!o) setValueFor(null) }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle className="text-base">{valueFor?.line.code} {valueFor?.line.name}</DialogTitle></DialogHeader>
          {valueFor && (
            <div className="grid gap-3">
              {valueFor.summary && valueFor.summary.entries.length > 0 && (
                <ul className="space-y-0.5 text-sm">
                  {valueFor.summary.entries.map(e => (
                    <li key={e.id}><strong>{fmt(e.countedPieces)}</strong>{e.isEstimate ? " (stima)" : ""} <span className="text-xs text-slate-500">· {e.createdByName || "—"}</span></li>
                  ))}
                </ul>
              )}
              <div className="grid gap-1.5">
                <Label>Valore finale (pezzi)</Label>
                <Input inputMode="decimal" autoFocus value={valueText} onChange={e => setValueText(e.target.value)} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setValueFor(null)}>Annulla</Button>
            <Button onClick={saveValue} disabled={busy}>Conferma valore</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-lg border px-2.5 py-1.5">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`font-semibold ${warn ? "text-amber-700" : ""}`}>{value}</div>
    </div>
  )
}

function ReviewItem({ r, readOnly, busy, onConfirm, onRecount, onReopen, onValue }: {
  r: ReviewRow; readOnly: boolean; busy: boolean
  onConfirm: () => void; onRecount: () => void; onReopen: () => void; onValue: () => void
}) {
  const k = KIND_LABEL[r.kind]
  const sys = r.theory?.systemPieces
  return (
    <li className="px-3 py-2.5" {...ctxItem(r.line.itemId, r.line.name, r.line.code)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{r.line.name}{r.line.model ? ` (${r.line.model})` : ""}</div>
          <div className="truncate text-xs text-slate-500">{r.line.code}{r.line.category ? ` · ${r.line.category}` : ""}</div>
        </div>
        <span className={`inline-flex shrink-0 rounded-md border px-2 py-0.5 text-xs font-medium ${k.cls}`}>{k.text}</span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        <span>Sistema: <strong>{sys !== undefined ? fmt(sys) : "—"}</strong></span>
        <span>Contato: <strong>{r.counted !== null ? fmt(r.counted) : "—"}</strong>{r.summary?.last.isEstimate && r.line.finalPieces === null ? " ~" : ""}</span>
        {r.diff !== null && r.counted !== null && r.theory && (() => {
          const d = discrepancyOf(r.counted, r.theory.systemPieces)
          return <span className={d.kind === "eccesso" ? "text-red-700" : d.kind === "difetto" ? "text-emerald-700" : ""}><strong>{d.text}</strong>{r.diffValue !== null && d.kind !== "nessuna" ? ` (${eur(Math.abs(r.diffValue))})` : ""}</span>
        })()}
      </div>
      {(r.movedCounted !== 0 || r.movedNotCounted !== 0 || (r.theory && r.theory.otherWarehousesPieces > 0)) && (
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-amber-700">
          {r.movedCounted !== 0 && r.snapshotPieces !== null && <span className="flex items-center gap-1"><AlertTriangle className="h-3 w-3" />Alla data {fmt(r.snapshotPieces)}, movimenti dopo la data {sign(r.movedCounted)}: già considerati nel sistema</span>}
          {r.movedNotCounted !== 0 && <span className="flex items-center gap-1"><AlertTriangle className="h-3 w-3" />Registrati dopo la conta: {sign(r.movedNotCounted)} pezzi (non considerati)</span>}
          {r.theory && r.theory.otherWarehousesPieces > 0 && <span className="flex items-center gap-1"><Warehouse className="h-3 w-3" />{fmt(r.theory.otherWarehousesPieces)} pezzi in altre sedi (oggi)</span>}
        </div>
      )}
      {r.summary && r.summary.entries.length > 0 && (
        <div className="mt-1 text-xs text-slate-500">
          {r.summary.entries.slice(0, 3).map(e => `${fmt(e.countedPieces)}${e.isEstimate ? " (stima)" : ""} ${e.createdByName || ""}`.trim()).join(" · ")}
          {r.summary.entries.some(e => e.note) && ` — ${r.summary.entries.find(e => e.note)?.note}`}
        </div>
      )}
      {!readOnly && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {r.counted !== null && r.kind !== "confermato" && <Button size="sm" variant="outline" disabled={busy} onClick={onConfirm}>Conferma {fmt(r.counted)}</Button>}
          <Button size="sm" variant="outline" disabled={busy} onClick={onValue}>Imposta valore</Button>
          {r.kind !== "riconteggio" && r.kind !== "confermato" && <Button size="sm" variant="outline" disabled={busy} onClick={onRecount}>Riconteggio</Button>}
          {(r.kind === "confermato" || r.kind === "riconteggio") && <Button size="sm" variant="ghost" disabled={busy} onClick={onReopen}>Annulla decisione</Button>}
        </div>
      )}
    </li>
  )
}
