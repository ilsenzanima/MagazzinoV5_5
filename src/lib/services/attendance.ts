import { supabase } from '@/lib/supabase';
import { Attendance } from '@/lib/types';
import { fetchWithTimeout, fetchAllRows } from './utils';

export const mapDbToAttendance = (db: any): Attendance => ({
    id: db.id,
    workerId: db.worker_id,
    workerName: db.workers?.first_name ? `${db.workers.first_name} ${db.workers.last_name || ''}` : undefined,
    hourlyRate: db.workers?.hourly_rate !== undefined ? Number(db.workers.hourly_rate) : undefined,
    trasfertaRate: db.workers?.trasferta_rate !== undefined ? Number(db.workers.trasferta_rate) : undefined,
    jobId: db.job_id,
    jobCode: db.jobs?.code,
    jobName: db.jobs?.name,
    jobDescription: db.jobs?.description,
    warehouseId: db.warehouse_id,
    warehouseName: db.warehouses?.name,
    date: db.date,
    hours: Number(db.hours),
    status: db.status,
    notes: db.notes,
    courseId: db.course_id,
    courseName: db.worker_courses?.course_name,
    createdAt: db.created_at
});

const mapAttendanceToDb = (att: Partial<Attendance>) => ({
    worker_id: att.workerId,
    job_id: att.jobId || null,
    warehouse_id: att.warehouseId || null,
    date: att.date,
    hours: att.hours,
    status: att.status,
    notes: att.notes,
    course_id: att.courseId || null
});

export const attendanceApi = {
    // Modified to return all records (no change strictly needed in query, but mapping usage on frontend changes)
    getByMonth: async (year: number, month: number): Promise<Attendance[]> => {
        const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
        // Calculate actual last day of month (months are 0-indexed in JS Date, so month = next month, day 0 = last day of current month)
        const lastDay = new Date(year, month, 0).getDate();
        const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

        console.log(`📅 Fetching attendance for ${startDate} to ${endDate}`);

        const data = await fetchAllRows((from, to) =>
            supabase
                .from('attendance')
                .select('*, workers(first_name, last_name), jobs(code, name, description), warehouses(name), worker_courses(course_name)')
                .gte('date', startDate)
                .lte('date', endDate)
                .order('date', { ascending: true })
                .range(from, to)
        );
        return data.map(mapDbToAttendance);
    },

    // New: Fetch attendance for an arbitrary date range (e.g. a week)
    getByRange: async (startDate: string, endDate: string): Promise<Attendance[]> => {
        const data = await fetchAllRows((from, to) =>
            supabase
                .from('attendance')
                .select('*, workers(first_name, last_name), jobs(code, name, description), warehouses(name), worker_courses(course_name)')
                .gte('date', startDate)
                .lte('date', endDate)
                .order('date', { ascending: true })
                .range(from, to)
        );
        return data.map(mapDbToAttendance);
    },

    // New: Add a SINGLE entry (append)
    addAttendance: async (record: Partial<Attendance>) => {
        const { data, error } = await supabase
            .from('attendance')
            .insert(mapAttendanceToDb(record))
            .select('*, workers(first_name, last_name), jobs(code, name, description), warehouses(name)')
            .single();

        if (error) throw error;
        return mapDbToAttendance(data);
    },

    // New: Clear all entries for a specific worker on a specific day
    deleteAllForDay: async (workerId: string, date: string) => {
        const { error } = await supabase
            .from('attendance')
            .delete()
            .eq('worker_id', workerId)
            .eq('date', date);

        if (error) throw error;
    },

    // New: Update existing record by ID
    update: async (id: string, record: Partial<Attendance>) => {
        const { data, error } = await supabase
            .from('attendance')
            .update(mapAttendanceToDb(record))
            .eq('id', id)
            .select('*, workers(first_name, last_name), jobs(code, name, description), warehouses(name)')
            .single();

        if (error) throw error;
        return mapDbToAttendance(data);
    },

    // Kept for backward compatibility if needed, but likely replaced by addAttendance
    delete: async (id: string) => {
        const { error } = await supabase.from('attendance').delete().eq('id', id);
        if (error) throw error;
    },

    // Get attendance records for a specific job
    getByJobId: async (jobId: string): Promise<Attendance[]> => {
        const data = await fetchAllRows((from, to) =>
            supabase
                .from('attendance')
                .select('*, workers(first_name, last_name), jobs(code, name, description), warehouses(name)')
                .eq('job_id', jobId)
                .order('date', { ascending: true })
                .range(from, to)
        );
        return data.map(mapDbToAttendance);
    },

    // Get total hours for a specific job (sum of all attendance hours)
    getTotalHoursByJobId: async (jobId: string): Promise<number> => {
        const { data, error } = await supabase
            .from('attendance')
            .select('hours')
            .eq('job_id', jobId);

        if (error) throw error;
        return (data || []).reduce((sum, record) => sum + (Number(record.hours) || 0), 0);
    },

    // Get first and last presence date for a job (for SAL worker hours date suggestion)
    getJobPresenceDateRange: async (jobId: string): Promise<{ first: string | null; last: string | null }> => {
        const { data, error } = await supabase
            .from('attendance')
            .select('date')
            .eq('job_id', jobId)
            .in('status', ['presence', 'transfer'])
            .order('date', { ascending: true });

        if (error) throw error;
        if (!data || data.length === 0) return { first: null, last: null };
        return { first: data[0].date, last: data[data.length - 1].date };
    },

    // Get attendance for a job within a date range (for SAL worker hours)
    getByJobIdAndDateRange: async (jobId: string, dateFrom: string, dateTo: string): Promise<Attendance[]> => {
        const data = await fetchAllRows((from, to) =>
            supabase
                .from('attendance')
                .select('*, workers(first_name, last_name, hourly_rate, trasferta_rate)')
                .eq('job_id', jobId)
                .gte('date', dateFrom)
                .lte('date', dateTo)
                .order('date', { ascending: true })
                .range(from, to)
        );
        return data.map(mapDbToAttendance);
    },

    // Get aggregated statistics for the last N months (for dashboard chart)
    getAggregatedStats: async (months: number = 6): Promise<{ name: string; presenze: number; ferie: number; malattia: number; corso: number }[]> => {
        const now = new Date();
        const startDate = new Date(now.getFullYear(), now.getMonth() - months + 1, 1);
        const startDateStr = startDate.toISOString().split('T')[0];

        const { data, error } = await supabase
            .from('attendance')
            .select('date, status, hours')
            .gte('date', startDateStr)
            .order('date', { ascending: true });

        if (error) throw error;

        // Aggregate by month
        const monthlyStats = new Map<string, { presenze: number; ferie: number; malattia: number; corso: number }>();

        (data || []).forEach((record: any) => {
            const date = new Date(record.date);
            const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

            if (!monthlyStats.has(monthKey)) {
                monthlyStats.set(monthKey, { presenze: 0, ferie: 0, malattia: 0, corso: 0 });
            }

            const stats = monthlyStats.get(monthKey)!;
            const hours = Number(record.hours) || 0;

            switch (record.status) {
                case 'presence':
                    stats.presenze += hours;
                    break;
                case 'holiday':
                case 'permit':
                    stats.ferie += hours;
                    break;
                case 'sick':
                    stats.malattia += hours;
                    break;
                case 'course':
                    stats.corso += hours;
                    break;
            }
        });

        // Convert to array format for chart
        const monthNames = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
        const result = Array.from(monthlyStats.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([key, stats]) => {
                const [year, month] = key.split('-');
                const monthIndex = parseInt(month) - 1;
                return {
                    name: monthNames[monthIndex],
                    ...stats
                };
            });

        return result;
    },

    getYearlyStatsByWorker: async (workerId: string, range?: { from: string; to: string }): Promise<{
        presenze: number; orePresenza: number;
        malattie: number; infortuni: number;
        oreFeriePermessi: number;
        corsi: number; visiteMediche: number;
        trasferimenti: number; assenze: number;
        oreRettifica: number; oreTotali: number;
    }> => {
        // Default: anno solare in corso. Con range si usa l'intervallo scelto (date YYYY-MM-DD, estremi inclusi)
        const y = new Date().getFullYear();
        const start = range?.from ?? `${y}-01-01`;
        const end   = range?.to ?? `${y}-12-31`;

        const [attResult, rettResult] = await Promise.all([
            supabase
                .from('attendance')
                .select('status, hours')
                .eq('worker_id', workerId)
                .gte('date', start)
                .lte('date', end),
            supabase
                .from('attendance_corrections')
                .select('hours_delta')
                .eq('worker_id', workerId)
                .gte('date', start)
                .lte('date', end),
        ]);

        if (attResult.error) throw attResult.error;
        if (rettResult.error) throw rettResult.error;

        const stats = {
            presenze: 0, orePresenza: 0,
            malattie: 0, infortuni: 0,
            oreFeriePermessi: 0,
            corsi: 0, visiteMediche: 0,
            trasferimenti: 0, assenze: 0,
            oreRettifica: 0, oreTotali: 0,
        };

        (attResult.data || []).forEach((r: any) => {
            const h = Number(r.hours) || 0;
            stats.oreTotali += h;
            switch (r.status) {
                case 'presence':     stats.presenze++;       stats.orePresenza += h; break;
                case 'sick':         stats.malattie++;       break;
                case 'injury':       stats.infortuni++;      break;
                case 'holiday':
                case 'permit':       stats.oreFeriePermessi += h; break;
                case 'course':       stats.corsi++;          break;
                case 'medical_exam': stats.visiteMediche++;  break;
                case 'transfer':     stats.trasferimenti++;  break;
                case 'absence':      stats.assenze++;        break;
            }
        });

        (rettResult.data || []).forEach((r: any) => {
            const delta = Number(r.hours_delta) || 0;
            stats.oreRettifica += delta;
            stats.oreTotali += delta;
        });

        return stats;
    },

    getWorkerCostsByJobId: async (jobId: string): Promise<{
        rows: {
            workerId: string; workerName: string; normalHours: number; transferHours: number; normalCost: number; trasfertaCost: number; total: number;
            hourlyRate: number; trasfertaRate: number;
            // Ore giorno per giorno: totale e mesi derivano tutti da qui, con la stessa regola
            days: { date: string; normalHours: number; transferHours: number }[];
        }[];
        totalCost: number;
    }> => {
        const [attResult, corrResult] = await Promise.all([
            fetchAllRows((from, to) =>
                supabase
                    .from('attendance')
                    .select('worker_id, date, hours, status, workers(first_name, last_name, hourly_rate, trasferta_rate)')
                    .eq('job_id', jobId)
                    // Solo presenze e trasferte: ferie, assenze e malattie non sono costo di commessa
                    .in('status', ['presence', 'transfer'])
                    .order('date', { ascending: true })
                    .range(from, to)
            ),
            supabase
                .from('attendance_corrections')
                .select('worker_id, date, hours_delta')
                .eq('job_id', jobId),
        ]);

        if (corrResult.error) throw corrResult.error;

        const map = new Map<string, {
            workerName: string; hourlyRate: number; trasfertaRate: number;
            dayMap: Map<string, { normal: number; transfer: number }>;
        }>();
        const dayOf = (wid: string, date: string) => {
            const e = map.get(wid)!;
            let d = e.dayMap.get(date);
            if (!d) { d = { normal: 0, transfer: 0 }; e.dayMap.set(date, d); }
            return d;
        };

        (attResult || []).forEach((r: any) => {
            const wid = r.worker_id;
            if (!map.has(wid)) {
                const w = r.workers;
                map.set(wid, {
                    workerName: w ? `${w.first_name} ${w.last_name || ''}`.trim() : wid,
                    hourlyRate: Number(w?.hourly_rate ?? 25),
                    trasfertaRate: Number(w?.trasferta_rate ?? 15),
                    dayMap: new Map(),
                });
            }
            const d = dayOf(wid, r.date);
            const h = Number(r.hours) || 0;
            if (r.status === 'transfer') d.transfer += h; else d.normal += h;
        });

        // Rettifiche sulle ore normali, giorno per giorno (mai sotto zero), come nel calcolo per periodo
        (corrResult.data || []).forEach((r: any) => {
            if (!map.has(r.worker_id) || !r.date) return;
            const d = dayOf(r.worker_id, r.date);
            d.normal = Math.max(0, d.normal + (Number(r.hours_delta) || 0));
        });

        let totalCost = 0;
        const rows = Array.from(map.entries()).map(([workerId, e]) => {
            const days = Array.from(e.dayMap.entries())
                .sort((a, b) => a[0].localeCompare(b[0]))
                .map(([date, h]) => ({ date, normalHours: h.normal, transferHours: h.transfer }));
            const normalHours = days.reduce((x, d) => x + d.normalHours, 0);
            const transferHours = days.reduce((x, d) => x + d.transferHours, 0);
            const transferDays = days.filter(d => d.transferHours > 0).length;
            const normalCost = normalHours * e.hourlyRate;
            const trasfertaCost = transferHours * e.hourlyRate + transferDays * e.trasfertaRate;
            const total = normalCost + trasfertaCost;
            totalCost += total;
            return { workerId, workerName: e.workerName, normalHours, transferHours, normalCost, trasfertaCost, total, hourlyRate: e.hourlyRate, trasfertaRate: e.trasfertaRate, days };
        }).sort((a, b) => b.total - a.total);

        return { rows, totalCost };
    },

    // New: Get total hours for all ACTIVE jobs (for dashboard)
    getActiveJobHours: async (client?: any): Promise<{ jobId: string; jobName: string; jobCode: string; totalHours: number }[]> => {
        const supabaseClient = client || supabase;

        // 1. Get Active Jobs first
        const { data: activeJobs, error: jobsError } = await supabaseClient
            .from('jobs')
            .select('id, name, code')
            .eq('status', 'active');

        if (jobsError) throw jobsError;
        if (!activeJobs || activeJobs.length === 0) return [];

        const activeJobIds = activeJobs.map((j: any) => j.id);

        // 2. Get Attendance for these jobs
        const { data: attendance, error: attError } = await supabaseClient
            .from('attendance')
            .select('job_id, hours')
            .in('job_id', activeJobIds);

        if (attError) throw attError;

        // 3. Aggregate
        const hoursMap = new Map<string, number>();
        (attendance || []).forEach((record: any) => {
            const current = hoursMap.get(record.job_id) || 0;
            hoursMap.set(record.job_id, current + (Number(record.hours) || 0));
        });

        // 4. Map back to job details
        return activeJobs.map((job: any) => ({
            jobId: job.id,
            jobName: job.name,
            jobCode: job.code,
            totalHours: hoursMap.get(job.id) || 0
        })).sort((a: any, b: any) => b.totalHours - a.totalHours); // Sort by hours desc
    }
};
