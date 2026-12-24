"use client"

import { RowActionsMenu } from "@/components/ui/row-actions"
import { openWorkerInfo } from "@/lib/context-menu/worker-info"

// Voci del tasto destro su un operaio (nessun pulsante). «Apri» e «Apri in nuova scheda» arrivano dal menu generale
// grazie all'indirizzo della riga (data-ctx-href).
export function WorkerRowActions({ workerId, name, isActive, onToggleActive }: {
  workerId: string
  name: string
  isActive?: boolean
  // Se c'è, compare «Segna come attivo / inattivo»
  onToggleActive?: (active: boolean) => void
}) {
  return (
    <RowActionsMenu items={[
      { label: isActive ? "Segna come inattivo" : "Segna come attivo", onClick: () => onToggleActive?.(!isActive), contextOnly: true, hidden: !onToggleActive },
      { label: "Corsi e visite mediche", onClick: () => openWorkerInfo({ kind: "courses", workerId, name }), contextOnly: true },
      { label: "Info annuali", onClick: () => openWorkerInfo({ kind: "stats", workerId, name }), contextOnly: true },
    ]} />
  )
}
