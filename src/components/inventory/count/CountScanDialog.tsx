"use client"

import { useEffect, useRef } from "react"
import type { Html5Qrcode } from "html5-qrcode"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { notify } from "@/lib/notify"

const READER_ID = "count-reader"

// Fotocamera per leggere il QR o il codice a barre stampato sull'articolo (contiene il codice articolo)
export function CountScanDialog({ open, onClose, onResult }: { open: boolean; onClose: () => void; onResult: (text: string) => void }) {
  // Le funzioni passate possono cambiare a ogni aggiornamento dell'elenco: si tengono in un riferimento
  // cosi la fotocamera non si riavvia mentre si inquadra
  const cb = useRef({ onClose, onResult })
  useEffect(() => { cb.current = { onClose, onResult } })

  useEffect(() => {
    if (!open) return
    let closed = false
    let scanner: Html5Qrcode | null = null

    // stop() lancia se la fotocamera non e mai partita: l'await dentro try prende entrambi i casi
    const stop = async (target: Html5Qrcode) => {
      try { await target.stop(); target.clear() } catch (err) { console.warn("Scanner non fermato", err) }
    }

    // Piccolo ritardo: la finestra deve essere gia nella pagina
    const timer = setTimeout(async () => {
      try {
        if (!document.getElementById(READER_ID)) return
        const { Html5Qrcode } = await import("html5-qrcode")
        if (closed) return
        const qr = new Html5Qrcode(READER_ID)
        await qr.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 }, aspectRatio: 1.0 },
          text => { cb.current.onResult(text.trim()); cb.current.onClose() },
          () => { /* righe non leggibili: ignora */ }
        )
        if (closed) await stop(qr)
        else scanner = qr
      } catch (err) {
        console.error("Scanner setup error", err)
        if (!closed) notify.error("Impossibile avviare la fotocamera")
      }
    }, 200)

    return () => {
      closed = true
      clearTimeout(timer)
      if (scanner) stop(scanner)
    }
  }, [open])

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Scansiona l&apos;articolo</DialogTitle>
          <DialogDescription>Inquadra il QR o il codice a barre dell&apos;etichetta: si apre l&apos;articolo da contare.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-center rounded-lg bg-slate-50 p-4 dark:bg-slate-800">
          <div id={READER_ID} className="w-full" />
        </div>
      </DialogContent>
    </Dialog>
  )
}
