"use client"

import * as React from "react"
import { ChevronDown, Loader2, Settings, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { ROW_ACTIONS_ATTR, useRowActions } from "@/lib/context-menu/page-actions"
import { cn } from "@/lib/utils"

// Pulsante standard «Azioni» di fine riga: icona con freccetta verso il basso, così si capisce che apre un menu.
// Si usa come trigger di un DropdownMenu (asChild) in tutte le tabelle con azioni per singola riga.
export const RowActionsButton = React.forwardRef<HTMLButtonElement, React.ComponentProps<typeof Button>>(
  function RowActionsButton({ className, onClick, ...props }, ref) {
    return (
      <Button
        ref={ref}
        type="button"
        variant="outline"
        title="Azioni"
        aria-label="Azioni"
        {...props}
        onClick={e => { e.stopPropagation(); onClick?.(e) }}
        className={cn(
          "h-8 shrink-0 gap-0.5 rounded-full border-slate-300 bg-white px-2.5 text-slate-600 shadow-sm transition-colors",
          "hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 data-[state=open]:border-blue-500 data-[state=open]:bg-blue-50 data-[state=open]:text-blue-700",
          "dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700",
          className,
        )}
      >
        <Settings className="h-4 w-4" />
        <ChevronDown className="h-3 w-3 opacity-70" />
      </Button>
    )
  },
)

// Barra che compare quando ci sono righe selezionate: conteggio a sinistra, azioni (stampa, scarica…) a destra
export function SelectionBar({ count, singular, plural, onClear, children }: { count: number; singular: string; plural: string; onClear: () => void; children?: React.ReactNode }) {
  if (count === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm dark:border-blue-900 dark:bg-blue-950/30">
      <span className="font-medium text-blue-800 dark:text-blue-200">{count} {count === 1 ? singular : plural}</span>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {children}
        <Button size="sm" variant="ghost" onClick={onClear} aria-label="Deseleziona"><X className="h-4 w-4" /></Button>
      </div>
    </div>
  )
}

// Pulsante della barra di selezione con indicatore di caricamento
export function BulkButton({ busy, icon, children, ...props }: React.ComponentProps<typeof Button> & { busy?: boolean; icon: React.ReactNode }) {
  return (
    <Button size="sm" variant="outline" {...props}>
      {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <span className="mr-1.5 [&_svg]:h-4 [&_svg]:w-4">{icon}</span>}{children}
    </Button>
  )
}

export interface RowActionItem {
  label: string
  icon?: React.ReactNode
  onClick?: () => void
  href?: string
  disabled?: boolean
  // Azione pericolosa: in rosso e separata dalle altre
  danger?: boolean
  // Non mostrare (es. azione riservata a certi ruoli)
  hidden?: boolean
  // Si apre in una nuova scheda (solo con href)
  newTab?: boolean
  // Solo nel tasto destro della riga, non nel pulsante «Azioni»
  contextOnly?: boolean
  // Solo su PC (es. «Apri in nuova scheda»)
  desktopOnly?: boolean
  // Voci con lo stesso nome qui vanno in un sottomenu del tasto destro (es. «Stato commessa»); «current» = voce già scelta
  submenu?: string
  current?: boolean
}

// Pulsante «Azioni» di una riga: le voci sono le stesse del tasto destro sulla riga (le voci contextOnly solo lì)
export function RowActionsMenu({ items, ariaLabel, disabled, className }: { items: RowActionItem[]; ariaLabel?: string; disabled?: boolean; className?: string }) {
  const list = items.filter(i => !i.hidden)
  const id = useRowActions(list.map(i => ({ label: i.label, icon: i.icon, onClick: i.onClick, href: i.href, disabled: i.disabled, danger: i.danger, newTab: i.newTab, contextOnly: i.contextOnly, desktopOnly: i.desktopOnly, submenu: i.submenu, current: i.current })))
  const shown = list.filter(i => !i.contextOnly)
  const normal = shown.filter(i => !i.danger)
  const danger = shown.filter(i => i.danger)
  const entry = (i: RowActionItem) => {
    const inner = <>{i.icon && <span className="mr-2 flex h-4 w-4 items-center justify-center [&_svg]:h-4 [&_svg]:w-4">{i.icon}</span>}{i.label}</>
    return i.href ? (
      <DropdownMenuItem key={i.label} asChild disabled={i.disabled}>
        <Link href={i.href} target={i.newTab ? "_blank" : undefined} rel={i.newTab ? "noopener noreferrer" : undefined}>{inner}</Link>
      </DropdownMenuItem>
    ) : (
      <DropdownMenuItem key={i.label} disabled={i.disabled} onClick={i.onClick} className={i.danger ? "text-red-600 focus:text-red-600" : undefined}>{inner}</DropdownMenuItem>
    )
  }
  return (
    <>
      <span hidden {...{ [ROW_ACTIONS_ATTR]: id }} />
      {shown.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><RowActionsButton {...(ariaLabel ? { "aria-label": ariaLabel } : {})} disabled={disabled} className={className} /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={e => e.stopPropagation()} className="min-w-44">
            {normal.map(entry)}
            {normal.length > 0 && danger.length > 0 && <DropdownMenuSeparator />}
            {danger.map(entry)}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  )
}
