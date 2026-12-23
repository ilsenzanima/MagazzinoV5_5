"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { Loader2, MessageSquarePlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AttachmentPicker } from "@/components/feedback/AttachmentPicker"
import { notify } from "@/lib/notify"
import { feedbackApi } from "@/lib/services/feedback-notes"
import { OPEN_FEEDBACK_EVENT } from "@/components/context-menu/AppContextMenu"
import { useMobileActions } from "@/components/layout/mobile-actions"

// Pagine dove il pulsante non serve: la scheda Segnalazioni ha già il suo «+» e le stampe devono restare pulite
const HIDDEN_ON = ["/notes", "/print"]

// Pulsante «Segnala» sempre visibile su tutte le pagine: apre la finestra di scrittura e salva da solo la pagina da cui parte
export function FeedbackButton() {
  const pathname = usePathname() ?? "/"
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [files, setFiles] = useState<File[]>([])
  const [saving, setSaving] = useState(false)

  const hidden = HIDDEN_ON.some(p => pathname === p || pathname.startsWith(p + "/"))

  // Su telefono «Segnala» sta dentro il pulsante Azioni della barra in basso (non più il pulsante fisso sulla pagina)
  useMobileActions(hidden ? [] : [{ label: "Segnala", icon: <MessageSquarePlus className="h-5 w-5" />, warn: true, onClick: () => setOpen(true) }])

  // «Segnala» dal menu del tasto destro
  useEffect(() => {
    if (hidden) return
    const openFromMenu = () => setOpen(true)
    window.addEventListener(OPEN_FEEDBACK_EVENT, openFromMenu)
    return () => window.removeEventListener(OPEN_FEEDBACK_EVENT, openFromMenu)
  }, [hidden])

  if (hidden) return null

  const send = async () => {
    if (!body.trim()) { notify.error("Scrivi cosa vuoi segnalare"); return }
    setSaving(true)
    try {
      const failed = await feedbackApi.create({ title, body, sourcePath: pathname }, files)
      setOpen(false)
      setTitle("")
      setBody("")
      setFiles([])
      if (failed > 0) notify.warning(`Segnalazione inviata, ma ${failed} foto non sono state caricate`)
      else notify.success("Segnalazione inviata, grazie!")
    } catch (e) {
      console.error(e)
      notify.error("Invio non riuscito")
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {/* Solo da computer (da lg in su), in basso a sinistra accanto al menu. Su telefono si apre dal menu Azioni */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Segnala un problema o un'idea"
        title="Segnala un problema o un'idea"
        className="fixed bottom-4 left-24 z-20 hidden h-9 items-center gap-1.5 rounded-full border border-slate-300 bg-white/90 px-3 text-xs font-medium text-slate-600 shadow-md backdrop-blur transition hover:bg-white hover:text-slate-900 active:scale-95 lg:flex print:hidden"
      >
        <MessageSquarePlus className="h-4 w-4 text-amber-500" />
        Segnala
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nuova segnalazione</DialogTitle>
            <DialogDescription>Pagina da cui scrivi: {pathname} (salvata in automatico)</DialogDescription>
          </DialogHeader>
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
            <AttachmentPicker files={files} onChange={setFiles} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Annulla</Button>
            <Button onClick={send} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Invia"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
