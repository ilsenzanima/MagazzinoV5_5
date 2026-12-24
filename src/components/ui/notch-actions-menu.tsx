"use client"

import type { ReactNode } from "react"
import { Check, ChevronDown, Square } from "lucide-react"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { NotchButton } from "@/components/ui/notch-tabs"
import { usePhone } from "@/components/layout/mobile-actions"
import { usePageActions } from "@/lib/context-menu/page-actions"

export interface ActionItem {
  label: string
  icon?: ReactNode
  onClick: () => void
  disabled?: boolean
  // Se presente la voce è una spunta (acceso/spento)
  checked?: boolean
  // Linea di separazione prima della voce
  separator?: boolean
}

// Pulsante «Azioni» nella barra scura: raccoglie in un solo menu i pulsanti della pagina
// Su telefono niente menu dentro il menu: ogni voce diventa un pulsante nel pannello «Azioni» della barra in basso
export function NotchActionsMenu({ items }: { items: ActionItem[] }) {
  const phone = usePhone()
  usePageActions(items.map(i => ({ label: i.label, icon: i.icon, onClick: i.onClick, disabled: i.disabled })))
  if (phone) {
    return (
      <>
        {items.map(it => (
          <NotchButton key={it.label} type="button" onClick={it.onClick} disabled={it.disabled}>
            {it.checked !== undefined ? (it.checked ? <Check /> : <Square />) : it.icon}
            {it.label}
          </NotchButton>
        ))}
      </>
    )
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <NotchButton type="button">
          Azioni <ChevronDown />
        </NotchButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {items.map(it => (
          <div key={it.label}>
            {it.separator && <DropdownMenuSeparator />}
            {it.checked !== undefined ? (
              <DropdownMenuCheckboxItem checked={it.checked} disabled={it.disabled} onCheckedChange={() => it.onClick()}>
                {it.label}
              </DropdownMenuCheckboxItem>
            ) : (
              <DropdownMenuItem disabled={it.disabled} onClick={it.onClick} className="gap-2">
                {it.icon && <span className="[&_svg]:size-4">{it.icon}</span>}
                {it.label}
              </DropdownMenuItem>
            )}
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
