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

  return (
    <div className="-mx-1 grid gap-4 pb-16 lg:-mx-5 lg:grid-cols-[17rem_1fr] lg:items-start lg:gap-6">
      <nav
        aria-label="Argomenti della guida"
        className="sticky top-0 z-20 rounded-xl border bg-card p-3 shadow-sm lg:top-[76px] lg:max-h-[calc(100vh-100px)] lg:overflow-y-auto"
      >
        <Link href="/guida" className="mb-2 block px-1 text-sm font-semibold text-slate-900 hover:underline dark:text-slate-50">Guida al Magazzino</Link>
        <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
          {pages.map(p => (
            <li key={p.slug} className="shrink-0">
              <Link
                href={`/guida/${p.slug}`}
                className={`block rounded-md px-2.5 py-1.5 text-sm ${p.slug === slug ? "bg-slate-200 font-medium text-slate-900 dark:bg-slate-800 dark:text-slate-50" : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"}`}
              >
                {p.title}
              </Link>
            </li>
          ))}
        </ul>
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
