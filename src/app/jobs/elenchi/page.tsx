"use client"

import { FileText, MapPin, ShieldCheck } from "lucide-react"
import { SectionsPage } from "@/components/layout/SectionsPage"
import { DocumentTypesList } from "@/components/lists/DocumentTypesList"
import { proposalDocumentTypesApi } from "@/lib/services/proposal-document-types"
import { jobSiteDocumentTypesApi } from "@/lib/services/job-site-document-types"
import { jobConformitaDocumentTypesApi } from "@/lib/services/job-conformita-document-types"
import { useAuth } from "@/components/auth-provider"

// Tipi di documento di Offerte e Commesse (prima in Impostazioni > Dati): solo admin e operativi
export default function JobListsPage() {
  const { userRole } = useAuth()
  const allowed = userRole === "admin" || userRole === "operativo"
  const icon = "h-4 w-4"
  return (
    <SectionsPage
      title="Elenchi commesse e offerte"
      sections={[
        {
          key: "documenti", label: "Documenti", icon: <FileText className={icon} />, hidden: !allowed,
          render: () => <DocumentTypesList title="Documenti" description="Tipi di documento selezionabili nei documenti di una commessa e di un'offerta." api={proposalDocumentTypesApi} />,
        },
        {
          key: "cantiere", label: "Documenti cantiere", icon: <MapPin className={icon} />, hidden: !allowed,
          render: () => <DocumentTypesList title="Documenti cantiere" description="Tipi di documento selezionabili quando si carica un documento di cantiere (nelle commesse e nelle offerte)." api={jobSiteDocumentTypesApi} />,
        },
        {
          key: "conformita-cantiere", label: "Conformità cantiere", icon: <ShieldCheck className={icon} />, hidden: !allowed,
          render: () => <DocumentTypesList title="Conformità cantiere" description="Tipi di documento selezionabili nella scheda Conformità di una commessa." api={jobConformitaDocumentTypesApi} />,
        },
      ]}
    />
  )
}
