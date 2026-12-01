"use client"

import type { ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { NotchButton } from "@/components/ui/notch-tabs"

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
export function NotchActionsMenu({ items }: { items: ActionItem[] }) {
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
