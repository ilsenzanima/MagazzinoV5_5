"use client"

import { ctxItem } from "@/lib/context-menu/targets"
import { useCallback, useEffect, useMemo, useState } from "react"
import { AlertTriangle, Camera, CheckCircle2, ClipboardCheck, ClipboardList, Loader2, ScanLine, Warehouse } from "lucide-react"
import { NotchTabs, NotchActions, NotchHelp, NotchSearch } from "@/components/ui/notch-tabs"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAuth } from "@/components/auth-provider"
import { confirmDialog } from "@/components/ui/confirm-host"
import { notify } from "@/lib/notify"
import {
  CountEntry, CountLine, InventoryCount, countErrorMessage, inventoryCountsApi, summarizeEntries,
} from "@/lib/services/inventory-counts"
import { CountEntryDialog } from "./CountEntryDialog"
import { CountScanDialog } from "./CountScanDialog"
import { StartCountCard } from "./StartCountCard"
import { CountReview } from "./CountReview"

const POLL_MS = 20000 // gli altri contano insieme a te: l'elenco si aggiorna da solo
const STEP = 60
const NO_CAT = "Senza categoria"
type Tab = "da_contare" | "da_contare_tutti" | "contati"

const fmt = (n: number) => (Math.round(n * 1e5) / 1e5).toLocaleString("it-IT")
const fmtDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("it-IT", { day: "2-digit", month: "long", year: "numeric" })

export function InventoryCountView() {
  const { user, userRole } = useAuth()
  const isAdmin = userRole === "admin"

  const [loading, setLoading] = useState(true)
  const [count, setCount] = useState<InventoryCount | null>(null)
  const [past, setPast] = useState<InventoryCount[]>([])
  const [pastId, setPastId] = useState<string | null>(null) // inventario chiuso aperto in sola lettura (admin)
  const [lines, setLines] = useState<CountLine[]>([])
  const [entries, setEntries] = useState<CountEntry[]>([])

  const [tab, setTab] = useState<Tab>("da_contare")
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("all")
  const [elsewhereOnly, setElsewhereOnly] = useState(false)
  // Quante righe mostrare: riparte da STEP a ogni cambio di filtro (la chiave dei filtri cambia)
  const [shown, setShown] = useState({ key: "", n: STEP })
  const [active, setActive] = useState<CountLine | null>(null)
  const [scanning, setScanning] = useState(false)

  // Carica la conta aperta; con `quiet` non mostra il giro di caricamento (aggiornamento automatico)
  const load = useCallback(async (quiet = false) => {
    try {
      const target = pastId ? await inventoryCountsApi.getById(pastId) : await inventoryCountsApi.getOpen()
      setCount(target)
      if (target) {
        const [l, e] = await Promise.all([inventoryCountsApi.getLines(target.id), inventoryCountsApi.getEntries(target.id)])
        setLines(l); setEntries(e)
      } else {
        setLines([]); setEntries([])
        setPast(await inventoryCountsApi.getPast())
      }
    } catch (err) {
      console.error(err)
      if (!quiet) notify.error("Errore nel caricamento dell'inventario")
    } finally {
      setLoading(false)
    }
  }, [pastId])

  useEffect(() => { if (user) load() }, [user, load])
  useEffect(() => {
    if (!count || pastId || count.status === "chiusa" || count.status === "annullata") return
    const t = setInterval(() => { if (!document.hidden) load(true) }, POLL_MS)
    return () => clearInterval(t)
  }, [count, pastId, load])

  const summaries = useMemo(() => summarizeEntries(entries), [entries])
  const isDone = useCallback((l: CountLine) => summaries.has(l.id) && l.status !== "riconteggio", [summaries])
  const countedCount = useMemo(() => lines.filter(isDone).length, [lines, isDone])
  // Articoli da contare per primi (giacenza o usati di recente) e quanti ne restano
  const priorityTotal = useMemo(() => lines.filter(l => l.isPriority).length, [lines])
  const priorityDone = useMemo(() => lines.filter(l => l.isPriority && isDone(l)).length, [lines, isDone])
  const categories = useMemo(
    () => Array.from(new Set(lines.map(l => l.category || NO_CAT))).sort((a, b) => a.localeCompare(b, "it")),
    [lines]
  )

  const rows = useMemo(() => {
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
    return lines.filter(l => {
      const done = isDone(l)
      if (tab === "da_contare" && (done || !l.isPriority)) return false
      if (tab === "da_contare_tutti" && done) return false
      if (tab === "contati" && !done) return false
      if (category !== "all" && (l.category || NO_CAT) !== category) return false
      if (elsewhereOnly && !l.hasStockElsewhere) return false
      if (words.length === 0) return true
      const hay = `${l.code} ${l.name} ${l.model} ${l.brand}`.toLowerCase()
      return words.every(w => hay.includes(w))
    })
  }, [lines, isDone, tab, search, category, elsewhereOnly])

  const filterKey = `${tab}|${search}|${category}|${elsewhereOnly}`
  const visible = shown.key === filterKey ? shown.n : STEP

  // Dopo la lettura del codice: se coincide con un articolo dell'elenco si apre subito, altrimenti si cerca il testo
  const onScanned = useCallback((text: string) => {
    const hit = lines.find(l => l.code.toLowerCase() === text.toLowerCase())
    if (hit) { setActive(hit); return }
    setTab("da_contare_tutti"); setSearch(text)
    notify.warning("Codice non trovato nell'elenco: ho cercato il testo letto")
  }, [lines])
  const closeScan = useCallback(() => setScanning(false), [])

  // "Salva e prossimo": il primo articolo ancora da contare dopo quello aperto, nell'ordine dell'elenco filtrato
  const openNext = () => {
    const idx = rows.findIndex(r => r.id === active?.id)
    const after = rows.slice(idx + 1).concat(rows.slice(0, Math.max(idx, 0)))
    const next = after.find(r => !summaries.has(r.id) && r.id !== active?.id)
    if (next) setActive(next)
    else { setActive(null); notify.success("Non ci sono altri articoli da contare con questi filtri") }
  }

  const cancel = async () => {
    if (!count) return
    if (!await confirmDialog("Annullare questo inventario? Verrà eliminato insieme a tutte le quantità inserite (le foto restano sull'articolo). Non si può tornare indietro.")) return
    try { await inventoryCountsApi.cancel(count.id); await load() } catch (e) { notify.error(countErrorMessage(e, "Annullamento non riuscito")) }
  }

  const toReview = async () => {
    if (!count) return
    if (!await confirmDialog(`Passare alla revisione? Nessuno potrà più inserire quantità (finché non riapri la conta). Contati ora: ${countedCount} su ${lines.length}.`)) return
    try { await inventoryCountsApi.setStatus(count.id, "in_revisione"); await load() } catch { notify.error("Passaggio alla revisione non riuscito") }
  }

  if (!user) return <div className="py-24 text-center text-slate-500">Accedi per partecipare all&apos;inventario.</div>
  if (loading) return <div className="flex justify-center py-24"><Loader2 className="h-7 w-7 animate-spin text-slate-400" /></div>

  if (!count) {
    return (
      <StartCountCard isAdmin={isAdmin} past={past} onStarted={() => load()} onChanged={() => load()} fmtDate={fmtDate}
        onOpenPast={isAdmin ? id => { setLoading(true); setPastId(id) } : undefined} />
    )
  }

  // Revisione (admin) o inventario chiuso aperto per consultarlo
  const finished = count.status === "chiusa" || count.status === "annullata"
  if (isAdmin && (count.status === "in_revisione" || finished)) {
    return (
      <div className="space-y-3">
        {pastId && <Button variant="outline" size="sm" onClick={() => { setLoading(true); setPastId(null) }}>← Torna all&apos;inventario</Button>}
        <CountReview count={count} lines={lines} entries={entries} readOnly={finished} onChanged={() => load(true)}
          onDeleted={() => { setLoading(true); setPastId(null); load() }} />
      </div>
    )
  }
  const inReview = count.status === "in_revisione"

  const elsewhereCount = lines.filter(l => l.hasStockElsewhere).length
  const pct = priorityTotal > 0 ? Math.round((priorityDone / priorityTotal) * 100) : (lines.length > 0 ? Math.round((countedCount / lines.length) * 100) : 0)

  return (
    <div className="space-y-4">
      <NotchTabs
        title="Conta inventario"
        tabWidth={210}
        items={[
          { value: "da_contare", label: `Da contare (più usati) (${priorityTotal - priorityDone})`, icon: <ClipboardList /> },
          { value: "da_contare_tutti", label: `Da contare (tutti) (${lines.length - countedCount})`, icon: <ClipboardCheck /> },
          { value: "contati", label: `Contati (${countedCount})`, icon: <CheckCircle2 /> },
        ]}
        value={tab}
        onValueChange={v => setTab(v as Tab)}
      >
        <NotchHelp wide title="Conta inventario" lines={[
          "Conta quello che trovi e scrivi la quantità: la giacenza del sistema non si vede, così la conta è indipendente. Tocca un articolo, inserisci i pezzi (oppure scatole per pezzi per scatola più sfusi) e salva. Se stai stimando, per esempio un pacco aperto, attiva «Stima». Puoi aggiungere una foto dell'articolo.",
          "«Da contare (più usati)» parte dagli articoli che escono più spesso o che hanno giacenza; «Da contare (tutti)» comprende anche quelli mai movimentati, utili se trovi materiale a scaffale o un numero che non torna. Più persone possono contare insieme, anche da telefono: l'elenco si aggiorna da solo. Se due persone danno numeri diversi, l'articolo viene segnalato per un controllo.",
        ]} />
        <NotchActions>
          <NotchSearch value={search} onChange={setSearch} placeholder="Cerca codice o nome..." />
        </NotchActions>
      </NotchTabs>

      <div className="rounded-xl border bg-card p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-semibold">{count.name}</div>
            <div className="text-xs text-slate-500">Giacenza al {fmtDate(count.referenceDate)}</div>
          </div>
          {isAdmin && (
            <div className="flex gap-2">
              <Button size="sm" onClick={toReview}>Passa alla revisione</Button>
              <Button variant="outline" size="sm" onClick={cancel}>Annulla inventario</Button>
            </div>
          )}
        </div>
        <div className="mt-2 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
          </div>
          <span className="shrink-0 text-xs text-slate-600">più usati {priorityDone} / {priorityTotal} ({pct}%) · totale contati {countedCount}</span>
        </div>
        {inReview && (
          <p className="mt-2 rounded-md border border-blue-200 bg-blue-50 px-2 py-1.5 text-xs text-blue-800">
            La conta è terminata ed è in revisione: non si possono più inserire quantità.
          </p>
        )}
        {elsewhereCount > 0 && (
          <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-700">
            <Warehouse className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {elsewhereCount} articoli risultano presenti anche in sedi diverse dal magazzino principale: se li trovi lì, scrivilo nella nota.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="h-9 w-full sm:w-56"><SelectValue placeholder="Tipologia" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutte le tipologie</SelectItem>
            {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button size="sm" onClick={() => setScanning(true)}><ScanLine className="mr-1.5 h-4 w-4" />Scansiona</Button>
        {elsewhereCount > 0 && (
          <Button variant={elsewhereOnly ? "default" : "outline"} size="sm" onClick={() => setElsewhereOnly(v => !v)}>
            <Warehouse className="mr-1.5 h-4 w-4" />Anche in altre sedi
          </Button>
        )}
        <span className="text-xs text-slate-500">{rows.length} articoli</span>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        {rows.length === 0 ? (
          <div className="py-14 text-center text-slate-400">
            <ClipboardList className="mx-auto mb-2 h-10 w-10 opacity-20" />
            {(tab === "da_contare" && priorityTotal === priorityDone) || (tab === "da_contare_tutti" && lines.length === countedCount) ? "Hai contato tutto!" : "Nessun articolo con questi filtri"}
          </div>
        ) : (
          <ul className="divide-y">
            {rows.slice(0, visible).map(l => {
              const s = summaries.get(l.id)
              return (
                <li key={l.id} {...ctxItem(l.itemId, l.name, l.code)}>
                  <button type="button" onClick={() => { if (!inReview) setActive(l) }}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-900">
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-md border bg-slate-50">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {l.imageUrl ? <img src={l.imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" /> : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{l.name}{l.model ? ` (${l.model})` : ""}</div>
                      <div className="truncate text-xs text-slate-500">
                        {l.code}{l.category ? ` · ${l.category}` : ""}{l.hasStockElsewhere ? " · anche in altre sedi" : ""}
                      </div>
                    </div>
                    {s ? (
                      <div className="shrink-0 text-right">
                        <div className="text-sm font-semibold">{fmt(s.last.countedPieces)}{s.last.isEstimate ? " ~" : ""}</div>
                        <div className="flex items-center justify-end gap-1 text-xs text-slate-500">
                          {s.last.photoPath && <Camera className="h-3 w-3" />}
                          {s.discordant && <AlertTriangle className="h-3 w-3 text-amber-600" />}
                          {s.last.createdByName || ""}
                        </div>
                      </div>
                    ) : (
                      <span className="shrink-0 rounded-md border px-2 py-0.5 text-xs text-slate-500">Da contare</span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      {rows.length > visible && (
        <div className="text-center"><Button variant="outline" onClick={() => setShown({ key: filterKey, n: visible + STEP })}>Mostra altri ({rows.length - visible})</Button></div>
      )}

      <CountEntryDialog
        key={active?.id ?? "none"}
        countId={count.id}
        line={active}
        summary={active ? summaries.get(active.id) : undefined}
        onClose={() => setActive(null)}
        onSaved={() => load(true)}
        onNext={openNext}
      />
      <CountScanDialog open={scanning} onClose={closeScan} onResult={onScanned} />
    </div>
  )
}
