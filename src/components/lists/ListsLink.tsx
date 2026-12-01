import Link from "next/link";
import { ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";

// Pulsante con l'icona elenco, sulla barra di una pagina: porta agli elenchi modificabili collegati (solo admin e operativi)
export function ListsLink({ href, label }: { href: string; label: string }) {
  return (
    <Button asChild variant="outline" size="icon" className="shrink-0 border-slate-300 bg-white text-slate-700 shadow-sm hover:bg-slate-100" title={label}>
      <Link href={href} aria-label={label}><ListChecks className="h-4 w-4" /></Link>
    </Button>
  );
}
