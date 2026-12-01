"use client"

import { Tag, Layers, Ruler, Warehouse, Boxes } from "lucide-react"
import { SectionsPage } from "@/components/layout/SectionsPage"
import { SimpleNameList } from "@/components/inventory/lists/SimpleNameList"
import { WarehousesList } from "@/components/inventory/lists/WarehousesList"
import { ConfezioniList } from "@/components/inventory/lists/ConfezioniList"
import { useAuth } from "@/components/auth-provider"
import { brandsApi, itemTypesApi, unitsApi } from "@/lib/api"

// Elenchi dell'inventario (prima in Impostazioni > Dati): solo admin e operativi
export default function InventoryListsPage() {
  const { userRole } = useAuth()
  const allowed = userRole === "admin" || userRole === "operativo"
  const icon = "h-4 w-4"

  return (
    <SectionsPage
      title="Elenchi inventario"
      sections={[
        { key: "marche", label: "Marche", icon: <Tag className={icon} />, hidden: !allowed, render: () => <SimpleNameList title="Marche" description="Marche disponibili per gli articoli." singular="marca" api={brandsApi} /> },
        { key: "tipologie", label: "Tipologie", icon: <Layers className={icon} />, hidden: !allowed, render: () => <SimpleNameList title="Tipologie" description="Categorie merceologiche dei prodotti." singular="tipologia" api={itemTypesApi} /> },
        { key: "unita", label: "Unità di misura", icon: <Ruler className={icon} />, hidden: !allowed, render: () => <SimpleNameList title="Unità di misura" description="Unità di misura disponibili per i prodotti." singular="unità" api={unitsApi} /> },
        { key: "magazzini", label: "Magazzini", icon: <Warehouse className={icon} />, hidden: !allowed, render: () => <WarehousesList /> },
        { key: "confezioni", label: "Quantità confezioni", icon: <Boxes className={icon} />, hidden: userRole !== "admin", render: () => <ConfezioniList /> },
      ]}
    />
  )
}
