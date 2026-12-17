import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { getGuidaPages } from "@/lib/guida"
import { GuidaMarkdown } from "@/components/guida/GuidaMarkdown"

// Le pagine si creano tutte durante la build; un indirizzo che non esiste dà "non trovata"
export const dynamicParams = false
export function generateStaticParams() {
  return getGuidaPages().map(p => ({ slug: p.slug }))
}

export default async function GuidaPageView({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const pages = getGuidaPages()
  const index = pages.findIndex(p => p.slug === slug)
  if (index < 0) notFound()
  const page = pages[index]
  const prev = pages[index - 1]
  const next = pages[index + 1]
  // Pagine raggruppate come nel menu del sito (l'ordine dei file decide l'ordine dei gruppi)
  const groups: { name: string; pages: typeof pages }[] = []
  for (const p of pages) {
    const last = groups[groups.length - 1]
    if (last && last.name === p.group) last.pages.push(p)
    else groups.push({ name: p.group, pages: [p] })
  }

  return (
    <div className="-mx-1 grid gap-4 pb-16 lg:-mx-5 lg:grid-cols-[18rem_1fr] lg:items-start lg:gap-6">
      {/* Indice ad albero: ogni argomento si apre sui suoi paragrafi; resta fermo mentre si scorre la pagina */}
      <nav
        aria-label="Indice della guida"
        className="sticky top-0 z-20 max-h-[45vh] overflow-y-auto rounded-xl border bg-card p-3 shadow-sm lg:top-[76px] lg:max-h-[calc(100vh-100px)]"
      >
        <p className="mb-2 px-1 text-sm font-semibold text-slate-900 dark:text-slate-50">Guida al Magazzino</p>
        {groups.map(g => (
          <div key={g.name} className="mb-2">
            {g.name && <p className="px-2 pb-0.5 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{g.name}</p>}
            <ul className="space-y-0.5">
              {g.pages.map(p => {
                const current = p.slug === slug
                return (
                  <li key={p.slug}>
                    <details open={current} className="group">
                      <summary
                        className={`flex cursor-pointer list-none items-center gap-1.5 rounded-md px-2 py-1.5 text-sm ${current ? "bg-slate-200 font-medium text-slate-900 dark:bg-slate-800 dark:text-slate-50" : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"}`}
                      >
                        <span className="text-xs text-slate-400 transition-transform group-open:rotate-90" aria-hidden="true">▶</span>
                        <Link href={`/guida/${p.slug}`} className="min-w-0 flex-1">{p.title}</Link>
                      </summary>
                      <ul className="ml-4 mt-0.5 space-y-0.5 border-l pl-2">
                        {p.headings.map((h, i) => (
                          <li key={`${h.id}-${i}`}>
                            <Link
                              href={`/guida/${p.slug}#${h.id}`}
                              className={`block rounded px-2 py-1 text-[13px] leading-snug text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 ${h.level === 3 ? "ml-3 text-slate-500" : ""}`}
                            >
                              {h.text}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <article className="min-w-0 px-1 lg:px-0">
        <GuidaMarkdown>{page.body}</GuidaMarkdown>
        <div className="mt-10 flex justify-between gap-3 border-t pt-4 text-sm">
          {prev ? <Link href={`/guida/${prev.slug}`} className="flex items-center gap-1 text-slate-600 hover:underline"><ArrowLeft className="h-4 w-4" />{prev.title}</Link> : <span />}
          {next ? <Link href={`/guida/${next.slug}`} className="flex items-center gap-1 text-slate-600 hover:underline">{next.title}<ArrowRight className="h-4 w-4" /></Link> : <span />}
        </div>
      </article>
    </div>
  )
}
