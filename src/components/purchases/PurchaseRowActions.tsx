"use client"

import { RowActionsMenu } from "@/components/ui/row-actions"
import { openStoredDocument } from "@/lib/open-stored-document"
import { purchasesApi } from "@/lib/api"
import { notify } from "@/lib/notify"

// Voci del tasto destro su una riga di acquisto o ordine (nessun pulsante: l'elenco resta com'è)
export function PurchaseRowActions({ id, isOrder, converted, documentUrls, canEdit, canConvert, onShowItems, onConvert }: {
  id: string
  isOrder: boolean
  converted?: boolean
  // Se non si conoscono (es. risultati della dashboard) si cercano al momento
  documentUrls?: string[]
  canEdit: boolean
  canConvert?: boolean
  onShowItems: (id: string) => void
  onConvert?: (id: string) => void
}) {
  const openDoc = async () => {
    try {
      const urls = documentUrls ?? (await purchasesApi.getById(id)).documentUrls ?? []
      if (urls.length === 0) { notify.info("Nessun documento caricato per questa bolla"); return }
      urls.forEach(u => { void openStoredDocument(u) })
    } catch {
      notify.error("Non sono riuscito ad aprire il documento")
    }
  }
  return (
    <RowActionsMenu items={[
      { label: "Apri documento caricato", onClick: openDoc, contextOnly: true, hidden: documentUrls !== undefined && documentUrls.length === 0 },
      { label: "Materiali in bolla", onClick: () => onShowItems(id), contextOnly: true },
      { label: "Converti in Acquisto", onClick: () => onConvert?.(id), contextOnly: true, hidden: !(isOrder && !converted && canConvert && onConvert) },
      { label: "Modifica", href: `/purchases/${id}?edit=1`, newTab: true, contextOnly: true, hidden: !canEdit },
    ]} />
  )
}
