import DashboardLayout from "@/components/layout/DashboardLayout"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Guida",
  description: "Come è pensato il programma e come si usa ogni funzione.",
}

export default function GuidaLayout({ children }: { children: React.ReactNode }) {
  return <DashboardLayout>{children}</DashboardLayout>
}
