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
  // Solo su PC (es. «Apri in nuova scheda»: su telefono e con il sito installato come app darebbe problemi)
  desktopOnly?: boolean
  // Voci con la stessa scritta qui finiscono in un sottomenu tutto loro (es. «Stato commessa»), non in «Azioni della pagina»
  submenu?: string
  // Voce messa direttamente nel menu (es. «Nuova cartella»), non dentro «Azioni della pagina»
  topLevel?: boolean
  // Voce già attiva (nei sottomenu serve a mostrare quale è quella scelta)
  current?: boolean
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

// Per griglie con tantissime celle (es. Presenze): una sola registrazione che calcola le voci dall'elemento cliccato
const rowProviders = new Map<string, (el: Element) => PageAction[]>()

export function getRowActions(id: string | null, el?: Element | null): PageAction[] {
  if (!id) return []
  const provider = rowProviders.get(id)
  if (provider) return el ? provider(el) : []
  return rowRegistry.get(id) ?? []
}

// Registra un «fornitore di voci» con un nome fisso (lo stesso scritto in data-row-actions sulle celle)
export function useRowActionsProvider(id: string, provider: (el: Element) => PageAction[]) {
  useEffect(() => {
    rowProviders.set(id, provider)
  })
  useEffect(() => () => { rowProviders.delete(id) }, [id])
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
  // Il segno può stare sulla riga stessa (celle di una griglia) o in un elemento dentro
  const own = row.getAttribute(ROW_ACTIONS_ATTR)
  if (own) return own
  const marker = row.querySelector(`[${ROW_ACTIONS_ATTR}]`)
  return marker?.getAttribute(ROW_ACTIONS_ATTR) ?? null
}
