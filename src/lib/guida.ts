// Legge i testi della Guida da docs/guida/*.md (un file = una pagina).
// Il nome del file decide l'ordine (01-, 02-...) e l'indirizzo (senza il numero iniziale).
// Le pagine sono create al momento della build (generateStaticParams), quindi la cartella docs/ serve solo li'.
import fs from "node:fs"
import path from "node:path"
import { headingId, uniqueId } from "./guida-ids"

export interface GuidaHeading {
  level: 2 | 3
  text: string
  id: string
}

export interface GuidaPage {
  slug: string
  title: string
  summary: string
  group: string // gruppo nell'indice (come i gruppi del menu del sito)
  body: string
  headings: GuidaHeading[]
}

const DIR = path.join(process.cwd(), "docs", "guida")

// Intestazione tra due righe "---": solo righe "chiave: valore"
function parse(raw: string): { meta: Record<string, string>; body: string } {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!m) return { meta: {}, body: raw }
  const meta: Record<string, string> = {}
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(":")
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim()
  }
  return { meta, body: m[2] }
}

// Titoli ## e ### del testo (esclusi i blocchi di codice), per l'indice ad albero.
// Due titoli uguali nella stessa pagina ricevono ancore diverse (-2, -3...), nello stesso ordine usato da GuidaMarkdown.
function extractHeadings(body: string): GuidaHeading[] {
  const out: GuidaHeading[] = []
  const seen = new Map<string, number>()
  let code = false
  for (const line of body.split(/\r?\n/)) {
    if (line.startsWith("```")) code = !code
    if (code) continue
    const m = line.match(/^(##|###)\s+(.+?)\s*$/)
    if (!m) continue
    const text = m[2].replace(/[*_`]/g, "")
    out.push({ level: m[1].length as 2 | 3, text, id: uniqueId(headingId(text), seen) })
  }
  return out
}

export function getGuidaPages(): GuidaPage[] {
  return fs
    .readdirSync(DIR)
    .filter(f => f.endsWith(".md"))
    .sort()
    .map(f => {
      const { meta, body } = parse(fs.readFileSync(path.join(DIR, f), "utf8"))
      const slug = f.replace(/\.md$/, "").replace(/^\d+-/, "")
      return { slug, title: meta.title || slug, summary: meta.summary || "", group: meta.group || "", body, headings: extractHeadings(body) }
    })
}
