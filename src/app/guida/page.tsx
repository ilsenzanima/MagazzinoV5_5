import { redirect } from "next/navigation"
import { getGuidaPages } from "@/lib/guida"

// La Guida si apre direttamente sulla prima pagina; gli altri argomenti sono nell'indice a sinistra
export default function GuidaIndexPage() {
  redirect(`/guida/${getGuidaPages()[0].slug}`)
}
