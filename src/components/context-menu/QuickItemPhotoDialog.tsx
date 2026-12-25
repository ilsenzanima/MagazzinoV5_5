"use client"

import { useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { notify } from "@/lib/notify"
import { inventoryApi } from "@/lib/api"
import { usePasteImage } from "@/hooks/usePasteImage"

const ImageCropper = dynamic(
  () => import("@/components/ui/image-cropper").then((m) => ({ default: m.ImageCropper })),
  { ssr: false, loading: () => null }
)

interface Props {
  // Articolo a cui mettere la foto; "n" cambia a ogni scelta della voce, cosi' il selettore file si riapre sempre
  target: { id: string; name: string; n: number } | null
  onClose: () => void
}

// Scorciatoia del tasto destro (solo pagina Inventario): sceglie un file (o la fotocamera su telefono),
// lo ritaglia e lo salva come foto dell'articolo, senza aprire la scheda. Si puo' anche incollare con Ctrl+V.
export function QuickItemPhotoDialog({ target, onClose }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [src, setSrc] = useState<string | null>(null)
  const [cropOpen, setCropOpen] = useState(false)

  // Appena si sceglie la voce del menu si apre il selettore file
  useEffect(() => {
    if (target) inputRef.current?.click()
  }, [target])

  const openCropper = (file: File) => {
    const reader = new FileReader()
    reader.addEventListener("load", () => {
      setSrc(reader.result?.toString() || "")
      setCropOpen(true)
    })
    reader.readAsDataURL(file)
  }

  // Ctrl+V finche' la voce e' stata scelta e il ritaglio non e' ancora aperto
  usePasteImage(openCropper, !!target && !cropOpen)

  const finish = () => { setCropOpen(false); setSrc(null); onClose() }

  const onCropped = async (file: File) => {
    if (!target) return
    try {
      const url = await inventoryApi.uploadImage(file)
      await inventoryApi.update(target.id, { image: url })
      notify.success("Foto salvata")
    } catch (e) {
      console.error(e)
      notify.error("Non sono riuscito a salvare la foto")
    } finally {
      finish()
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) openCropper(f)
          e.target.value = ""
        }}
      />
      <ImageCropper
        open={cropOpen}
        onOpenChange={(o) => { if (!o) finish() }}
        imageSrc={src}
        onCropComplete={onCropped}
        title={target ? `Foto: ${target.name}` : "Ritaglia foto articolo"}
      />
    </>
  )
}
