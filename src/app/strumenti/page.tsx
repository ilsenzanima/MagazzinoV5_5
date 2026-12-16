"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import { countExpiredTrash } from "@/lib/services/trash"
import { inventoryApi } from "@/lib/services/inventory"
import { ArticoliControlli } from "@/components/admin/ArticoliControlli"
import { CollegamentiArticoli } from "@/components/admin/CollegamentiArticoli"
import { SchedeVariantiContent } from "@/app/schede-varianti/page"
import { ControlloAcquistiContent } from "@/app/controllo-acquisti/page"
import { UtentiOperai } from "@/components/admin/UtentiOperai"
import { PackageCheck, ListChecks, ScanSearch, Users, Trash2, HardDrive, Link2 } from "lucide-react"
import { SectionsPage } from "@/components/layout/SectionsPage"
import { useAuth } from "@/components/auth-provider"
import CestinoPage from "../cestino/page"
import { AdminStatusPills } from "@/components/admin/AdminStatusPills"
import { BackupTool } from "@/components/admin/BackupTool"

// Voci raggruppate per argomento; le vecchie voci (?v=anomalie, ?v=confezioni...) portano alla voce che le contiene
export default function StrumentiAdminPage() {
  const { userRole } = useAuth()
  const admin = userRole === "admin"
  const icon = "h-4 w-4"
  const router = useRouter()

  // Vecchi indirizzi: Quantità confezioni è negli Elenchi inventario, Spostamenti nei Report
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("v")
    if (v === "confezioni") router.replace("/inventory/elenchi?v=confezioni")
    else if (v === "spostamenti") router.replace("/reports?tab=movements")
  }, [router])

  // Pallini: articoli da controllare / anomalie, elementi scaduti nel cestino
  const [articleAlerts, setArticleAlerts] = useState(0)
  const [expiredTrash, setExpiredTrash] = useState(0)
  useEffect(() => {
    if (!admin) return
    Promise.all([inventoryApi.getUnverifiedCount(), inventoryApi.getNegativeLotMovements(), inventoryApi.getOrphanedJobReferences()])
      .then(([unverified, negative, orphaned]) => setArticleAlerts(unverified + negative.length + orphaned.length))
      .catch(console.error)
    countExpiredTrash(supabase).then(setExpiredTrash).catch(console.error)
  }, [admin])

  return (
    <SectionsPage
      title="Strumenti admin"
      actions={admin ? <AdminStatusPills /> : undefined}
      sections={[
        { key: "articoli", aliases: ["controllo-articoli", "anomalie"], label: "Controllo articoli", dot: articleAlerts > 0, icon: <PackageCheck className={icon} />, hidden: !admin, render: () => <ArticoliControlli /> },
        { key: "collegamenti", aliases: ["collega-articoli"], label: "Collegamenti articoli", icon: <Link2 className={icon} />, hidden: !admin, render: () => <CollegamentiArticoli /> },
        { key: "varianti", aliases: ["schede-varianti"], label: "Varianti", icon: <ListChecks className={icon} />, hidden: !admin, render: () => <SchedeVariantiContent /> },
        { key: "acquisti", aliases: ["controllo-acquisti"], label: "Controllo acquisti", icon: <ScanSearch className={icon} />, hidden: !admin, render: () => <ControlloAcquistiContent /> },
        { key: "utenti", aliases: ["nuovo-utente", "presenze-operai"], label: "Utenti e operai", icon: <Users className={icon} />, hidden: !admin, render: () => <UtentiOperai /> },
        { key: "cestino", label: "Cestino", dot: expiredTrash > 0, icon: <Trash2 className={icon} />, hidden: !admin, render: () => <CestinoPage /> },
        { key: "backup", label: "Backup", icon: <HardDrive className={icon} />, hidden: !admin, render: () => <BackupTool /> },
      ]}
    />
  )
}
