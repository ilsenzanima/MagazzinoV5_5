"use client"

import { useEffect, useMemo, useRef } from "react"
import { ImagePlus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { notify } from "@/lib/notify"
import { MAX_PHOTOS, PHOTO_TYPES, checkPhoto } from "@/lib/services/feedback-notes"

// Scelta delle foto da allegare a una segnalazione (fino a 3, solo immagini, 5 MB ciascuna)
export function AttachmentPicker({ files, onChange }: { files: File[]; onChange: (files: File[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const previews = useMemo(() => files.map(f => URL.createObjectURL(f)), [files])
  useEffect(() => () => previews.forEach(u => URL.revokeObjectURL(u)), [previews])

  const add = (list: FileList | null) => {
    if (!list) return
    const next = [...files]
    for (const f of Array.from(list)) {
      const problem = checkPhoto(f)
      if (problem) { notify.error(problem); continue }
      if (next.length >= MAX_PHOTOS) { notify.error(`Al massimo ${MAX_PHOTOS} foto`); break }
      next.push(f)
    }
    onChange(next)
    if (inputRef.current) inputRef.current.value = ""
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {previews.map((u, i) => (
          <div key={u} className="relative h-16 w-16 overflow-hidden rounded-md border bg-slate-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
            <button type="button" aria-label="Togli la foto" onClick={() => onChange(files.filter((_, j) => j !== i))}
              className="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-slate-900/70 text-white"><X className="h-3 w-3" /></button>
          </div>
        ))}
        {files.length < MAX_PHOTOS && (
          <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
            <ImagePlus className="mr-1.5 h-4 w-4" />Aggiungi foto
          </Button>
        )}
      </div>
      <input ref={inputRef} type="file" accept={PHOTO_TYPES.join(",")} multiple className="hidden" onChange={e => add(e.target.files)} />
      <p className="text-xs text-slate-500">Facoltative: fino a {MAX_PHOTOS} foto (PNG, JPG o WebP, 5 MB ciascuna). Si cancellano da sole 30 giorni dopo che la segnalazione è risolta.</p>
    </div>
  )
}
