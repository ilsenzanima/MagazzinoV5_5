"use client"

import { useRef, useState } from "react"
import dynamic from "next/dynamic"
import { Camera, ImagePlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { notify } from "@/lib/notify"
import { usePasteImage } from "@/hooks/usePasteImage"

const ImageCropper = dynamic(
  () => import("@/components/ui/image-cropper").then((m) => ({ default: m.ImageCropper })),
  { ssr: false, loading: () => null }
)

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  // Riceve la foto scelta (gia' ritagliata se "crop" e' attivo). La finestra si chiude da sola.
  onPicked: (file: File) => void
  title?: string
  description?: string
  // Ritaglio quadrato dopo la scelta (default si). Su "no" la foto passa com'e'.
  crop?: boolean
  // Controllo sul file scelto: ritorna il messaggio d'errore, oppure null se va bene
  validate?: (file: File) => string | null
  // Tipi accettati dal selettore file
  accept?: string
}

// Finestra unica per mettere una foto: si trascina un'immagine, si incolla (Ctrl+V) oppure si clicca per scegliere il file.
// Su telefono c'e' anche «Scatta foto». Usata per le foto articolo (scheda, tasto destro, creazione) e per la conta inventario.
export function PhotoPickerDialog({ open, onOpenChange, onPicked, title = "Foto articolo", description, crop = true, validate, accept = "image/*" }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const [src, setSrc] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  const closeAll = () => { setSrc(null); setDragging(false); onOpenChange(false) }

  const handle = (file: File | undefined | null) => {
    if (!file) return
    if (!file.type.startsWith("image/")) { notify.error("Serve un'immagine"); return }
    const problem = validate?.(file)
    if (problem) { notify.error(problem); return }
    if (!crop) { onPicked(file); closeAll(); return }
    const reader = new FileReader()
    reader.addEventListener("load", () => setSrc(reader.result?.toString() || ""))
    reader.readAsDataURL(file)
  }

  // Ctrl+V mentre la finestra e' aperta (e il ritaglio no)
  usePasteImage(handle, open && !src)

  return (
    <>
      <Dialog open={open && !src} onOpenChange={(o) => { if (!o) closeAll() }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description ?? "Trascina qui una foto, incollala con Ctrl+V oppure clicca per scegliere il file."}</DialogDescription>
          </DialogHeader>
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileRef.current?.click()}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileRef.current?.click() } }}
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); handle(e.dataTransfer.files?.[0]) }}
            className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-10 text-center transition-colors ${dragging ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30" : "border-slate-300 hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800/50"}`}
          >
            <ImagePlus className="h-8 w-8 text-slate-400" />
            <div className="text-sm font-medium">Trascina una foto qui</div>
            <div className="text-xs text-slate-500">oppure incollala (Ctrl+V) o clicca per scegliere il file</div>
          </div>
          <div className="flex justify-between gap-2">
            <Button type="button" variant="outline" size="sm" className="md:hidden" onClick={() => cameraRef.current?.click()}>
              <Camera className="mr-1.5 h-4 w-4" />Scatta foto
            </Button>
            <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={closeAll}>Annulla</Button>
          </div>
          <input ref={fileRef} type="file" accept={accept} className="hidden" onChange={(e) => { handle(e.target.files?.[0]); e.target.value = "" }} />
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { handle(e.target.files?.[0]); e.target.value = "" }} />
        </DialogContent>
      </Dialog>
      <ImageCropper
        open={!!src}
        onOpenChange={(o) => { if (!o) setSrc(null) }}
        imageSrc={src}
        onCropComplete={(f) => { onPicked(f); closeAll() }}
        title={title}
      />
    </>
  )
}
