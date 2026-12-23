"use client"

import DashboardLayout from "@/components/layout/DashboardLayout"
import { InventoryCountView } from "@/components/inventory/count/InventoryCountView"

// Conta inventario collaborativa: la vedono tutti gli utenti collegati (anche "user")
export default function InventoryCountPage() {
  return (
    <DashboardLayout>
      <InventoryCountView />
    </DashboardLayout>
  )
}
