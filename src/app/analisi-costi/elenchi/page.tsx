"use client"

import { Calculator } from "lucide-react"
import { SectionsPage } from "@/components/layout/SectionsPage"
import { VoceUnitsList } from "@/components/lists/VoceUnitsList"
import { useAuth } from "@/components/auth-provider"

// Elenchi dell'analisi costi (prima in Impostazioni > Dati): solo admin e operativi
export default function CostAnalysisListsPage() {
  const { userRole } = useAuth()
  const allowed = userRole === "admin" || userRole === "operativo"
  return (
    <SectionsPage
      title="Elenchi analisi costi"
      sections={[
        { key: "unita", label: "Unità analisi costi", icon: <Calculator className="h-4 w-4" />, hidden: !allowed, render: () => <VoceUnitsList /> },
      ]}
    />
  )
}
