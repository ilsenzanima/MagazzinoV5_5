import DashboardLayout from "@/components/layout/DashboardLayout"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Guida",
  description: "Come è pensato il programma e come si usa ogni funzione.",
}

// Il contenitore principale del sito ha "overflow auto" ma non scorre da solo (scorre la finestra):
// cosi' un elemento "sticky" al suo interno non resterebbe mai fermo. Nella Guida lo si porta a "clip",
// che taglia come prima senza creare un'area di scorrimento, e l'indice resta visibile mentre si scorre.
export default function GuidaLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardLayout>
      <style>{`main:has(.guida-root){overflow:clip}`}</style>
      <div className="guida-root">{children}</div>
    </DashboardLayout>
  )
}
