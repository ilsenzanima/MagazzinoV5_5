"use client";

import * as Sentry from "@sentry/nextjs";
import { useState, useEffect, useRef } from "react";
import { useParams, useSearchParams } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, ArrowUpRight, ChevronDown, Info, Package, FileText, Folder, Clock, Euro, Recycle, ClipboardList, Receipt, BarChart2, ShieldCheck, GanttChartSquare, Archive, Loader2, Link2, Check } from "lucide-react";
import Link from "next/link";
import { jobsApi, movementsApi, attendanceApi, Job, Movement } from "@/lib/api";
import { salApi, salCostsApi } from "@/lib/services/sal";
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useAuth } from "@/components/auth-provider";
import { notify } from "@/lib/notify";
import { createClient } from "@/lib/supabase/client";
import { fetchInternalJobDocumentTree } from "@/lib/zip/internal-job-zip-data";
import { buildInternalJobZipPlan } from "@/lib/zip/internal-job-zip-plan";
import { buildCoverPdfBlob } from "@/lib/pdf/job-documentation-cover-pdf";
import { buildAndDownloadDocumentationZip } from "@/lib/zip/build-documentation-zip";
import { JobSectionMenu, type SectionMenuGroup } from "@/components/jobs/JobSectionMenu";
import { JobActionsMenu } from "@/components/jobs/JobActionsMenu";
import { Badge } from "@/components/ui/badge";
import { NotchTabs, NotchActions } from "@/components/ui/notch-tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { JobPortalDialog } from "@/components/guest-sites/JobPortalDialog";
import { JOB_CATEGORY_LABELS, JOB_CATEGORY_BADGE_COLORS } from "@/lib/types";
import { jobConformitaDocumentTypesApi } from "@/lib/services/job-conformita-document-types";
import { jobSiteDocumentTypesApi } from "@/lib/services/job-site-document-types";
import { proposalDocumentTypesApi } from "@/lib/services/proposal-document-types";

// Components
import { JobOverview } from "@/components/jobs/details/JobOverview";
import { JobStock } from "@/components/jobs/details/JobStock";
import { JobDocuments } from "@/components/jobs/details/JobDocuments";
import { JobCommessaDocuments } from "@/components/jobs/details/JobCommessaDocuments";
import { JobConformita } from "@/components/jobs/details/JobConformita";
import { JobAttendance } from "@/components/jobs/details/JobAttendance";
import { JobCostiSAL } from "@/components/jobs/details/JobCostiSAL";
import { JobEccedenze } from "@/components/jobs/details/JobEccedenze";
import { JobOrdiniDocumenti } from "@/components/jobs/details/JobOrdiniDocumenti";
import { JobFatturazione } from "@/components/jobs/details/JobFatturazione";
import { JobAnalisiCosti } from "@/components/jobs/details/JobAnalisiCosti";
import { JobCronoprogramma } from "@/components/jobs/details/JobCronoprogramma";
import { clientProposalsApi, ClientProposal } from "@/lib/services/client-proposals";

const STATUS_LABEL: Record<string, string> = { active: 'Attiva', completed: 'Completata', suspended: 'Sospesa' };
const statusColor = (st: string) => (st === 'active' ? 'bg-green-600' : st === 'completed' ? 'bg-slate-500' : 'bg-yellow-500');

type TabGroupKey = 'generale' | 'documenti' | 'economico';

const TAB_GROUPS: { key: TabGroupKey; label: string; adminOnly?: boolean; tabs: string[] }[] = [
    { key: 'generale', label: 'Generale', tabs: ['overview', 'cronoprogramma', 'stock', 'attendance', 'eccedenze'] },
    { key: 'documenti', label: 'Documenti', tabs: ['conformita', 'documents', 'commessa-documents', 'ordini'] },
    { key: 'economico', label: 'Economico', adminOnly: true, tabs: ['costi-sal', 'analisi-costi', 'fatturazione'] },
];

function buildMenuGroups(canSeeAll: boolean): SectionMenuGroup[] {
    const icon = "h-4 w-4"
    const groups: SectionMenuGroup[] = [
        {
            key: 'generale', label: 'Generale', items: [
                { key: 'overview', label: 'Dettagli', icon: <Info className={icon} /> },
                { key: 'cronoprogramma', label: 'Cronoprogramma', icon: <GanttChartSquare className={icon} /> },
                { key: 'stock', label: 'Materiali', icon: <Package className={icon} /> },
                { key: 'attendance', label: 'Ore', icon: <Clock className={icon} /> },
                { key: 'eccedenze', label: 'Eccedenze', icon: <Recycle className={`${icon} text-violet-500`} /> },
            ],
        },
        {
            key: 'documenti', label: 'Documenti', items: [
                {
                    key: 'conformita', label: 'Conformità', icon: <ShieldCheck className={`${icon} text-green-600`} />,
                    help: {
                        title: "Documenti Conformità Cantiere",
                        description: "Tipi disponibili per i documenti caricati direttamente sulla commessa.",
                        fetchItems: async () => (await jobConformitaDocumentTypesApi.getAll()).map(t => t.name),
                        emptyText: "Nessun tipo configurato. Vai in Impostazioni > Dati > Documenti Conformità Cantiere per crearne uno.",
                    },
                },
                {
                    key: 'documents', label: 'Documenti Cantiere', icon: <FileText className={icon} />,
                    help: {
                        title: "Documenti Cantiere",
                        description: "Tipi disponibili per i documenti caricati in questa sezione.",
                        fetchItems: async () => (await jobSiteDocumentTypesApi.getAll()).map(t => t.name),
                        emptyText: "Nessun tipo configurato. Vai in Impostazioni > Dati > Documenti Cantiere per crearne uno.",
                    },
                },
                ...(canSeeAll ? [{
                    key: 'commessa-documents', label: 'Documenti Commessa', icon: <Folder className={icon} />,
                    help: {
                        title: "Documenti Commessa",
                        description: "Tipi disponibili per i documenti caricati in questa sezione (condivisi con le proposte).",
                        fetchItems: async () => (await proposalDocumentTypesApi.getAll()).map(t => t.name),
                        emptyText: "Nessun tipo configurato. Vai in Impostazioni > Dati > Documenti Offerte per crearne uno.",
                    },
                }] : []),
                ...(canSeeAll ? [{ key: 'ordini', label: 'Ordini', icon: <ClipboardList className={`${icon} text-orange-500`} /> }] : []),
            ],
        },
    ]
    if (canSeeAll) {
        groups.push({
            key: 'economico', label: 'Economico', items: [
                { key: 'costi-sal', label: 'Costi', icon: <Euro className={icon} /> },
                { key: 'analisi-costi', label: 'Analisi Costi', icon: <BarChart2 className={`${icon} text-emerald-600`} /> },
                { key: 'fatturazione', label: 'Fatturazione', icon: <Receipt className={`${icon} text-teal-600`} /> },
            ],
        })
    }
    return groups
}

function groupOfTab(tab: string): TabGroupKey {
    return TAB_GROUPS.find(g => g.tabs.includes(tab))?.key || 'generale';
}

export default function JobDetailsPage() {
    const { id } = useParams<{ id: string }>();
    const { userRole } = useAuth();
    const [portalOpen, setPortalOpen] = useState(false);
    const [changingStatus, setChangingStatus] = useState(false);
    // ?tab=analisi-costi apre direttamente quella scheda (usato dai link degli avvisi)
    const requestedTab = useSearchParams().get("tab");
    const initialTab = requestedTab && TAB_GROUPS.some(g => g.tabs.includes(requestedTab)) ? requestedTab : "overview";
    const [activeTab, setActiveTab] = useState(initialTab);
    const [activeGroup, setActiveGroup] = useState<TabGroupKey>(groupOfTab(initialTab));
    const [job, setJob] = useState<Job | null>(null);
    const [movements, setMovements] = useState<Movement[]>([]);
    const [totalCost, setTotalCost] = useState(0);
    const [totalHours, setTotalHours] = useState(0);
    const [loading, setLoading] = useState(true);
    const [linkedProposal, setLinkedProposal] = useState<ClientProposal | null>(null);
    // Stesso cantiere: commesse collegate da "Nuovo inizio"
    const [chain, setChain] = useState<{ id: string; code: string; name: string }[]>([]);
    useEffect(() => {
        let cancelled = false;
        jobsApi.getChain(id).then(c => { if (!cancelled) setChain(c); }).catch(console.error);
        return () => { cancelled = true; };
    }, [id]);
    const [downloadingZip, setDownloadingZip] = useState(false);
    const [zipProgress, setZipProgress] = useState<{ done: number; total: number } | null>(null);
    // File già analizzati nella fase iniziale (prima che parta il download vero e proprio)
    const [zipPlanFetched, setZipPlanFetched] = useState(0);

    // Ref for printing
    const printRef = useRef<HTMLDivElement>(null);

    const handleDownloadFullZip = async () => {
        if (!job) return;
        setDownloadingZip(true);
        setZipProgress(null);
        setZipPlanFetched(0);
        try {
            const supabase = createClient();
            const tree = await fetchInternalJobDocumentTree(job.id, supabase);
            const plan = await buildInternalJobZipPlan(tree, supabase, setZipPlanFetched);
            if (plan.entries.length === 0) {
                notify.error("Nessun documento da scaricare per questa commessa");
                return;
            }
            const coverPdfBlob = await buildCoverPdfBlob(
                { code: job.code, name: job.name, description: job.description, startDate: job.startDate, endDate: job.endDate },
                plan.sections
            );
            const skipped = await buildAndDownloadDocumentationZip({
                entries: plan.entries,
                coverPdfBlob,
                coverPdfFileName: "00 - Indice Documentazione.pdf",
                zipFileName: `${job.code}_documentazione_completa.zip`,
                onProgress: (done, total) => setZipProgress({ done, total }),
            });
            if (skipped.length > 0) {
                notify.error(`Zip scaricato, ma ${skipped.length} file non sono stati inclusi (troppo lenti o non disponibili): ${skipped.slice(0, 3).join(", ")}${skipped.length > 3 ? "…" : ""}`);
            }
        } catch (error) {
            console.error("Failed to build documentation zip", error);
            // L'errore e' gestito (toast), quindi Sentry non lo vedrebbe da solo: lo segnaliamo noi
            Sentry.captureException(error, { tags: { area: "job-zip" }, extra: { jobCode: job?.code } });
            notify.error("Errore durante la generazione dello zip");
        } finally {
            setDownloadingZip(false);
            setZipProgress(null);
        }
    };

    // Scheda PDF della commessa: pulsante tolto dalla pagina finché il contenuto non è rivisto
    const handlePrint = async () => {
        if (!job) return;

        // ── Fetch all data needed for the comprehensive PDF ──────────────────
        const [allAttendance, salItems, salCosts, workerCosts] = await Promise.all([
            attendanceApi.getByJobId(id),
            salApi.getByJobId(id),
            salCostsApi.getByJobId(id),
            attendanceApi.getWorkerCostsByJobId(id),
        ]);

        // Landscape A4
        const doc = new jsPDF({ orientation: 'landscape' });
        const PW = 297;
        const ML = 12;
        const CW = PW - ML * 2;
        const HDR_COLOR: [number, number, number] = [30, 58, 95];

        let curY = 14;

        // ── helper ────────────────────────────────────────────────────────────
        const sectionTitle = (title: string) => {
            doc.setFontSize(10);
            doc.setFont("helvetica", "bold");
            doc.setFillColor(...HDR_COLOR);
            doc.rect(ML, curY, CW, 6, 'F');
            doc.setTextColor(255, 255, 255);
            doc.text(title, ML + 2, curY + 4.2);
            doc.setTextColor(0, 0, 0);
            curY += 8;
        };

        const checkPage = (needed = 40) => {
            if (curY + needed > 195) {
                doc.addPage();
                curY = 14;
            }
        };

        // ── 1. HEADER / INFO COMMESSA ─────────────────────────────────────────
        doc.setFontSize(14);
        doc.setFont("helvetica", "bold");
        doc.text("SCHEDA CANTIERE / COMMESSA", PW / 2, curY, { align: "center" });
        curY += 7;

        const statusLabel = job.status === 'active' ? 'In Lavorazione' : job.status === 'completed' ? 'Completata' : 'Sospesa';

        doc.setLineWidth(0.2);
        doc.rect(ML, curY, CW, 26);

        // Left column
        doc.setFontSize(8);
        doc.setFont("helvetica", "bold"); doc.text("Codice:", ML + 2, curY + 6);
        doc.setFont("helvetica", "normal"); doc.text(job.code || "-", ML + 20, curY + 6);

        doc.setFont("helvetica", "bold"); doc.text("Nome:", ML + 2, curY + 12);
        doc.setFont("helvetica", "normal"); doc.text(job.name || "-", ML + 20, curY + 12, { maxWidth: 100 });

        doc.setFont("helvetica", "bold"); doc.text("Cliente:", ML + 2, curY + 20);
        doc.setFont("helvetica", "normal"); doc.text(job.clientName || "-", ML + 20, curY + 20);

        // Middle column
        doc.setFont("helvetica", "bold"); doc.text("Indirizzo:", ML + 130, curY + 6);
        doc.setFont("helvetica", "normal"); doc.text(job.siteAddress || "-", ML + 150, curY + 6, { maxWidth: 60 });

        // Right column
        doc.setFont("helvetica", "bold"); doc.text("Stato:", ML + 215, curY + 6);
        doc.setFont("helvetica", "normal"); doc.text(statusLabel, ML + 228, curY + 6);

        doc.setFont("helvetica", "bold"); doc.text("Inizio:", ML + 215, curY + 12);
        doc.setFont("helvetica", "normal");
        doc.text(job.startDate ? format(new Date(job.startDate), 'dd/MM/yyyy') : "-", ML + 228, curY + 12);

        if (job.description) {
            doc.setFont("helvetica", "italic");
            doc.setFontSize(7);
            doc.text(job.description, ML + 2, curY + 24, { maxWidth: CW - 4 });
        }

        curY += 30;

        // ── 2. MATERIALI ──────────────────────────────────────────────────────
        // Build SAL lookup for movements
        const movSalMap = new Map<string, string>(); // movement.id → salName
        const purSalMap = new Map<string, string>(); // purchaseId → salName
        salItems.forEach(s => {
            if (!s.itemId) return;
            if (s.itemType === 'movement') movSalMap.set(s.itemId, s.salName || '');
            if (s.itemType === 'purchase') purSalMap.set(s.itemId, s.salName || '');
        });

        const matRows = movements
            .filter(m => m.type === 'exit' || m.type === 'purchase' || m.type === 'entry')
            .map(m => {
                const typeLabel = m.type === 'purchase' ? 'Acquisto' : m.type === 'exit' ? 'Uscita' : 'Rientro';
                const salName = m.type === 'purchase'
                    ? (m.purchaseId ? purSalMap.get(m.purchaseId) || '-' : '-')
                    : (movSalMap.get(m.id) || '-');
                const unitPrice = m.itemPrice ?? 0;
                const amount = m.type !== 'entry' && unitPrice > 0
                    ? `€ ${(unitPrice * Math.abs(m.quantity)).toLocaleString('it-IT', { minimumFractionDigits: 2 , useGrouping: true})}`
                    : '-';
                const desc = m.itemModel ? `${m.itemName || ''} (${m.itemModel})` : (m.itemName || '-');
                const purDate = m.purchaseDate
                    ? format(new Date(m.purchaseDate.split('T')[0] + 'T00:00:00'), 'dd/MM/yy')
                    : '-';
                return [
                    m.date ? format(new Date(m.date.split('T')[0] + 'T00:00:00'), 'dd/MM/yy') : '-',
                    typeLabel,
                    m.purchaseNumber ? `DDT ${m.purchaseNumber}` : '-',
                    purDate,
                    m.supplierName || '-',
                    desc,
                    `${Math.abs(m.quantity)} ${m.itemUnit || ''}`.trim(),
                    amount,
                    salName,
                ];
            });

        checkPage(50);
        sectionTitle(`MATERIALI  (totale acquisti: € ${totalCost.toLocaleString('it-IT', { minimumFractionDigits: 2 , useGrouping: true})})`);

        autoTable(doc, {
            startY: curY,
            head: [['Data mov.', 'Tipo', 'Acquisto', 'Data acq.', 'Fornitore', 'Articolo', 'Q.tà', 'Importo', 'SAL']],
            body: matRows,
            foot: [['', '', '', '', '', 'TOTALE MATERIALI', '', `€ ${totalCost.toLocaleString('it-IT', { minimumFractionDigits: 2 , useGrouping: true})}`, '']],
            theme: 'grid',
            styles: { fontSize: 6.5, cellPadding: 1.2 },
            headStyles: { fillColor: HDR_COLOR, textColor: 255, fontStyle: 'bold' },
            footStyles: { fillColor: HDR_COLOR, textColor: 255, fontStyle: 'bold' },
            columnStyles: {
                0: { cellWidth: 18 },
                1: { cellWidth: 16 },
                2: { cellWidth: 22 },
                3: { cellWidth: 18 },
                4: { cellWidth: 38 },
                5: { cellWidth: 'auto' },
                6: { cellWidth: 18 },
                7: { cellWidth: 28, halign: 'right' },
                8: { cellWidth: 22 },
            },
            margin: { left: ML, right: ML },
        });
        curY = (doc as any).lastAutoTable.finalY + 6;

        // ── 3. ORE OPERAI ─────────────────────────────────────────────────────
        // Build SAL coverage: workerId_date → salName(s)
        const attSalMap = new Map<string, string>();
        salItems
            .filter(s => s.itemType === 'worker_hours' && s.workerHoursData)
            .forEach(s => {
                s.workerHoursData!.workers.forEach(w => {
                    w.days.forEach(d => {
                        if (d.normalHours > 0 || d.transferHours > 0) {
                            const key = `${w.workerId}_${d.date}`;
                            const prev = attSalMap.get(key);
                            attSalMap.set(key, prev ? `${prev},${s.salName || ''}` : (s.salName || ''));
                        }
                    });
                });
            });

        // Group attendance by worker
        const workerDayMap = new Map<string, {
            name: string;
            days: Map<string, { normal: number; transfer: number }>;
        }>();
        allAttendance.forEach(a => {
            if (!workerDayMap.has(a.workerId)) {
                workerDayMap.set(a.workerId, { name: a.workerName || a.workerId, days: new Map() });
            }
            const we = workerDayMap.get(a.workerId)!;
            if (!we.days.has(a.date)) we.days.set(a.date, { normal: 0, transfer: 0 });
            const de = we.days.get(a.date)!;
            if (a.status === 'transfer') de.transfer += a.hours;
            else de.normal += a.hours;
        });

        const allDates = [...new Set(allAttendance.map(a => a.date))].sort();
        const allWorkers = [...workerDayMap.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name));

        // ── 3a. CROSS-TABLE (dates × workers) ─────────────────────────────────
        // Each worker column gets a short first-name label
        const workerShortNames = allWorkers.map(([, w]) => w.name.trim());

        const crossHead = ['Data', ...workerShortNames];
        const crossBody = allDates.map(dateStr => {
            const label = format(new Date(dateStr + 'T00:00:00'), 'EE dd/MM', { locale: it });
            const row: string[] = [label];
            allWorkers.forEach(([wid, w]) => {
                const day = w.days.get(dateStr);
                if (!day || (day.normal === 0 && day.transfer === 0)) {
                    row.push('');
                } else {
                    const parts: string[] = [];
                    if (day.normal > 0) parts.push(`${day.normal}`);
                    if (day.transfer > 0) parts.push(`${day.transfer}T`);
                    const sal = attSalMap.get(`${wid}_${dateStr}`);
                    if (sal) parts.push(`[${sal}]`);
                    row.push(parts.join(' '));
                }
            });
            return row;
        });

        checkPage(50);
        doc.addPage();
        curY = 14;
        sectionTitle('ORE OPERAI — Presenze giornaliere');

        // Dynamic column width: date col fixed, rest split evenly
        const dateColW = 22;
        const remainW = CW - dateColW;
        const workerColW = allWorkers.length > 0 ? Math.max(14, Math.floor(remainW / allWorkers.length)) : 20;

        const crossColStyles: Record<number, any> = { 0: { cellWidth: dateColW } };
        allWorkers.forEach((_, i) => { crossColStyles[i + 1] = { cellWidth: workerColW, halign: 'center' }; });

        autoTable(doc, {
            startY: curY,
            head: [crossHead],
            body: crossBody,
            theme: 'grid',
            styles: { fontSize: 6, cellPadding: 0.8 },
            headStyles: { fillColor: HDR_COLOR, textColor: 255, fontStyle: 'bold', fontSize: 6 },
            columnStyles: crossColStyles,
            margin: { left: ML, right: ML },
        });
        curY = (doc as any).lastAutoTable.finalY + 6;

        // ── 3b. SUMMARY PER WORKER (costs) ────────────────────────────────────
        checkPage(40);
        const wCostRows = workerCosts.rows.map(r => [
            r.workerName,
            `${r.normalHours}h`,
            `${r.transferHours}h`,
            `€ ${r.normalCost.toLocaleString('it-IT', { minimumFractionDigits: 2 , useGrouping: true})}`,
            `€ ${r.trasfertaCost.toLocaleString('it-IT', { minimumFractionDigits: 2 , useGrouping: true})}`,
            `€ ${r.total.toLocaleString('it-IT', { minimumFractionDigits: 2 , useGrouping: true})}`,
        ]);

        autoTable(doc, {
            startY: curY,
            head: [['Operaio', 'Ore norm.', 'Ore trasf.', 'Costo normale', 'Costo trasferta', 'Totale operaio']],
            body: wCostRows,
            foot: [['TOTALE ORE OPERAI', `${totalHours}h`, '', '', '', `€ ${workerCosts.totalCost.toLocaleString('it-IT', { minimumFractionDigits: 2 , useGrouping: true})}`]],
            theme: 'grid',
            styles: { fontSize: 7, cellPadding: 1.5 },
            headStyles: { fillColor: HDR_COLOR, textColor: 255, fontStyle: 'bold' },
            footStyles: { fillColor: HDR_COLOR, textColor: 255, fontStyle: 'bold' },
            columnStyles: {
                0: { cellWidth: 60 },
                1: { cellWidth: 22, halign: 'right' },
                2: { cellWidth: 22, halign: 'right' },
                3: { cellWidth: 36, halign: 'right' },
                4: { cellWidth: 36, halign: 'right' },
                5: { cellWidth: 36, halign: 'right' },
            },
            margin: { left: ML, right: ML },
        });
        curY = (doc as any).lastAutoTable.finalY + 6;

        // ── 4. ALTRI COSTI ────────────────────────────────────────────────────
        const altriTotal = salCosts.reduce((s, c) => s + c.amount, 0);

        checkPage(30);
        sectionTitle('ALTRI COSTI');

        if (salCosts.length === 0) {
            doc.setFontSize(7);
            doc.setFont("helvetica", "italic");
            doc.text("Nessun altro costo registrato.", ML + 2, curY + 4);
            curY += 10;
        } else {
            const altriRows = salCosts.map(c => [
                c.description,
                c.salName || '-',
                `€ ${c.amount.toLocaleString('it-IT', { minimumFractionDigits: 2 , useGrouping: true})}`,
            ]);

            autoTable(doc, {
                startY: curY,
                head: [['Descrizione', 'SAL', 'Importo']],
                body: altriRows,
                foot: [['TOTALE ALTRI COSTI', '', `€ ${altriTotal.toLocaleString('it-IT', { minimumFractionDigits: 2 , useGrouping: true})}`]],
                theme: 'grid',
                styles: { fontSize: 7, cellPadding: 1.5 },
                headStyles: { fillColor: HDR_COLOR, textColor: 255, fontStyle: 'bold' },
                footStyles: { fillColor: HDR_COLOR, textColor: 255, fontStyle: 'bold' },
                columnStyles: {
                    0: { cellWidth: 'auto' },
                    1: { cellWidth: 40 },
                    2: { cellWidth: 45, halign: 'right' },
                },
                margin: { left: ML, right: ML },
            });
            curY = (doc as any).lastAutoTable.finalY + 6;
        }

        // ── 5. TOTALE RIEPILOGATIVO ───────────────────────────────────────────
        const grandTotal = totalCost + workerCosts.totalCost + altriTotal;

        checkPage(40);
        sectionTitle('RIEPILOGO TOTALE COMMESSA');

        autoTable(doc, {
            startY: curY,
            body: [
                ['Materiali (acquisti diretti)',    `€ ${totalCost.toLocaleString('it-IT', { minimumFractionDigits: 2 , useGrouping: true})}`],
                ['Ore Operai (costo manodopera)',   `€ ${workerCosts.totalCost.toLocaleString('it-IT', { minimumFractionDigits: 2 , useGrouping: true})}`],
                ['Altri Costi',                     `€ ${altriTotal.toLocaleString('it-IT', { minimumFractionDigits: 2 , useGrouping: true})}`],
            ],
            foot: [['TOTALE GENERALE', `€ ${grandTotal.toLocaleString('it-IT', { minimumFractionDigits: 2 , useGrouping: true})}`]],
            theme: 'grid',
            styles: { fontSize: 8, cellPadding: 2 },
            footStyles: { fillColor: HDR_COLOR, textColor: 255, fontStyle: 'bold', fontSize: 9 },
            columnStyles: {
                0: { cellWidth: 100 },
                1: { cellWidth: 50, halign: 'right' },
            },
            margin: { left: ML, right: ML },
        });

        // ── Footer on all pages ───────────────────────────────────────────────
        const totalPages = (doc as any).internal.getNumberOfPages();
        for (let i = 1; i <= totalPages; i++) {
            doc.setPage(i);
            doc.setFontSize(6.5);
            doc.setFont("helvetica", "normal");
            doc.setTextColor(120, 120, 120);
            doc.text(
                `Generato il ${format(new Date(), 'dd/MM/yyyy HH:mm')}  —  Pagina ${i} di ${totalPages}`,
                ML, 205
            );
            doc.text(`Commessa ${job.code} — ${job.name || ''}`, PW - ML, 205, { align: 'right' });
            doc.setTextColor(0, 0, 0);
        }

        const pdfSlug = [job.code, job.name]
            .filter(Boolean)
            .join('_')
            .replace(/[^a-zA-Z0-9_\-àáèéìíòóùú]/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_|_$/g, '')
            .slice(0, 50);
        doc.save(`Scheda_${pdfSlug}.pdf`);
    };

    const loadData = async () => {
        if (!id) return;
        try {
            setLoading(true);
            // Parallel fetch: Job Details, Movements (for tabs), Cost and Hours
            const [jobData, movementsData, costData, hoursData] = await Promise.all([
                jobsApi.getById(id),
                movementsApi.getByJobId(id),
                jobsApi.getCost(id),
                attendanceApi.getTotalHoursByJobId(id)
            ]);
            setJob(jobData);
            setMovements(movementsData);
            setTotalCost(costData);
            setTotalHours(hoursData);
            // Cerca proposta collegata (se creata da conversione)
            clientProposalsApi.getByConvertedJobId(id)
                .then(p => setLinkedProposal(p))
                .catch(e => console.error("getByConvertedJobId error:", e));
        } catch (error) {
            console.error("Error loading job details:", error);
            notify.error("Errore nel caricamento dei dettagli della commessa");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [id]);

    // Cambio di stato dal badge in alto. Come nella modifica: se diventa "completata" la fine cantiere e' oggi e si propone il portale ospiti.
    const handleStatusChange = async (status: Job['status']) => {
        if (!job || status === job.status) return;
        try {
            setChangingStatus(true);
            const becomesCompleted = status === 'completed';
            const d = new Date();
            const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            await jobsApi.update(job.id, becomesCompleted ? { status, endDate: today } : { status });
            if (becomesCompleted) setPortalOpen(true);
            await loadData();
        } catch {
            notify.error("Errore durante il cambio di stato");
        } finally {
            setChangingStatus(false);
        }
    };

    if (loading) {
        return (
            <DashboardLayout>
                <div className="flex justify-center items-center h-64">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                </div>
            </DashboardLayout>
        );
    }

    if (!job) {
        return (
            <DashboardLayout>
                <div className="text-center py-10">
                    <h2 className="text-xl font-bold text-slate-700">Commessa non trovata</h2>
                    <Link href="/jobs" className="text-blue-600 hover:underline mt-2 inline-block">
                        Torna alla lista
                    </Link>
                </div>
            </DashboardLayout>
        );
    }

    return (
        <DashboardLayout>
            <div className="max-w-[1700px] mx-auto space-y-6 pb-20 print:p-0 print:max-w-none overflow-x-hidden">

                {/* Intestazione con il nome della commessa. La striscia scura con tipo e stato sta solo nei Dettagli: le altre pagine hanno la loro */}
                <div className="print:hidden">
                    <div className="mb-3 flex items-center justify-between gap-2">
                        <Link href="/jobs">
                            <Button variant="ghost" size="sm" className="text-slate-500 hover:text-slate-900 px-2 md:px-4">
                                <ArrowLeft className="h-4 w-4 mr-1 md:mr-2" />
                                <span className="md:hidden">Commesse</span><span className="hidden md:inline">Torna alle Commesse</span>
                            </Button>
                        </Link>
                        <h1 className="min-w-0 flex-1 truncate px-2 text-center text-sm font-semibold text-slate-800 dark:text-slate-100 md:text-lg">
                            {job.name}
                        </h1>
                        <span className="w-9 md:w-40" aria-hidden />
                    </div>
                </div>

                {/* Printable Area */}
                <div ref={printRef}>
                    <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
                        {/* Menu delle pagine | codice commessa | menu delle azioni */}
                        <div className="print:hidden flex items-center justify-between gap-2">
                            <JobSectionMenu
                                groups={buildMenuGroups(userRole === 'admin' || userRole === 'operativo')}
                                activeKey={activeTab}
                                onSelect={(group, tab) => { setActiveGroup(group as TabGroupKey); setActiveTab(tab); }}
                            />
                            <div className="min-w-0 flex-1 truncate text-center text-xs text-slate-500 dark:text-slate-400 md:text-sm">
                                <span className="font-mono">#{job.code}</span>
                                <span className="hidden md:inline"> • Creata il {new Date(job.createdAt || new Date()).toLocaleDateString()}</span>
                            </div>
                            <JobActionsMenu
                                job={job}
                                onJobUpdated={loadData}
                                onDownloadDocumentation={handleDownloadFullZip}
                                downloading={downloadingZip}
                                downloadLabel={zipProgress
                                    ? zipProgress.done >= zipProgress.total
                                        ? "Comprimo lo zip..."
                                        : `File ${zipProgress.done}/${zipProgress.total}...`
                                    : zipPlanFetched > 0
                                        ? `Analizzo i documenti (${zipPlanFetched})...`
                                        : null}
                            />
                        </div>

                        <TabsContent value="overview" className="space-y-6 focus-visible:outline-none">
                            <div className="print:hidden">
                    <NotchTabs title="Dettagli">
                        <NotchActions>
                            {chain.length > 1 && (
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <button type="button" title="Passa a un'altra commessa dello stesso cantiere" className="hidden h-7 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-medium normal-case tracking-normal text-white outline-none transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-blue-400 md:inline-flex">
                                            <Link2 className="h-3.5 w-3.5 text-slate-300" />
                                            <span><span className="text-slate-300">Stesso cantiere: </span>{chain.length} commesse</span>
                                            <ChevronDown className="h-3 w-3 text-slate-300" />
                                        </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-72">
                                        {chain.map(c => (
                                            <DropdownMenuItem key={c.id} asChild>
                                                <Link href={`/jobs/${c.id}`} className="flex items-center gap-2">
                                                    <span className="font-mono text-xs font-semibold">{c.code}</span>
                                                    <span className="min-w-0 flex-1 truncate text-xs text-slate-500">{c.name}</span>
                                                    {c.id === job.id && <Check className="h-4 w-4 text-blue-600" />}
                                                </Link>
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            )}
                            {linkedProposal && (userRole === 'admin' || userRole === 'operativo') && (
                                <Link
                                    href={`/clients/${linkedProposal.clientId}/proposals/${linkedProposal.id}`}
                                    title={`Creata dalla proposta: ${linkedProposal.title}`}
                                    className="hidden h-7 max-w-[15rem] items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-medium normal-case tracking-normal text-white transition-colors hover:bg-white/20 lg:inline-flex"
                                >
                                    <FileText className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                                    <span className="truncate"><span className="text-slate-300">Da proposta: </span>{linkedProposal.title}</span>
                                    <ArrowUpRight className="h-3 w-3 shrink-0 text-slate-300" />
                                </Link>
                            )}
                            <Badge className={`shrink-0 text-xs ${JOB_CATEGORY_BADGE_COLORS[job.category]}`}>
                                {JOB_CATEGORY_LABELS[job.category]}
                            </Badge>
                            {(userRole === 'admin' || userRole === 'operativo') ? (
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <button type="button" disabled={changingStatus} title="Cambia stato" className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:opacity-60">
                                            <Badge className={`cursor-pointer gap-1 text-xs ${statusColor(job.status)}`}>
                                                {STATUS_LABEL[job.status] ?? job.status}
                                                {changingStatus ? <Loader2 className="h-3 w-3 animate-spin" /> : <ChevronDown className="h-3 w-3" />}
                                            </Badge>
                                        </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        {(['active', 'suspended', 'completed'] as const).map(st => (
                                            <DropdownMenuItem key={st} onClick={() => handleStatusChange(st)} className={job.status === st ? 'font-semibold' : ''}>
                                                <span className={`mr-2 inline-block h-2 w-2 rounded-full ${statusColor(st)}`} />
                                                {STATUS_LABEL[st]}
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            ) : (
                                <Badge className={`shrink-0 text-xs ${statusColor(job.status)}`}>{STATUS_LABEL[job.status] ?? job.status}</Badge>
                            )}
                        </NotchActions>
                    </NotchTabs>
                            </div>
                            <JobOverview job={job} totalCost={totalCost} totalHours={totalHours} onJobUpdated={loadData} />
                        </TabsContent>

                        <TabsContent value="cronoprogramma" className="space-y-6 focus-visible:outline-none">
                            <JobCronoprogramma jobId={job.id} job={job} />
                        </TabsContent>

                        <TabsContent value="stock" className="space-y-6 focus-visible:outline-none">
                            <JobStock movements={movements} jobId={job.id} />
                        </TabsContent>

                        <TabsContent value="conformita" className="space-y-6 focus-visible:outline-none">
                            <JobConformita jobId={job.id} jobLabel={`${job.code} ${job.name}`} jobName={job.name} />
                        </TabsContent>

                        <TabsContent value="documents" className="space-y-6 focus-visible:outline-none">
                            <JobDocuments jobId={job.id} jobLabel={`${job.code} ${job.name}`} />
                        </TabsContent>

                        {(userRole === 'admin' || userRole === 'operativo') && (
                            <TabsContent value="commessa-documents" className="space-y-6 focus-visible:outline-none">
                                <JobCommessaDocuments jobId={job.id} jobLabel={`${job.code} ${job.name}`} />
                            </TabsContent>
                        )}

                        <TabsContent value="attendance" className="space-y-6 focus-visible:outline-none">
                            <JobAttendance jobId={job.id} />
                        </TabsContent>

                        <TabsContent value="costi-sal" className="space-y-6 focus-visible:outline-none">
                            <JobCostiSAL jobId={job.id} jobCode={job.code} jobName={job.name} materialCost={totalCost} movements={movements} />
                        </TabsContent>

                        {(userRole === 'admin' || userRole === 'operativo') && (
                            <TabsContent value="analisi-costi" className="space-y-6 focus-visible:outline-none">
                                <JobAnalisiCosti jobId={job.id} jobLabel={`${job.code} ${job.name}`} movements={movements} />
                            </TabsContent>
                        )}

                        <TabsContent value="eccedenze" className="space-y-6 focus-visible:outline-none">
                            <JobEccedenze jobId={job.id} />
                        </TabsContent>

                        <TabsContent value="ordini" className="space-y-6 focus-visible:outline-none">
                            <JobOrdiniDocumenti jobId={job.id} jobCode={job.code} jobLabel={`${job.code} ${job.name}`} />
                        </TabsContent>

                        {(userRole === 'admin' || userRole === 'operativo') && (
                            <TabsContent value="fatturazione" className="space-y-6 focus-visible:outline-none">
                                <JobFatturazione jobId={job.id} job={job} onJobUpdated={loadData} />
                            </TabsContent>
                        )}
                    </Tabs>
                </div>
            </div>
            <JobPortalDialog jobId={job.id} open={portalOpen} onOpenChange={setPortalOpen} reason="completed" />
        </DashboardLayout>
    );
}
