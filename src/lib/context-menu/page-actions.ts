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
