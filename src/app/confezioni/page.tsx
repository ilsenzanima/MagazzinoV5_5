import { redirect } from "next/navigation"

// Vecchio indirizzo: la Quantità confezioni è negli Elenchi inventario
export default function ConfezioniPage() {
  redirect("/inventory/elenchi?v=confezioni")
}
