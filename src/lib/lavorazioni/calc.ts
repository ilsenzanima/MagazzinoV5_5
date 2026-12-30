// Calcoli della scheda «Lavorazioni ed economie» (puro, senza database).

export interface WorkLine {
    id: string
    documentId: string
    kind: 'corpo' | 'economia'
    sortOrder: number
    description: string
    // a corpo
    base: number | null
    height: number | null
    sqm: number | null
    quantity: number | null
    unitCost: number | null
    totalCost: number | null
    costMode: 'unit' | 'total' | null // quale costo ha scritto l'utente
    // in economia
    persons: number | null
    hoursEach: number | null
    hourlyRate: number | null
}

export interface WorkDocument {
    id: string
    jobId: string
    name: string
    note: string | null
    createdAt: string
    updatedAt: string
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** mq: se ci sono base e altezza si calcolano, altrimenti vale quello scritto. */
export function corpoSqm(l: Pick<WorkLine, 'base' | 'height' | 'sqm'>): number | null {
    if (l.base != null && l.height != null) return round2(l.base * l.height)
    return l.sqm
}

/** Quantita' usata nei conti: se vuota vale 1. */
const qtyOf = (l: Pick<WorkLine, 'quantity'>) => (l.quantity != null && l.quantity !== 0 ? l.quantity : 1)

export function corpoCosts(l: Pick<WorkLine, 'quantity' | 'unitCost' | 'totalCost' | 'costMode'>): { unit: number | null; total: number | null } {
    const q = qtyOf(l)
    const mode = l.costMode ?? (l.totalCost != null && l.unitCost == null ? 'total' : 'unit')
    if (mode === 'total') {
        if (l.totalCost == null) return { unit: null, total: null }
        return { unit: round2(l.totalCost / q), total: l.totalCost }
    }
    if (l.unitCost == null) return { unit: null, total: null }
    return { unit: l.unitCost, total: round2(l.unitCost * q) }
}

export function economiaCalc(l: Pick<WorkLine, 'persons' | 'hoursEach' | 'hourlyRate'>): { totalHours: number | null; total: number | null } {
    if (l.persons == null || l.hoursEach == null) return { totalHours: null, total: null }
    const totalHours = round2(l.persons * l.hoursEach)
    return { totalHours, total: l.hourlyRate != null ? round2(totalHours * l.hourlyRate) : null }
}

export interface DocTotals { corpo: number; economiaHours: number; economia: number; total: number }

export function documentTotals(lines: WorkLine[]): DocTotals {
    let corpo = 0, economia = 0, economiaHours = 0
    for (const l of lines) {
        if (l.kind === 'corpo') corpo += corpoCosts(l).total ?? 0
        else { const e = economiaCalc(l); economia += e.total ?? 0; economiaHours += e.totalHours ?? 0 }
    }
    return { corpo: round2(corpo), economia: round2(economia), economiaHours: round2(economiaHours), total: round2(corpo + economia) }
}

/** Numero scritto dall'utente ("1.234,5" o "12,5") -> number, vuoto -> null. */
export function parseNum(s: string): number | null {
    const t = s.trim()
    if (!t) return null
    const n = parseFloat(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t)
    return Number.isFinite(n) ? n : null
}

export const fmtNum = (n: number | null | undefined, d = 2) =>
    n == null ? '' : n.toLocaleString('it-IT', { minimumFractionDigits: 0, maximumFractionDigits: d })
export const fmtEur = (n: number | null | undefined) =>
    n == null ? '' : n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
