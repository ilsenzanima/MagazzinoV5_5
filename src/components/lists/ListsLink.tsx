import Link from "next/link";
import { ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";

// Pulsante «Elenchi» sulla barra di una pagina (icona + scritta anche su telefono, dove sta nel menu Azioni o nel pannello Cerca): porta agli elenchi modificabili collegati (solo admin e operativi)
export function ListsLink({ href, label }: { href: string; label: string }) {
  return (
    <Button asChild variant="outline" className="shrink-0 border-slate-300 bg-white px-3 text-slate-700 shadow-sm hover:bg-slate-100" title={label}>
      <Link href={href} aria-label={label}><ListChecks className="h-4 w-4" /><span>Elenchi</span></Link>
    </Button>
  );
}
