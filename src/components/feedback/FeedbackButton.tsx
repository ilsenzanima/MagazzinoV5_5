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
import { OPEN_FEEDBACK_EVENT, type OpenFeedbackDetail } from "@/components/context-menu/AppContextMenu"
import { describeElement, formatElementReport, type ElementInfo } from "@/lib/context-menu/targets"
import { CHANGELOG } from "@/lib/changelog"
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
  // Elemento scelto con il tasto destro: la segnalazione parla di lui e non solo della pagina
  const [picked, setPicked] = useState<{ el: Element; info: ElementInfo } | null>(null)

  const hidden = HIDDEN_ON.some(p => pathname === p || pathname.startsWith(p + "/"))

  // Su telefono «Segnala» sta dentro il pulsante Azioni della barra in basso (non più il pulsante fisso sulla pagina)
  useMobileActions(hidden ? [] : [{ label: "Segnala", icon: <MessageSquarePlus className="h-5 w-5" />, warn: true, onClick: () => { setPicked(null); setOpen(true) } }])

  // «Segnala» dal menu del tasto destro
  useEffect(() => {
    if (hidden) return
    const openFromMenu = (e: Event) => {
      const el = (e as CustomEvent<OpenFeedbackDetail>).detail?.element ?? null
      const info = describeElement(el)
      setPicked(el && info ? { el, info } : null)
      setOpen(true)
    }
    window.addEventListener(OPEN_FEEDBACK_EVENT, openFromMenu)
    return () => window.removeEventListener(OPEN_FEEDBACK_EVENT, openFromMenu)
  }, [hidden])

  // Mentre la finestra è aperta l'elemento segnalato resta evidenziato
  useEffect(() => {
    if (!open || !picked || !(picked.el instanceof HTMLElement)) return
    const el = picked.el
    const prev = { outline: el.style.outline, offset: el.style.outlineOffset }
    el.style.outline = "3px solid #f59e0b"
    el.style.outlineOffset = "2px"
    return () => { el.style.outline = prev.outline; el.style.outlineOffset = prev.offset }
  }, [open, picked])

  if (hidden) return null

  const send = async () => {
    if (!body.trim()) { notify.error("Scrivi cosa vuoi segnalare"); return }
    setSaving(true)
    try {
      const report = formatElementReport(picked?.info ?? null, {
        viewport: `${window.innerWidth}×${window.innerHeight}`,
        screen: `${window.screen.width}×${window.screen.height}`,
        pixelRatio: window.devicePixelRatio,
        touch: window.matchMedia("(pointer: coarse)").matches,
        userAgent: navigator.userAgent,
        version: CHANGELOG[0]?.version ?? "?",
      })
      const failed = await feedbackApi.create({ title, body: body.trim() + "\n" + report, sourcePath: pathname }, files)
      setOpen(false)
      setTitle("")
      setBody("")
      setFiles([])
      setPicked(null)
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
        onClick={() => { setPicked(null); setOpen(true) }}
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
            <DialogDescription>
              Pagina da cui scrivi: {pathname} (salvata in automatico)
              {picked && <span className="mt-1 block font-medium text-amber-700">Elemento segnalato: {picked.info.kind}{picked.info.label ? ` «${picked.info.label}»` : ""} (evidenziato nella pagina)</span>}
            </DialogDescription>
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
