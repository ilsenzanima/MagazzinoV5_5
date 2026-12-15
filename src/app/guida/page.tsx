import Link from "next/link"
import { getGuidaPages } from "@/lib/guida"

// Indice della Guida: una scheda per ogni argomento
export default function GuidaIndexPage() {
  const pages = getGuidaPages()
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">Guida al Magazzino</h1>
        <p className="mt-1 text-slate-600 dark:text-slate-400">
          Qui trovi come è pensato il programma e come funziona ogni parte. Se un dubbio resta, usa il pulsante «Segnala».
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {pages.map((p, i) => (
          <Link
            key={p.slug}
            href={`/guida/${p.slug}`}
            className="rounded-xl border bg-card p-4 shadow-sm transition-colors hover:border-slate-400"
          >
            <p className="text-xs font-medium text-slate-400">{i + 1}</p>
            <h2 className="font-semibold text-slate-900 dark:text-slate-50">{p.title}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{p.summary}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
