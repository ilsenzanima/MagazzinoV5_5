"use client"

import { useEffect, useId, type ReactNode } from "react"

// Le azioni della pagina (quelle del pulsante «Azioni» in alto) si registrano qui, così il tasto destro
// può mostrarle con le stesse voci del pulsante, senza scriverle due volte.
export interface PageAction {
  label: string
  icon?: ReactNode
  onClick?: () => void
  href?: string
  disabled?: boolean
  danger?: boolean
  // Si apre in una nuova scheda (es. «Modifica» dall'elenco)
  newTab?: boolean
  // Solo nel tasto destro, non nel pulsante «Azioni» (es. «Modifica» sulla riga)
  contextOnly?: boolean
}

const registry = new Map<string, PageAction[]>()

// Voci registrate ora, nell'ordine di registrazione, senza doppioni di scritta
export function getPageActions(): PageAction[] {
  const seen = new Set<string>()
  const out: PageAction[] = []
  for (const list of registry.values()) {
    for (const a of list) {
      if (seen.has(a.label)) continue
      seen.add(a.label)
      out.push(a)
    }
  }
  return out
}

// Da chiamare nel componente che mostra il pulsante Azioni: tiene aggiornato l'elenco a ogni render
export function usePageActions(list: PageAction[]) {
  const id = useId()
  // Senza dipendenze: le funzioni delle voci cambiano a ogni render e devono restare quelle giuste
  useEffect(() => {
    registry.set(id, list)
  })
  useEffect(() => () => { registry.delete(id) }, [id])
}

// --- Azioni di una singola riga di elenco -------------------------------------
const rowRegistry = new Map<string, PageAction[]>()

export const ROW_ACTIONS_ATTR = "data-row-actions"

export function getRowActions(id: string | null): PageAction[] {
  return id ? rowRegistry.get(id) ?? [] : []
}

// Chi mostra il pulsante «Azioni» di una riga registra qui le sue voci (vedi RowActionsMenu)
export function useRowActions(list: PageAction[]): string {
  const id = useId()
  useEffect(() => {
    rowRegistry.set(id, list)
  })
  useEffect(() => () => { rowRegistry.delete(id) }, [id])
  return id
}

// Dalla zona cliccata risale alla riga (tr, scheda, riga con articolo) e cerca il suo pulsante Azioni
export function findRowActionsId(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null
  const row = target.closest("tr, [data-ctx-row], [data-ctx-item]")
  if (!row) return null
  const marker = row.querySelector(`[${ROW_ACTIONS_ATTR}]`)
  return marker?.getAttribute(ROW_ACTIONS_ATTR) ?? null
}
