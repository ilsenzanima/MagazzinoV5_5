"use client"

import { Users } from "lucide-react"
import { SectionsPage } from "@/components/layout/SectionsPage"
import { SupplierGroupsList } from "@/components/invoices/SupplierGroupsList"
import { useAuth } from "@/components/auth-provider"

// Elenchi delle fatture (prima in Impostazioni > Dati): solo admin e operativi
export default function InvoiceListsPage() {
  const { userRole } = useAuth()
  const allowed = userRole === "admin" || userRole === "operativo"
  return (
    <SectionsPage
      title="Elenchi fatture"
      sections={[
        { key: "fatturazione-condivisa", label: "Fatturazione condivisa", icon: <Users className="h-4 w-4" />, hidden: !allowed, render: () => <SupplierGroupsList /> },
      ]}
    />
  )
}
