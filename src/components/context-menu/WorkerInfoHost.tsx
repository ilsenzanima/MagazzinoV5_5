"use client"

import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Loader2 } from "lucide-react"
import { attendanceApi, workerCoursesApi, workerMedicalExamsApi } from "@/lib/api"
import { WORKER_INFO_EVENT, type WorkerInfoDetail } from "@/lib/context-menu/worker-info"

type Stats = Awaited<ReturnType<typeof attendanceApi.getYearlyStatsByWorker>>
type Loaded =
  | { key: string; kind: "courses"; courses: { name: string; date: string }[]; lastExam: string | null }
  | { key: string; kind: "stats"; stats: Stats }
  | { key: string; kind: "error" }

const ORE_GIORNATA = 8
const fmtDate = (iso: string) => new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso).toLocaleDateString("it-IT")

// Finestra con l'elenco dei corsi (nome e giorno in cui sono stati fatti) e l'ultima visita medica,
// oppure con le statistiche annuali dell'operaio. Si apre dal tasto destro (vedi WorkerRowActions).
export function WorkerInfoHost() {
  const [target, setTarget] = useState<WorkerInfoDetail | null>(null)
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  useEffect(() => {
    const onOpen = (e: Event) => setTarget((e as CustomEvent<WorkerInfoDetail>).detail)
    window.addEventListener(WORKER_INFO_EVENT, onOpen)
    return () => window.removeEventListener(WORKER_INFO_EVENT, onOpen)
  }, [])

  const key = target ? `${target.kind}:${target.workerId}` : null
  useEffect(() => {
    if (!target || !key) return
    let alive = true
    const done = (l: Loaded) => { if (alive) setLoaded(l) }
    if (target.kind === "courses") {
      Promise.all([workerCoursesApi.getByWorkerId(target.workerId), workerMedicalExamsApi.getByWorkerId(target.workerId)])
        .then(([courses, exams]) => done({
          key, kind: "courses",
          courses: [...courses].sort((a, b) => b.completionDate.localeCompare(a.completionDate)).map(c => ({ name: c.courseName, date: c.completionDate })),
          lastExam: exams.length ? exams.map(x => x.examDate).sort().at(-1) ?? null : null,
        }))
        .catch(() => done({ key, kind: "error" }))
    } else {
      attendanceApi.getYearlyStatsByWorker(target.workerId)
        .then(stats => done({ key, kind: "stats", stats }))
        .catch(() => done({ key, kind: "error" }))
    }
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const loading = !!key && loaded?.key !== key
  const data = loaded?.key === key ? loaded : null
  const year = new Date().getFullYear()
  const row = (label: string, value: string) => (
    <li className="flex items-center justify-between gap-3 py-2"><span className="text-slate-600 dark:text-slate-300">{label}</span><span className="font-semibold tabular-nums">{value}</span></li>
  )

  return (
    <Dialog open={!!target} onOpenChange={o => { if (!o) setTarget(null) }}>
      <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{target?.kind === "stats" ? `Info annuali ${year}` : "Corsi e visite mediche"}</DialogTitle>
          <DialogDescription className="capitalize">{target?.name}</DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="py-6 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-slate-400" /></div>
        ) : !data || data.kind === "error" ? (
          <p className="py-4 text-sm text-red-600">Non sono riuscito a caricare i dati.</p>
        ) : data.kind === "courses" ? (
          <div className="space-y-4 text-sm">
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Corsi (giorno in cui sono stati fatti)</p>
              {data.courses.length === 0 ? <p className="text-slate-500">Nessun corso registrato.</p> : (
                <ul className="divide-y">{data.courses.map((c, i) => <li key={i} className="flex items-center justify-between gap-3 py-2"><span>{c.name}</span><span className="shrink-0 tabular-nums text-slate-600 dark:text-slate-300">{fmtDate(c.date)}</span></li>)}</ul>
              )}
            </div>
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Ultima visita medica</p>
              <p>{data.lastExam ? fmtDate(data.lastExam) : <span className="text-slate-500">Nessuna visita registrata.</span>}</p>
            </div>
          </div>
        ) : (
          <ul className="divide-y text-sm">
            {row("Presenze", `${data.stats.presenze} gg`)}
            {row("Ore lavorate", `${(data.stats.orePresenza + data.stats.oreRettifica).toFixed(1)} h`)}
            {row("Malattie", `${data.stats.malattie} gg`)}
            {row("Infortuni", `${data.stats.infortuni} gg`)}
            {row("Ferie e permessi", `${data.stats.oreFeriePermessi.toFixed(1)} h (${(data.stats.oreFeriePermessi / ORE_GIORNATA).toFixed(1)} gg)`)}
            {row("Corsi", `${data.stats.corsi} gg`)}
            {row("Trasferimenti", `${data.stats.trasferimenti} gg`)}
            {row("Assenze", `${data.stats.assenze} gg`)}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
