import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import type { ReactNode } from "react"
import { headingId, uniqueId } from "@/lib/guida-ids"

// Testo semplice di un titolo (serve per l'ancora): unisce i pezzi di testo anche dentro grassetti e simili
function plain(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(plain).join("")
  if (node && typeof node === "object" && "props" in node) return plain((node as { props: { children?: ReactNode } }).props.children)
  return ""
}

// Mostra un testo della Guida con lo stile del sito (senza dipendere da plugin di tipografia)
export function GuidaMarkdown({ children }: { children: string }) {
  // Ancore uniche nella pagina, nello stesso ordine in cui l'indice le ha calcolate
  const seen = new Map<string, number>()
  const idOf = (node: ReactNode) => uniqueId(headingId(plain(node)), seen)
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        h1: ({ children }) => <h1 className="mb-4 text-2xl font-semibold text-slate-900 dark:text-slate-50">{children}</h1>,
        h2: ({ children }) => <h2 id={idOf(children)} className="mb-2 mt-8 scroll-mt-24 text-lg font-semibold text-slate-900 dark:text-slate-50">{children}</h2>,
        h3: ({ children }) => <h3 id={idOf(children)} className="mb-1 mt-5 scroll-mt-24 text-base font-semibold text-slate-800 dark:text-slate-100">{children}</h3>,
        p: ({ children }) => <p className="my-3 leading-relaxed text-slate-700 dark:text-slate-300">{children}</p>,
        ul: ({ children }) => <ul className="my-3 list-disc space-y-1.5 pl-6 text-slate-700 dark:text-slate-300">{children}</ul>,
        ol: ({ children }) => <ol className="my-3 list-decimal space-y-1.5 pl-6 text-slate-700 dark:text-slate-300">{children}</ol>,
        li: ({ children }) => <li className="leading-relaxed">{children}</li>,
        strong: ({ children }) => <strong className="font-semibold text-slate-900 dark:text-slate-50">{children}</strong>,
        code: ({ children }) => <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[0.85em] dark:bg-slate-800">{children}</code>,
        blockquote: ({ children }) => (
          <blockquote className="my-4 rounded-r-md border-l-4 border-amber-400 bg-amber-50 px-4 py-2 text-slate-700 dark:bg-amber-950/30 dark:text-slate-300 [&>p]:my-1">{children}</blockquote>
        ),
        table: ({ children }) => (
          <div className="my-4 overflow-x-auto rounded-lg border">
            <table className="w-full border-collapse text-sm">{children}</table>
          </div>
        ),
        th: ({ children }) => <th className="border-b bg-slate-100 px-3 py-2 text-left font-semibold dark:bg-slate-800">{children}</th>,
        td: ({ children }) => <td className="border-b px-3 py-2 align-top">{children}</td>,
      }}
    >
      {children}
    </ReactMarkdown>
  )
}
