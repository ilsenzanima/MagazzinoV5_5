"use client"

import { notify } from "@/lib/notify"
import { inventoryApi } from "@/lib/api"
import { PhotoPickerDialog } from "@/components/ui/photo-picker-dialog"

interface Props {
  // Articolo a cui mettere la foto (null = finestra chiusa)
  target: { id: string; name: string } | null
  onClose: () => void
}

// Scorciatoia del tasto destro (solo pagina Inventario): apre la finestra foto e salva la foto sull'articolo, senza aprire la scheda
export function QuickItemPhotoDialog({ target, onClose }: Props) {
  const onPicked = async (file: File) => {
    if (!target) return
    try {
      const url = await inventoryApi.uploadImage(file)
      await inventoryApi.update(target.id, { image: url })
      notify.success("Foto salvata")
    } catch (e) {
      console.error(e)
      notify.error("Non sono riuscito a salvare la foto")
    }
  }
  return (
    <PhotoPickerDialog
      open={!!target}
      onOpenChange={(o) => { if (!o) onClose() }}
      onPicked={onPicked}
      title={target ? `Foto: ${target.name}` : "Foto articolo"}
    />
  )
}
