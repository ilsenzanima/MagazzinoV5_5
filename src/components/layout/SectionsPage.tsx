"use client"

import { Suspense, type ReactNode } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import DashboardLayout from "./DashboardLayout"
import { NotchTabs, NotchActions, NestedStripCtx } from "@/components/ui/notch-tabs"

export interface SectionDef {
  key: string
  label: string
  icon: ReactNode
  render: () => ReactNode
  hidden?: boolean
  // Vecchie chiavi (?v=) che portano a questa voce
  aliases?: string[]
  // Pallino rosso sulla scheda
  dot?: boolean
}

function Inner({ title, sections, merge, actions }: { title: string; sections: SectionDef[]; merge?: boolean; actions?: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const visible = sections.filter(s => !s.hidden)
  const wanted = params.get("v")
  const current = visible.find(s => s.key === wanted || s.aliases?.includes(wanted ?? "")) ?? visible[0]

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <NotchTabs
          title={title}
          items={visible.length > 1 ? visible.map(s => ({ value: s.key, label: s.label, icon: s.icon, dot: s.dot })) : []}
          value={current?.key ?? ""}
          onValueChange={key => router.replace(`${pathname}?v=${key}`)}
        >
          {actions && <NotchActions>{actions}</NotchActions>}
          {/* merge: la pagina sotto non ha una striscia sua, mette ricerca e pulsanti nella striscia di sopra */}
          {merge && <div key={current?.key}>{current?.render()}</div>}
        </NotchTabs>
        {!merge && (
          <NestedStripCtx.Provider value={true}>
            <div key={current?.key}>{current?.render()}</div>
          </NestedStripCtx.Provider>
        )}
      </div>
    </DashboardLayout>
  )
}

// Pagina che raccoglie più pagine: un menu a tendina per passare dall'una all'altra, la scelta resta nell'indirizzo (?v=)
export function SectionsPage(props: { title: string; sections: SectionDef[]; merge?: boolean; actions?: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Inner {...props} />
    </Suspense>
  )
}
