"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { AlertTriangle, Link2, Loader2, Pencil, Trash2 } from "lucide-react"
import { notify } from "@/lib/notify"
import { confirmDialog } from "@/components/ui/confirm-host"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/auth-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { FloatingAddButton } from "@/components/ui/floating-add-button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { RowActionsButton } from "@/components/ui/row-actions"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { REQUIRED_DAILY_HOURS } from "@/lib/services/attendance-check"
import { CreateUserDialog } from "@/components/admin/CreateUserDialog"

type Role = "admin" | "operativo" | "user"
interface Profile { id: string; email: string | null; full_name: string | null; role: Role; worker_id?: string | null }
interface Worker { id: string; first_name: string | null; last_name: string | null; attendance_check: boolean; is_active: boolean }
interface Row { key: string; profile?: Profile; worker?: Worker }

const workerName = (w: Worker) => `${w.last_name ?? ""} ${w.first_name ?? ""}`.trim()
const profileName = (p: Profile) => p.full_name?.trim() || p.email?.split("@")[0] || "Utente"
const NONE = "none"

// Utenti e operai in un'unica tabella: una riga per persona. Utente e operaio collegati stanno nella stessa riga.
export function UtentiOperai() {
  const { userRole } = useAuth()
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [workers, setWorkers] = useState<Worker[]>([])
  const [loading, setLoading] = useState(true)
  // false finche' sul database manca la colonna del collegamento (migrazione 20261088)
  const [linkAvailable, setLinkAvailable] = useState(true)

  const [editing, setEditing] = useState<Profile | null>(null)
  const [editName, setEditName] = useState("")
  const [editRole, setEditRole] = useState<Role>("user")
  const [editWorker, setEditWorker] = useState(NONE)
  const [saving, setSaving] = useState(false)

  const [linkingWorker, setLinkingWorker] = useState<Worker | null>(null)
  const [linkUser, setLinkUser] = useState("")
  const [createOpen, setCreateOpen] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const withLink = await supabase.from("profiles").select("id, email, full_name, role, worker_id").order("created_at", { ascending: false })
    let p: { data: unknown[] | null; error: unknown } = withLink
    if (withLink.error) {
      // Colonna worker_id non ancora creata sul database: l'elenco funziona, il collegamento no
      setLinkAvailable(false)
      p = await supabase.from("profiles").select("id, email, full_name, role").order("created_at", { ascending: false })
    } else {
      setLinkAvailable(true)
    }
    const w = await supabase.from("workers").select("id, first_name, last_name, attendance_check, is_active").is("deleted_at", null).order("last_name")
    if (p.error || w.error) notify.error("Errore nel caricamento di utenti e operai")
    setProfiles((p.data ?? []) as Profile[])
    setWorkers((w.data ?? []) as Worker[])
    setLoading(false)
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (userRole === "admin") load()
  }, [userRole, load])

  const rows = useMemo<Row[]>(() => {
    const byId = new Map(workers.map(w => [w.id, w]))
    const linkedIds = new Set<string>()
    const list: Row[] = profiles.map(p => {
      const worker = p.worker_id ? byId.get(p.worker_id) : undefined
      if (worker) linkedIds.add(worker.id)
      return { key: `u-${p.id}`, profile: p, worker }
    })
    for (const w of workers) if (w.is_active && !linkedIds.has(w.id)) list.push({ key: `w-${w.id}`, worker: w })
    return list.sort((a, b) => {
      const an = a.profile ? profileName(a.profile) : workerName(a.worker!)
      const bn = b.profile ? profileName(b.profile) : workerName(b.worker!)
      return an.localeCompare(bn, "it")
    })
  }, [profiles, workers])

  const linkedWorkerIds = useMemo(() => new Set(profiles.map(p => p.worker_id).filter(Boolean) as string[]), [profiles])

  const openEdit = (p: Profile) => {
    setEditing(p)
    setEditName(p.full_name ?? "")
    setEditRole(p.role)
    setEditWorker(p.worker_id ?? NONE)
  }

  const saveEdit = async () => {
    if (!editing) return
    const patch: Record<string, unknown> = { full_name: editName.trim() || null, role: editRole }
    if (linkAvailable) patch.worker_id = editWorker === NONE ? null : editWorker
    setSaving(true)
    const { error } = await supabase.from("profiles").update(patch).eq("id", editing.id)
    setSaving(false)
    if (error) {
      notify.error(error.code === "23505" ? "Questo operaio è già collegato a un altro utente." : "Salvataggio non riuscito: " + error.message)
      return
    }
    setEditing(null)
    load()
  }

  const saveLink = async () => {
    if (!linkingWorker || !linkUser) return
    setSaving(true)
    const { error } = await supabase.from("profiles").update({ worker_id: linkingWorker.id }).eq("id", linkUser)
    setSaving(false)
    if (error) {
      notify.error(error.code === "23505" ? "Questo operaio è già collegato a un altro utente." : "Collegamento non riuscito: " + error.message)
      return
    }
    setLinkingWorker(null)
    setLinkUser("")
    load()
  }

  const removeUser = async (p: Profile) => {
    if (!await confirmDialog(`Sei sicuro di voler eliminare l'utente ${profileName(p)}?`)) return
    const { error } = await supabase.from("profiles").delete().eq("id", p.id)
    if (error) return notify.error("Errore nell'eliminazione dell'utente: " + error.message)
    setProfiles(prev => prev.filter(x => x.id !== p.id))
  }

  const toggleCheck = async (w: Worker, value: boolean) => {
    setWorkers(prev => prev.map(x => (x.id === w.id ? { ...x, attendance_check: value } : x)))
    const { error } = await supabase.from("workers").update({ attendance_check: value }).eq("id", w.id)
    if (error) {
      notify.error("Salvataggio non riuscito")
      setWorkers(prev => prev.map(x => (x.id === w.id ? { ...x, attendance_check: !value } : x)))
    }
  }

  if (userRole !== "admin") {
    return <p className="text-sm text-muted-foreground">Non hai i permessi di amministratore per visualizzare questa sezione.</p>
  }

  const freeUsers = profiles.filter(p => !p.worker_id)
  const freeWorkers = workers.filter(w => w.is_active && (!linkedWorkerIds.has(w.id) || w.id === editing?.worker_id))

  return (
    <div className="space-y-3">
      {!linkAvailable && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Il collegamento tra utente e operaio non è ancora attivo sul database: serve l&apos;aggiornamento 20261088. Il resto della pagina funziona.</span>
        </div>
      )}

      {/* Schede: telefono */}
      <div className="space-y-3 md:hidden">
        {loading ? (
          <div className="py-10 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-slate-400" /></div>
        ) : rows.map(({ key, profile: p, worker: w }) => (
          <div key={key} className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <Avatar className="h-9 w-9 shrink-0"><AvatarFallback>{(p ? profileName(p) : workerName(w!)).charAt(0).toUpperCase()}</AvatarFallback></Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{p ? profileName(p) : <span className="capitalize">{workerName(w!)}</span>}</p>
                <p className="truncate text-xs text-muted-foreground">{p ? p.email : "Nessun utente collegato"}</p>
              </div>
              {p && <Badge variant={p.role === "admin" ? "default" : "secondary"} className="shrink-0">{p.role}</Badge>}
              {(p || (linkAvailable && freeUsers.length > 0)) && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><RowActionsButton /></DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52">
                    {p ? (
                      <>
                        <DropdownMenuItem onClick={() => openEdit(p)} className="gap-2"><Pencil className="h-4 w-4" />Modifica</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => removeUser(p)} disabled={p.role === "admin"} className="gap-2 text-red-600 focus:text-red-600"><Trash2 className="h-4 w-4" />Elimina utente</DropdownMenuItem>
                      </>
                    ) : (
                      <DropdownMenuItem onClick={() => { setLinkingWorker(w!); setLinkUser("") }} className="gap-2"><Link2 className="h-4 w-4" />Collega a un utente</DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
            {w && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t pt-3 text-sm">
                <span className="flex min-w-0 items-center gap-1.5 capitalize">
                  {p && <Link2 className="h-3.5 w-3.5 shrink-0 text-blue-600" aria-label="Collegato all'utente" />}
                  <span className="truncate">{workerName(w)}</span>
                </span>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  Conta presenze
                  <Switch checked={w.attendance_check} onCheckedChange={v => toggleCheck(w, v)} />
                </label>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="hidden overflow-hidden rounded-xl border bg-card shadow-sm md:block">
        <Table className="table-fixed border-collapse [&_td]:px-2 [&_th]:px-2">
          <TableHeader>
            <TableRow className="bg-slate-100 hover:bg-slate-100 dark:bg-muted">
              <TableHead className="text-xs font-semibold uppercase tracking-wide text-slate-600">Utente</TableHead>
              <TableHead className="w-28 text-xs font-semibold uppercase tracking-wide text-slate-600">Ruolo</TableHead>
              <TableHead className="hidden text-xs font-semibold uppercase tracking-wide text-slate-600 md:table-cell">Operaio</TableHead>
              <TableHead className="hidden w-32 text-xs font-semibold uppercase tracking-wide text-slate-600 lg:table-cell" title={`Un giorno risulta «da segnare» se uno degli operai conteggiati ha meno di ${REQUIRED_DAILY_HOURS} ore segnate`}>Conta presenze</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={5} className="py-10 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-slate-400" /></TableCell></TableRow>
            ) : rows.map(({ key, profile: p, worker: w }) => (
              <TableRow key={key}>
                <TableCell className="py-2">
                  {p ? (
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8"><AvatarFallback>{profileName(p).charAt(0).toUpperCase()}</AvatarFallback></Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{profileName(p)}</p>
                        <p className="truncate text-xs text-muted-foreground">{p.email}</p>
                      </div>
                    </div>
                  ) : (
                    <span className="text-sm italic text-muted-foreground">Nessun utente</span>
                  )}
                </TableCell>
                <TableCell className="py-2">{p && <Badge variant={p.role === "admin" ? "default" : "secondary"}>{p.role}</Badge>}</TableCell>
                <TableCell className="hidden py-2 md:table-cell">
                  {w ? <span className="flex items-center gap-1.5 truncate text-sm capitalize">{p && <Link2 className="h-3.5 w-3.5 shrink-0 text-blue-600" aria-label="Collegato all'utente" />}{workerName(w)}</span> : <span className="text-sm text-muted-foreground">—</span>}
                </TableCell>
                <TableCell className="hidden py-2 lg:table-cell">
                  {w && (
                    <label className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Switch checked={w.attendance_check} onCheckedChange={v => toggleCheck(w, v)} />
                      {w.attendance_check ? "Sì" : "No"}
                    </label>
                  )}
                </TableCell>
                <TableCell className="py-2">
                  <div className="flex items-center justify-end gap-1">
                    {p ? (
                      <>
                        <Button variant="ghost" size="sm" title="Modifica nome, ruolo e operaio" onClick={() => openEdit(p)}><Pencil className="h-4 w-4" /></Button>
                        <Button
                          variant="ghost" size="sm"
                          className="text-red-500 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                          onClick={() => removeUser(p)}
                          disabled={p.role === "admin"}
                          title={p.role === "admin" ? "Non puoi eliminare un admin. Cambia prima il ruolo." : "Elimina utente"}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    ) : (
                      linkAvailable && freeUsers.length > 0 && (
                        <Button variant="ghost" size="sm" title="Collega a un utente" onClick={() => { setLinkingWorker(w!); setLinkUser("") }}><Link2 className="h-4 w-4" /></Button>
                      )
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        Un giorno lavorativo risulta «da segnare» se almeno uno degli operai che contano ha meno di {REQUIRED_DAILY_HOURS} ore segnate (presenze, ferie, malattia e permessi contano tutti). Togli «Conta presenze» agli operai che non sono sempre in squadra.
      </p>

      <FloatingAddButton label="Nuovo utente" onClick={() => setCreateOpen(true)} />
      <CreateUserDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={email => { notify.success(`Utente ${email} creato`); load() }} />

      <Dialog open={!!editing} onOpenChange={v => !v && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifica utente</DialogTitle>
            <DialogDescription>{editing?.email}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label htmlFor="eu-name">Nome completo</Label>
              <Input id="eu-name" value={editName} onChange={e => setEditName(e.target.value)} placeholder="Nome e cognome" />
            </div>
            <div className="space-y-1">
              <Label>Ruolo</Label>
              <Select value={editRole} onValueChange={v => setEditRole(v as Role)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">User standard (sola lettura)</SelectItem>
                  <SelectItem value="operativo">Utente operativo (lettura/scrittura limitata)</SelectItem>
                  <SelectItem value="admin">Admin (controllo completo)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {linkAvailable && (
              <div className="space-y-1">
                <Label>Operaio collegato</Label>
                <Select value={editWorker} onValueChange={setEditWorker}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Nessuno (non è un operaio)</SelectItem>
                    {freeWorkers.map(w => <SelectItem key={w.id} value={w.id}>{workerName(w)}</SelectItem>)}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Si collega solo se la persona è anche un operaio. Un operaio per utente e un utente per operaio.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Annulla</Button>
            <Button onClick={saveEdit} disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Salva</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!linkingWorker} onOpenChange={v => !v && setLinkingWorker(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Collega a un utente</DialogTitle>
            <DialogDescription>{linkingWorker && workerName(linkingWorker)}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1 py-2">
            <Label>Utente</Label>
            <Select value={linkUser} onValueChange={setLinkUser}>
              <SelectTrigger><SelectValue placeholder="Scegli l'utente" /></SelectTrigger>
              <SelectContent>
                {freeUsers.map(u => <SelectItem key={u.id} value={u.id}>{profileName(u)}{u.email ? ` (${u.email})` : ""}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLinkingWorker(null)}>Annulla</Button>
            <Button onClick={saveLink} disabled={saving || !linkUser}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Collega</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
