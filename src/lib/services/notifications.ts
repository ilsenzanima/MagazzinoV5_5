import { supabase } from '@/lib/supabase';
import { addYears, differenceInCalendarDays, format } from 'date-fns';
import { NotificationPreferences } from './notification-preferences';
import { costAnalysisApi, JobPriceAlertReason } from './cost-analysis';
import { getAgendaDue, kindInfo, todayIso } from './agenda';

export type AlertKind = 'out_of_stock' | 'low_stock' | 'course' | 'medical_exam' | 'job_price_missing' | 'backup' | 'agenda' | 'feedback';

export interface AppAlert {
    id: string;
    kind: AlertKind;
    title: string;
    detail: string;
    href: string;
    // true = già scaduto / esaurito, false = in arrivo
    critical: boolean;
}

// Quanti giorni prima della scadenza iniziamo ad avvisare
const EXPIRY_WARNING_DAYS = 60;

interface CourseRow { id: string; worker_id: string; course_name: string; completion_date: string; validity_years: number }
interface ExamRow { id: string; worker_id: string; exam_date: string; next_exam_date: string }

const formatDays = (days: number): string => {
    if (days < 0) return `scaduto da ${Math.abs(days)} giorni`;
    if (days === 0) return 'scade oggi';
    return `scade tra ${days} giorni`;
};

const getStockAlerts = async (prefs: NotificationPreferences): Promise<AppAlert[]> => {
    if (!prefs.lowStock && !prefs.outOfStock) return [];

    // Solo articoli con una scorta minima impostata: gli altri non sono "tracciati"
    const { data, error } = await supabase
        .from('inventory')
        .select('id, code, name, quantity, min_stock, unit, verified_at')
        .is('deleted_at', null)
        .gt('min_stock', 0)
        .or('category.is.null,category.not.ilike.attrezzatura') // le attrezzature non hanno avvisi di scorta
        .order('name', { ascending: true })
        .limit(1000);

    if (error) throw error;

    const alerts: AppAlert[] = [];
    for (const item of data || []) {
        // Un articolo appena creato (non ancora verificato in Controllo Articoli) non è «esaurito»: non ha ancora storia
        if (!item.verified_at) continue;
        const quantity = Number(item.quantity) || 0;
        const minStock = Number(item.min_stock) || 0;
        const label = `${item.code ? item.code + ' · ' : ''}${item.name}`;
        const href = `/inventory/${item.id}`;

        if (quantity <= 0) {
            if (prefs.outOfStock) {
                alerts.push({ id: `out-${item.id}`, kind: 'out_of_stock', title: label, detail: 'Articolo esaurito', href, critical: true });
            }
        } else if (quantity <= minStock && prefs.lowStock) {
            alerts.push({
                id: `low-${item.id}`,
                kind: 'low_stock',
                title: label,
                detail: `Scorta bassa: ${quantity} ${item.unit || ''} (minimo ${minStock})`.replace(/\s+\)/, ')'),
                href,
                critical: false,
            });
        }
    }
    return alerts;
};

const getCourseAlerts = async (): Promise<AppAlert[]> => {
    const [{ data: workers, error: wErr }, { data: courses, error: cErr }] = await Promise.all([
        supabase.from('workers').select('id, first_name, last_name, is_active').is('deleted_at', null),
        supabase.from('worker_courses').select('id, worker_id, course_name, completion_date, validity_years'),
    ]);
    if (wErr) throw wErr;
    if (cErr) throw cErr;

    const activeWorkers = new Map<string, string>();
    (workers || []).filter(w => w.is_active).forEach(w => activeWorkers.set(w.id, `${w.last_name} ${w.first_name}`));

    // Per ogni operaio e corso conta solo l'attestato più recente
    const latest = new Map<string, CourseRow>();
    for (const c of courses || []) {
        if (!activeWorkers.has(c.worker_id)) continue;
        const key = `${c.worker_id}|${c.course_name}`;
        const existing = latest.get(key);
        if (!existing || c.completion_date > existing.completion_date) latest.set(key, c);
    }

    const today = new Date();
    const alerts: AppAlert[] = [];
    latest.forEach(c => {
        const expiry = addYears(new Date(c.completion_date), c.validity_years);
        const days = differenceInCalendarDays(expiry, today);
        if (days > EXPIRY_WARNING_DAYS) return;
        alerts.push({
            id: `course-${c.id}`,
            kind: 'course',
            title: `${activeWorkers.get(c.worker_id)} · ${c.course_name}`,
            detail: `Corso ${formatDays(days)} (${format(expiry, 'dd/MM/yyyy')})`,
            href: `/workers/${c.worker_id}`,
            critical: days < 0,
        });
    });
    return alerts.sort((a, b) => Number(b.critical) - Number(a.critical));
};

const getMedicalExamAlerts = async (): Promise<AppAlert[]> => {
    const [{ data: workers, error: wErr }, { data: exams, error: eErr }] = await Promise.all([
        supabase.from('workers').select('id, first_name, last_name, is_active').is('deleted_at', null),
        supabase.from('worker_medical_exams').select('id, worker_id, exam_date, next_exam_date'),
    ]);
    if (wErr) throw wErr;
    if (eErr) throw eErr;

    const activeWorkers = new Map<string, string>();
    (workers || []).filter(w => w.is_active).forEach(w => activeWorkers.set(w.id, `${w.last_name} ${w.first_name}`));

    // Conta solo l'ultima visita di ogni operaio
    const latest = new Map<string, ExamRow>();
    for (const e of exams || []) {
        if (!activeWorkers.has(e.worker_id)) continue;
        const existing = latest.get(e.worker_id);
        if (!existing || e.exam_date > existing.exam_date) latest.set(e.worker_id, e);
    }

    const today = new Date();
    const alerts: AppAlert[] = [];
    latest.forEach(e => {
        const next = new Date(e.next_exam_date);
        const days = differenceInCalendarDays(next, today);
        if (days > EXPIRY_WARNING_DAYS) return;
        alerts.push({
            id: `exam-${e.id}`,
            kind: 'medical_exam',
            title: activeWorkers.get(e.worker_id) || 'Operaio',
            detail: `Visita medica ${formatDays(days)} (${format(next, 'dd/MM/yyyy')})`,
            href: `/workers/${e.worker_id}`,
            critical: days < 0,
        });
    });
    return alerts.sort((a, b) => Number(b.critical) - Number(a.critical));
};

const JOB_PRICE_REASON: Record<JobPriceAlertReason, string> = {
    missing: 'nessun acquisto con prezzo',
    old: 'ultimo prezzo di oltre 18 mesi prima',
    after: 'solo prezzi successivi alla data',
};

// Righe delle commesse attive senza un prezzo affidabile: serve una decisione di una persona
const getJobPriceAlerts = async (): Promise<AppAlert[]> => {
    const rows = await costAnalysisApi.getJobPriceAlerts();
    return rows.map(r => ({
        id: `jobprice-${r.rowId}`,
        kind: 'job_price_missing' as const,
        title: `${r.jobCode} · ${r.itemName}`,
        detail: `Prezzo da definire: ${JOB_PRICE_REASON[r.reason]}`,
        href: `/jobs/${r.jobId}?tab=analisi-costi`,
        critical: r.reason === 'missing',
    }));
};

interface BackupLastRun {
    ok: boolean;
    timestamp: string;
    folder?: string;
    tables?: number;
    totalRecords?: number;
    failedTables?: { name: string; error: string }[];
    error?: string;
}

// Giorni oltre i quali un backup settimanale si considera mancato
const BACKUP_MAX_AGE_DAYS = 8;

// Esito dell'ultimo backup automatico (solo admin): riuscito, fallito, oppure non eseguito da troppo tempo
const getBackupAlerts = async (): Promise<AppAlert[]> => {
    const res = await fetch('/api/backups?status=1', { cache: 'no-store' });
    if (!res.ok) return [];
    const { lastRun } = (await res.json()) as { lastRun: BackupLastRun | null };
    if (!lastRun) return [];

    const when = new Date(lastRun.timestamp);
    const day = format(when, 'dd/MM/yyyy');
    const ageDays = differenceInCalendarDays(new Date(), when);
    const href = '/strumenti?v=backup';

    if (!lastRun.ok) {
        const detail = lastRun.failedTables?.length
            ? `${lastRun.failedTables.length} tabelle non salvate (${lastRun.failedTables.slice(0, 3).map(t => t.name).join(', ')})`
            : lastRun.error || 'errore sconosciuto';
        return [{ id: `backup-failed-${lastRun.timestamp}`, kind: 'backup', title: `Backup fallito del ${day}`, detail, href, critical: true }];
    }
    if (ageDays > BACKUP_MAX_AGE_DAYS) {
        return [{
            id: `backup-old-${lastRun.timestamp}`,
            kind: 'backup',
            title: 'Backup non eseguito',
            detail: `Nessun backup negli ultimi ${BACKUP_MAX_AGE_DAYS} giorni (ultimo: ${day})`,
            href,
            critical: true,
        }];
    }
    return [{
        id: `backup-ok-${lastRun.timestamp}`,
        kind: 'backup',
        title: `Backup del ${day} completato`,
        detail: `${lastRun.tables ?? '?'} tabelle, ${lastRun.totalRecords ?? '?'} record salvati`,
        href,
        critical: false,
    }];
};

// Voci dell'agenda da ricordare: scadute, di oggi o dentro i giorni di preavviso scelti
const getAgendaAlerts = async (): Promise<AppAlert[]> => {
    const { reminders } = await getAgendaDue(supabase);
    const today = todayIso();
    return reminders.map(i => {
        const last = i.endDate ?? i.date;
        const overdue = last < today;
        const days = differenceInCalendarDays(new Date(`${i.date}T12:00:00`), new Date(`${today}T12:00:00`));
        const when = overdue ? 'scaduto' : i.date <= today ? 'oggi' : days === 1 ? 'domani' : `tra ${days} giorni`;
        return {
            id: `agenda-${i.id}`,
            kind: 'agenda' as const,
            title: i.title,
            detail: `${kindInfo(i.kind).label} · ${when} (${format(new Date(`${i.date}T12:00:00`), 'dd/MM/yyyy')})${i.time ? ` ore ${i.time}` : ''}${i.location ? ` · ${i.location}` : ''}`,
            href: '/agenda',
            critical: overdue || i.date <= today,
        };
    });
};

// Segnalazioni: l'admin vede quelle nuove di tutti, ogni altro utente vede quando una sua nota e' stata letta o risolta (ultimi 30 giorni)
const getFeedbackAlerts = async (isAdmin: boolean, userId: string): Promise<AppAlert[]> => {
    const snippet = (t: string | null, b: string) => {
        const base = (t?.trim() || b).replace(/\s+/g, ' ');
        return base.length > 70 ? `${base.slice(0, 70)}…` : base;
    };
    if (isAdmin) {
        const { data, error } = await supabase.from('feedback_notes').select('id, title, body, created_at').eq('status', 'nuova').order('created_at', { ascending: false }).limit(20);
        if (error) throw error;
        return (data ?? []).map(r => ({
            id: `feedback-new-${r.id}`, kind: 'feedback' as const, title: 'Nuova segnalazione', detail: snippet(r.title, r.body), href: '/notes', critical: false,
        }));
    }
    const since = new Date(Date.now() - 30 * 86400000).toISOString();
    const { data, error } = await supabase.from('feedback_notes').select('id, title, body, status').eq('author_id', userId).in('status', ['letta', 'risolta']).gte('status_changed_at', since).order('status_changed_at', { ascending: false }).limit(10);
    if (error) throw error;
    return (data ?? []).map(r => ({
        id: `feedback-${r.status}-${r.id}`, kind: 'feedback' as const,
        title: r.status === 'risolta' ? 'La tua segnalazione è stata risolta' : 'La tua segnalazione è stata letta',
        detail: snippet(r.title, r.body), href: '/notes', critical: false,
    }));
};

export const notificationsApi = {
    // Calcola gli avvisi attivi in base alle preferenze dell'utente.
    // Se una sorgente fallisce le altre vengono comunque mostrate, ma `complete`
    // è false: in quel caso l'elenco non va usato per dedurre che un avviso è risolto.
    getAlerts: async (
        prefs: NotificationPreferences,
        options: { includeJobPrices?: boolean; includeBackup?: boolean; includeAgenda?: boolean; feedback?: { isAdmin: boolean; userId: string } } = {}
    ): Promise<{ alerts: AppAlert[]; complete: boolean }> => {
        const results = await Promise.allSettled([
            getStockAlerts(prefs),
            prefs.expiringCourses ? getCourseAlerts() : Promise.resolve([]),
            prefs.expiringMedicalExams ? getMedicalExamAlerts() : Promise.resolve([]),
            options.includeJobPrices && prefs.jobPriceMissing ? getJobPriceAlerts() : Promise.resolve([]),
            options.includeBackup ? getBackupAlerts() : Promise.resolve([]),
            options.includeAgenda ? getAgendaAlerts() : Promise.resolve([]),
            options.feedback ? getFeedbackAlerts(options.feedback.isAdmin, options.feedback.userId) : Promise.resolve([]),
        ]);
        return {
            alerts: results.flatMap(r => (r.status === 'fulfilled' ? r.value : [])),
            complete: results.every(r => r.status === 'fulfilled'),
        };
    },
};
