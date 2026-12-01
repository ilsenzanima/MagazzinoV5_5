"use client"

import { FileCheck } from "lucide-react"
import { SectionsPage } from "@/components/layout/SectionsPage"
import { DocumentTypesList } from "@/components/lists/DocumentTypesList"
import { complianceDocumentTypesApi } from "@/lib/services/compliance-document-types"
import { useAuth } from "@/components/auth-provider"

// Elenchi della gestione conformità (prima in Impostazioni > Dati): solo admin e operativi
export default function ComplianceListsPage() {
  const { userRole } = useAuth()
  const allowed = userRole === "admin" || userRole === "operativo"
  return (
    <SectionsPage
      title="Elenchi conformità"
      sections={[
        {
          key: "documenti", label: "Documenti conformità", icon: <FileCheck className="h-4 w-4" />, hidden: !allowed,
          render: () => <DocumentTypesList title="Documenti conformità" description="Tipi di documento selezionabili quando si carica un documento di conformità per un fornitore." api={complianceDocumentTypesApi} />,
        },
      ]}
    />
  )
}
