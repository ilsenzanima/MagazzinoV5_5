import { redirect } from "next/navigation"

// Vecchio indirizzo: l'analisi spostamenti è nei Report
export default function AnalyticsPage() {
  redirect("/reports?tab=movements")
}
