"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { CheckCircle2, Eye, Inbox, Loader2, MessageSquareText, Pencil, RotateCcw, Trash2 } from "lucide-react"
import DashboardLayout from "@/components/layout/DashboardLayout"
import { NotchTabs, NotchActions, NotchHelp, NotchSearch } from "@/components/ui/notch-tabs"
import { FloatingAddButton } from "@/components/ui/floating-add-button"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/components/auth-provider"
import { confirmDialog } from "@/components/ui/confirm-host"
import { notify } from "@/lib/notify"
import { AttachmentPicker } from "@/components/feedback/AttachmentPicker"
import { FeedbackNote, FeedbackStatus, feedbackApi, statusInfo } from "@/lib/services/feedback-notes"

const headCls = "text-xs font-semibold uppercase tracking-wide text-slate-600"

// Pagina da cui nasce la nota: qui la scheda stessa (il pulsante «Segnala» su tutte le pagine arriva in una PR successiva)
const THIS_PAGE = "/notes"

const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString("it-IT", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })

function NotesContent() {
  const { userRole, user } = useAuth()
  const isAdmin = userRole === "admin"

  const [items, setItems] = useState<FeedbackNote[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<FeedbackStatus>("nuova")
  const [search, setSearch] = useState("")

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [files, setFiles] = useState<File[]>([])
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      setItems(await feedbackApi.getAll())
    } catch (e) {
      console.error(e)
      notify.error("Errore nel caricamento delle segnalazioni")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { if (user) load() }, [user, load])

  const count = (s: FeedbackStatus) => items.filter(i => i.status === s).length
  const q = search.trim().toLowerCase()

  const rows = useMemo(
    () => items.filter(i =>
      i.status === tab &&
      (!q || [i.title, i.body, i.authorName, i.sourcePath].some(v => (v ?? "").toLowerCase().includes(q)))
    ),
    [items, tab, q]
  )

  const openCreate = () => { setEditingId(null); setTitle(""); setBody(""); setFiles([]); setDialogOpen(true) }
  const openEdit = (i: FeedbackNote) => { setEditingId(i.id); setTitle(i.title ?? ""); setBody(i.body); setDialogOpen(true) }

  const save = async () => {
    if (!body.trim()) { notify.error("Scrivi cosa vuoi segnalare"); return }
    setSaving(true)
    try {
      let failed = 0
      if (editingId) await feedbackApi.update(editingId, { title, body })
      else failed = await feedbackApi.create({ title, body, sourcePath: THIS_PAGE }, files)
      setDialogOpen(false)
      if (!editingId) setTab("nuova")
      await load()
      if (!editingId) {
        if (failed > 0) notify.warning(`Segnalazione inviata, ma ${failed} foto non sono state caricate`)
        else notify.success("Segnalazione inviata, grazie!")
      }
    } catch (e) {
      console.error(e)
      notify.error("Salvataggio non riuscito")
    } finally {
      setSaving(false)
    }
  }

  const changeStatus = async (i: FeedbackNote, status: FeedbackStatus) => {
    try {
      await feedbackApi.setStatus(i.id, status)
      await load()
    } catch (e) {
      console.error(e)
      notify.error("Cambio di stato non riuscito")
    }
  }

  const remove = async (i: FeedbackNote) => {
    if (!await confirmDialog("Eliminare questa segnalazione?")) return
    try { await feedbackApi.remove(i.id); setItems(prev => prev.filter(x => x.id !== i.id)) } catch { notify.error("Eliminazione non riuscita") }
  }

  // Pulsanti della riga (uguali su tabella PC e schede telefono)
  const renderActions = (i: FeedbackNote) => {
    const canAuthorEdit = i.authorId === user?.id && i.status === "nuova"
    return (
      <div className="flex justify-end gap-1">
        {isAdmin && i.status === "nuova" && (
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => changeStatus(i, "letta")} title="Segna come letta"><Eye className="h-4 w-4" /></Button>
        )}
        {isAdmin && i.status !== "risolta" && (
          <Button variant="ghost" size="icon" className="h-8 w-8 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700" onClick={() => changeStatus(i, "risolta")} title="Segna come risolta"><CheckCircle2 className="h-4 w-4" /></Button>
        )}
        {isAdmin && i.status === "risolta" && (
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => changeStatus(i, "letta")} title="Riapri"><RotateCcw className="h-4 w-4" /></Button>
        )}
        {canAuthorEdit && (
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(i)} title="Modifica"><Pencil className="h-4 w-4" /></Button>
        )}
        {(isAdmin || canAuthorEdit) && (
          <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:bg-red-50 hover:text-red-700" onClick={() => remove(i)} title="Elimina"><Trash2 className="h-4 w-4" /></Button>
        )}
      </div>
    )
  }

  // Titolo, testo e foto (uguali su tabella PC e schede telefono)
  const renderBody = (i: FeedbackNote) => (
    <>
      {i.title && <div className="text-sm font-medium">{i.title}</div>}
      <div className="whitespace-pre-wrap break-words text-sm text-slate-700">{i.body}</div>
      {i.photos.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {i.photos.map(ph => ph.url && (
            <a key={ph.id} href={ph.url} target="_blank" rel="noopener noreferrer" className="block h-14 w-14 overflow-hidden rounded-md border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ph.url} alt="Foto allegata" className="h-full w-full object-cover" />
            </a>
          ))}
        </div>
      )}
    </>
  )

  if (!user) {
    return <div className="py-24 text-center text-slate-500"><MessageSquareText className="mx-auto mb-4 h-12 w-12 opacity-20" />Accedi per scrivere una segnalazione.</div>
  }

  return (
    <div className="space-y-4">
      <NotchTabs
        title="Segnalazioni"
        tabWidth={170}
        items={[
          { value: "nuova", label: count("nuova") > 0 ? `Nuove (${count("nuova")})` : "Nuove", icon: <Inbox />, dot: isAdmin && count("nuova") > 0 },
          { value: "letta", label: count("letta") > 0 ? `Lette (${count("letta")})` : "Lette", icon: <Eye /> },
          { value: "risolta", label: count("risolta") > 0 ? `Risolte (${count("risolta")})` : "Risolte", icon: <CheckCircle2 /> },
        ]}
        value={tab}
        onValueChange={v => setTab(v as FeedbackStatus)}
      >
        <NotchHelp wide title="Segnalazioni" lines={[isAdmin
          ? "Qui arrivano le segnalazioni di tutti: errori, consigli, proposte. Leggile, segnalale come lette e poi come risolte. Si scrivono da questa pagina oppure dal pulsante «Segnala» presente in ogni pagina del sito: in quel caso la nota ricorda da sola la pagina da cui è partita."
          : "Scrivi liberamente un errore che hai trovato, un consiglio o una proposta, anche con qualche foto. Puoi farlo da questa pagina oppure dal pulsante «Segnala» che trovi in ogni pagina del sito: in quel caso la segnalazione ricorda da sola la pagina da cui l'hai scritta. Qui vedi le tue segnalazioni e il loro stato: nuova, letta, risolta. Finché è «nuova» puoi correggerla o eliminarla."]} />
        <NotchActions>
          <NotchSearch value={search} onChange={setSearch} placeholder="Cerca nel testo..." />
        </NotchActions>
      </NotchTabs>

      <div className="hidden overflow-hidden rounded-xl border bg-card shadow-sm md:block">
        <Table className="table-fixed border-collapse [&_td]:px-2 [&_th]:px-2">
          <TableHeader>
            <TableRow className="bg-slate-100 hover:bg-slate-100 dark:bg-muted">
              <TableHead className={`w-44 ${headCls}`}>Quando</TableHead>
              <TableHead className={headCls}>Segnalazione</TableHead>
              <TableHead className={`hidden w-44 lg:table-cell ${headCls}`}>Pagina</TableHead>
              {isAdmin && <TableHead className={`hidden w-44 md:table-cell ${headCls}`}>Autore</TableHead>}
              <TableHead className={`w-28 ${headCls}`}>Stato</TableHead>
              <TableHead className="w-36" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={6} className="py-14 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-slate-400" /></TableCell></TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-14 text-center text-slate-400">
                  <MessageSquareText className="mx-auto mb-2 h-10 w-10 opacity-20" />
                  {tab === "nuova" ? "Nessuna segnalazione nuova: scrivine una con il pulsante in basso" : "Nessuna segnalazione in questa scheda"}
                </TableCell>
              </TableRow>
            ) : rows.map(i => {
              const info = statusInfo(i.status)
              return (
                <TableRow key={i.id}>
                  <TableCell className="py-2 align-top text-sm text-slate-600">{fmtDateTime(i.createdAt)}</TableCell>
                  <TableCell className="py-2 align-top">
                    {renderBody(i)}
                  </TableCell>
                  <TableCell className="hidden truncate py-2 align-top text-sm lg:table-cell">
                    {i.sourcePath && <Link href={i.sourcePath} className="text-blue-600 hover:underline">{i.sourcePath}</Link>}
                  </TableCell>
                  {isAdmin && <TableCell className="hidden truncate py-2 align-top text-sm text-slate-600 md:table-cell">{i.authorName ?? "—"}</TableCell>}
                  <TableCell className="py-2 align-top">
                    <span className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${info.badge}`}>{info.label}</span>
                  </TableCell>
                  <TableCell className="py-2 align-top">
                    {renderActions(i)}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      {/* Schede: telefono */}
      <div className="space-y-3 md:hidden">
        {loading ? (
          <div className="py-14 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-slate-400" /></div>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border bg-card py-14 text-center text-slate-400 shadow-sm">
            <MessageSquareText className="mx-auto mb-2 h-10 w-10 opacity-20" />
            {tab === "nuova" ? "Nessuna segnalazione nuova: scrivine una con il pulsante in basso" : "Nessuna segnalazione in questa scheda"}
          </div>
        ) : rows.map(i => {
          const info = statusInfo(i.status)
          return (
            <div key={i.id} className="space-y-2 rounded-xl border bg-card p-3 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs text-slate-500">{fmtDateTime(i.createdAt)}</span>
                <span className={`inline-flex shrink-0 rounded-md border px-2 py-0.5 text-xs font-medium ${info.badge}`}>{info.label}</span>
              </div>
              <div>{renderBody(i)}</div>
              {(i.sourcePath || (isAdmin && i.authorName)) && (
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                  {isAdmin && i.authorName && <span>Da: {i.authorName}</span>}
                  {i.sourcePath && <Link href={i.sourcePath} className="break-all text-blue-600 hover:underline">{i.sourcePath}</Link>}
                </div>
              )}
              <div className="border-t pt-1">{renderActions(i)}</div>
            </div>
          )
        })}
      </div>

      <FloatingAddButton actions={[{ label: "Nuova segnalazione", onClick: openCreate }]} />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>{editingId ? "Modifica segnalazione" : "Nuova segnalazione"}</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label>Titolo (facoltativo)</Label>
              <Input value={title} onChange={e => setTitle(e.target.value)} maxLength={200} />
            </div>
            <div className="grid gap-1.5">
              <Label>Cosa vuoi segnalare?</Label>
              <Textarea
                rows={6}
                value={body}
                maxLength={5000}
                autoFocus
                onChange={e => setBody(e.target.value)}
                placeholder="Hai trovato un errore, hai un consiglio o una proposta? Scrivi come vuoi: più dettagli dai (cosa stavi facendo, cosa è successo), meglio è."
              />
            </div>
            {!editingId && <AttachmentPicker files={files} onChange={setFiles} />}
            {!editingId && <p className="text-xs text-slate-500">La pagina da cui scrivi ({THIS_PAGE}) viene salvata in automatico.</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Annulla</Button>
            <Button onClick={save} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Salva"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function NotesPage() {
  return (
    <DashboardLayout>
      <NotesContent />
    </DashboardLayout>
  )
}
