import { format } from 'date-fns';
import { corpoCosts, corpoSqm, documentTotals, economiaCalc, fmtEur, fmtNum, type WorkDocument, type WorkLine } from './calc';

export interface WorkExportDoc { doc: WorkDocument; lines: WorkLine[] }

const clean = (s: string) => (s || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();

/** Nome file: un documento -> il suo titolo; piu' documenti -> «Lavorazioni ed economie - commessa». */
export function workFileName(docs: WorkExportDoc[], jobLabel: string, ext: 'pdf' | 'xlsx'): string {
    const day = format(new Date(), 'yyyyMMdd');
    if (docs.length === 1) return `${clean(jobLabel).slice(0, 40)} - ${clean(docs[0].doc.name).slice(0, 80)}.${ext}`.replace(/^ - /, '');
    return `Lavorazioni ed economie - ${clean(jobLabel).slice(0, 40)} - ${day}.${ext}`;
}

const corpoRows = (lines: WorkLine[]) => lines.filter(l => l.kind === 'corpo').map(l => {
    const c = corpoCosts(l);
    const hasBH = l.base != null && l.height != null;
    return { l, hasBH, sqm: corpoSqm(l), unit: c.unit, total: c.total };
});
const economiaRows = (lines: WorkLine[]) => lines.filter(l => l.kind === 'economia').map(l => ({ l, ...economiaCalc(l) }));

// ── PDF ──────────────────────────────────────────────────────────────────────
export async function buildWorkPdf(docs: WorkExportDoc[], jobLabel: string): Promise<{ blob: Blob; filename: string }> {
    const { default: jsPDF } = await import('jspdf');
    const { default: autoTable } = await import('jspdf-autotable');
    const pdf = new jsPDF({ orientation: 'landscape' });
    const W = pdf.internal.pageSize.width;
    const margin = 10;
    const head = { fillColor: [245, 245, 245] as [number, number, number], textColor: 0, fontStyle: 'bold' as const, fontSize: 8 };
    const right = { halign: 'right' as const };
    const grand = { corpo: 0, economia: 0, total: 0 };

    docs.forEach((d, i) => {
        if (i > 0) pdf.addPage();
        pdf.setFont('helvetica', 'bold'); pdf.setFontSize(14); pdf.setTextColor(30);
        pdf.text('LAVORAZIONI ED ECONOMIE', margin, 14);
        pdf.setFontSize(10); pdf.setFont('helvetica', 'normal');
        pdf.text(`${d.doc.name}`, margin, 20);
        pdf.setFontSize(8); pdf.setTextColor(90);
        pdf.text(`Commessa: ${jobLabel}  ·  Data: ${format(new Date(d.doc.createdAt), 'dd/MM/yyyy')}`, margin, 25);
        let y = 30;

        const corpo = corpoRows(d.lines);
        const eco = economiaRows(d.lines);
        const t = documentTotals(d.lines);
        pdf.setTextColor(30);
        if (corpo.length > 0) {
            pdf.setFont('helvetica', 'bold'); pdf.setFontSize(9);
            pdf.text('Lavorazioni a corpo', margin, y + 3);
            autoTable(pdf, {
                startY: y + 5, margin: { left: margin, right: margin }, styles: { fontSize: 8 }, headStyles: head,
                head: [['Descrizione', 'Base (m)', 'Altezza (m)', 'mq', 'Quantità', 'Costo unitario (€)', 'Costo totale (€)']],
                body: corpo.map(r => [r.l.description, r.hasBH ? fmtNum(r.l.base) : '', r.hasBH ? fmtNum(r.l.height) : '', fmtNum(r.sqm), fmtNum(r.l.quantity), fmtEur(r.unit), fmtEur(r.total)]),
                columnStyles: { 1: right, 2: right, 3: right, 4: right, 5: right, 6: right },
            });
            y = (pdf as any).lastAutoTable.finalY + 2;
            pdf.setFontSize(9); pdf.text(`Totale a corpo: € ${fmtEur(t.corpo)}`, W - margin, y + 4, { align: 'right' });
            y += 10;
        }
        if (eco.length > 0) {
            pdf.setFont('helvetica', 'bold'); pdf.setFontSize(9);
            pdf.text('Lavorazioni in economia', margin, y + 3);
            autoTable(pdf, {
                startY: y + 5, margin: { left: margin, right: margin }, styles: { fontSize: 8 }, headStyles: head,
                head: [['Descrizione', 'Ore per persona', 'Persone', 'Ore totali', 'Costo orario (€)', 'Costo totale (€)']],
                body: eco.map(r => [r.l.description, fmtNum(r.l.hoursEach), fmtNum(r.l.persons), fmtNum(r.totalHours), fmtEur(r.l.hourlyRate), fmtEur(r.total)]),
                columnStyles: { 1: right, 2: right, 3: right, 4: right, 5: right },
            });
            y = (pdf as any).lastAutoTable.finalY + 2;
            pdf.setFontSize(9); pdf.text(`Totale in economia: ${fmtNum(t.economiaHours)} ore  ·  € ${fmtEur(t.economia)}`, W - margin, y + 4, { align: 'right' });
            y += 10;
        }
        if (corpo.length === 0 && eco.length === 0) { pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.text('Nessuna riga.', margin, y + 3); y += 10; }
        if (corpo.length > 0 && eco.length > 0) { pdf.setFont('helvetica', 'bold'); pdf.setFontSize(11); pdf.text(`TOTALE DOCUMENTO: € ${fmtEur(t.total)}`, W - margin, y + 4, { align: 'right' }); }
        grand.corpo += t.corpo; grand.economia += t.economia; grand.total += t.total;
    });

    if (docs.length > 1) {
        pdf.addPage();
        pdf.setFont('helvetica', 'bold'); pdf.setFontSize(14); pdf.text('RIEPILOGO DOCUMENTI', margin, 14);
        autoTable(pdf, {
            startY: 20, margin: { left: margin, right: margin }, styles: { fontSize: 9 }, headStyles: head,
            head: [['Documento', 'A corpo (€)', 'In economia (€)', 'Totale (€)']],
            body: docs.map(d => { const t = documentTotals(d.lines); return [d.doc.name, fmtEur(t.corpo), fmtEur(t.economia), fmtEur(t.total)]; }),
            foot: [['TOTALE', fmtEur(grand.corpo), fmtEur(grand.economia), fmtEur(grand.total)]],
            footStyles: { fillColor: [235, 240, 250], textColor: 0, fontStyle: 'bold' },
            columnStyles: { 1: right, 2: right, 3: right },
        });
    }
    return { blob: pdf.output('blob') as Blob, filename: workFileName(docs, jobLabel, 'pdf') };
}

export async function downloadWorkPdf(docs: WorkExportDoc[], jobLabel: string) {
    const { saveBlob } = await import('@/lib/document-actions');
    const { blob, filename } = await buildWorkPdf(docs, jobLabel);
    saveBlob(blob, filename);
}
export async function printWorkPdf(docs: WorkExportDoc[], jobLabel: string) {
    const { printPdfBlob } = await import('@/lib/document-actions');
    const { blob } = await buildWorkPdf(docs, jobLabel);
    await printPdfBlob(blob);
}

// ── Excel: tutti i documenti in un unico foglio (uno sotto l'altro) ──────────────
export async function downloadWorkExcel(docs: WorkExportDoc[], jobLabel: string) {
    const xlsxModule = await import('xlsx-js-style');
    const XLSX = 'utils' in xlsxModule ? xlsxModule : (xlsxModule as unknown as { default: typeof xlsxModule }).default;
    const EUR = '#,##0.00', NUM = '#,##0.##';
    const bold = { font: { bold: true } };
    const hdr = { font: { bold: true }, fill: { patternType: 'solid', fgColor: { rgb: 'FFF5F5F5' } }, alignment: { wrapText: true, vertical: 'center' } };
    const title = { font: { bold: true, sz: 13 } };
    const c = (v: string | number | null, s: object = {}, z?: string): any => v === null || v === '' ? { v: '', t: 's', s } : { v, t: typeof v === 'number' ? 'n' : 's', s, ...(z ? { z } : {}) };

    const aoa: any[][] = [];
    aoa.push([c(`Lavorazioni ed economie - ${jobLabel}`, title)]);
    aoa.push([c(`Stampato il ${format(new Date(), 'dd/MM/yyyy')}`)]);
    let grand = 0;
    for (const d of docs) {
        aoa.push([]);
        aoa.push([c(d.doc.name, title)]);
        aoa.push([c(`Data: ${format(new Date(d.doc.createdAt), 'dd/MM/yyyy')}`)]);
        const corpo = corpoRows(d.lines), eco = economiaRows(d.lines);
        const t = documentTotals(d.lines);
        if (corpo.length > 0) {
            aoa.push([c('A corpo', bold)]);
            aoa.push(['Descrizione', 'Base (m)', 'Altezza (m)', 'mq', 'Quantità', 'Costo unitario (€)', 'Costo totale (€)'].map(h => c(h, hdr)));
            for (const r of corpo) aoa.push([c(r.l.description), c(r.hasBH ? r.l.base : null, {}, NUM), c(r.hasBH ? r.l.height : null, {}, NUM), c(r.sqm, {}, NUM), c(r.l.quantity, {}, NUM), c(r.unit, {}, EUR), c(r.total, {}, EUR)]);
            aoa.push([c('Totale a corpo', bold), c(null), c(null), c(null), c(null), c(null), c(t.corpo, bold, EUR)]);
        }
        if (corpo.length > 0 && eco.length > 0) aoa.push([]);
        if (eco.length > 0) {
            aoa.push([c('In economia', bold)]);
            aoa.push(['Descrizione', 'Ore per persona', 'Persone', 'Ore totali', 'Costo orario (€)', 'Costo totale (€)'].map(h => c(h, hdr)));
            for (const r of eco) aoa.push([c(r.l.description), c(r.l.hoursEach, {}, NUM), c(r.l.persons, {}, NUM), c(r.totalHours, {}, NUM), c(r.l.hourlyRate, {}, EUR), c(r.total, {}, EUR)]);
            aoa.push([c('Totale in economia', bold), c(null), c(null), c(t.economiaHours, bold, NUM), c(null), c(t.economia, bold, EUR)]);
        }
        if (corpo.length > 0 && eco.length > 0) aoa.push([c('TOTALE DOCUMENTO', bold), c(null), c(null), c(null), c(null), c(t.total, bold, EUR)]);
        grand += t.total;
    }
    if (docs.length > 1) { aoa.push([]); aoa.push([c('TOTALE TUTTI I DOCUMENTI', bold), c(null), c(null), c(null), c(null), c(Math.round(grand * 100) / 100, bold, EUR)]); }

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 50 }, { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 18 }, { wch: 18 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Lavorazioni ed economie');
    XLSX.writeFile(wb, workFileName(docs, jobLabel, 'xlsx'));
}
