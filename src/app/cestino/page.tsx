"use client";

import { notify } from "@/lib/notify";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RowActionsButton } from "@/components/ui/row-actions";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FloatingAddButton } from "@/components/ui/floating-add-button";
import { NotchTabs, NotchHelp } from "@/components/ui/notch-tabs";
import {
  Trash2, RotateCcw, Loader2, ShoppingCart, Receipt, ClipboardList,
  Users, Building2, Package, Briefcase, HardHat, Flame, X
} from "lucide-react";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { useEffect, useState, useCallback, Suspense } from "react";
import { useAuth } from "@/components/auth-provider";
import { purchasesApi } from "@/lib/services/purchases";
import { invoicesApi } from "@/lib/services/invoices";
import { loadNotesService } from "@/lib/services/load-notes";
import { clientsApi } from "@/lib/services/clients";
import { suppliersApi } from "@/lib/services/suppliers";
import { inventoryApi } from "@/lib/services/inventory";
import { jobsApi } from "@/lib/services/jobs";
import { workersApi } from "@/lib/services/workers";
import { clientProposalsApi } from "@/lib/services/client-proposals";
import { guestSitesApi } from "@/lib/services/guest-sites";
import { FileText } from "lucide-react";

function daysUntilDeletion(deletedAt: string): number {
  const deletedDate = new Date(deletedAt);
  const expiresAt = new Date(deletedDate.getTime() + 30 * 24 * 60 * 60 * 1000);
  const diffMs = expiresAt.getTime() - Date.now();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("it-IT", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
  });
}

interface TrashItem {
  id: string;
  label: string;
  sublabel?: string;
  deletedAt: string;
  deletedByName?: string | null;
}

interface TrashRow extends TrashItem {
  section: SectionKey;
}

interface TrashTableProps {
  rows: TrashRow[];
  loading: boolean;
  onRestore: (section: SectionKey, id: string) => Promise<void>;
  onHardDelete: (section: SectionKey, id: string) => Promise<void>;
}

// Una sola tabella per tutti i tipi: la colonna «Tipo» prende il posto delle vecchie schede
function TrashTable({ rows, loading, onRestore, onHardDelete }: TrashTableProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<TrashRow | null>(null);

  const handleRestore = async (row: TrashRow) => {
    setBusy(row.section + row.id);
    try {
      await onRestore(row.section, row.id);
    } finally {
      setBusy(null);
    }
  };

  const handleHardDelete = async () => {
    if (!confirm) return;
    const row = confirm;
    setBusy(row.section + row.id);
    setConfirm(null);
    try {
      await onHardDelete(row.section, row.id);
    } finally {
      setBusy(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        <span className="ml-2 text-slate-500">Caricamento cestino...</span>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="text-center py-16 text-slate-400">
        <Trash2 className="h-10 w-10 mx-auto mb-3 opacity-20" />
        <p className="text-sm">Il cestino è vuoto</p>
      </div>
    );
  }

  const head = "text-xs font-semibold uppercase tracking-wide text-slate-600";
  return (
    <div>
      {/* Schede: telefono */}
      <div className="space-y-3 md:hidden">
        {rows.map((row) => {
          const days = daysUntilDeletion(row.deletedAt);
          const Icon = SECTION_ICONS[row.section];
          const working = busy === row.section + row.id;
          return (
            <div key={row.section + row.id} className="rounded-xl border bg-card p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-muted dark:text-slate-200">
                  <Icon className="h-3.5 w-3.5" />
                  {SINGULAR_LABELS[row.section]}
                </span>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><RowActionsButton disabled={working} /></DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuItem onClick={() => handleRestore(row)} className="gap-2"><RotateCcw className="h-4 w-4" />Ripristina</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setConfirm(row)} className="gap-2 text-red-600 focus:text-red-600"><X className="h-4 w-4" />Elimina definitivamente</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <p className="mt-2 break-words text-sm font-semibold text-slate-800 dark:text-slate-200">{row.label}</p>
              {row.sublabel && <p className="break-words text-xs text-slate-500 dark:text-slate-400">{row.sublabel}</p>}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t pt-3 text-xs text-slate-500">
                <span>Eliminato {formatDate(row.deletedAt)}{row.deletedByName ? ` da ${row.deletedByName}` : ""}</span>
                <Badge variant={days <= 3 ? "destructive" : days <= 7 ? "secondary" : "outline"} className="text-xs">
                  {days === 0 ? "Scaduto: da eliminare" : `${days} giorni`}
                </Badge>
              </div>
            </div>
          );
        })}
      </div>

    <div className="hidden overflow-hidden rounded-xl border bg-card shadow-sm md:block">
      <Table className="table-fixed border-collapse [&_td]:px-2 [&_th]:px-2">
        <TableHeader>
          <TableRow className="bg-slate-100 hover:bg-slate-100 dark:bg-muted">
            <TableHead className={`w-40 ${head}`}>Tipo</TableHead>
            <TableHead className={head}>Elemento</TableHead>
            <TableHead className={`hidden w-56 md:table-cell ${head}`}>Eliminato</TableHead>
            <TableHead className={`hidden w-44 lg:table-cell ${head}`}>Scadenza</TableHead>
            <TableHead className="w-48" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const days = daysUntilDeletion(row.deletedAt);
            const Icon = SECTION_ICONS[row.section];
            const working = busy === row.section + row.id;
            return (
              <TableRow key={row.section + row.id}>
                <TableCell>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-muted dark:text-slate-200">
                    <Icon className="h-3.5 w-3.5" />
                    {SINGULAR_LABELS[row.section]}
                  </span>
                </TableCell>
                <TableCell>
                  <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">{row.label}</p>
                  {row.sublabel && <p className="truncate text-xs text-slate-500 dark:text-slate-400">{row.sublabel}</p>}
                </TableCell>
                <TableCell className="hidden text-xs text-slate-500 md:table-cell">
                  {formatDate(row.deletedAt)}
                  {row.deletedByName ? <span className="block truncate">da {row.deletedByName}</span> : null}
                </TableCell>
                <TableCell className="hidden lg:table-cell">
                  <Badge variant={days <= 3 ? "destructive" : days <= 7 ? "secondary" : "outline"} className="text-xs">
                    {days === 0 ? "Scaduto: da eliminare" : `${days} giorni`}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleRestore(row)} disabled={working} className="gap-1.5">
                      {working ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                      Ripristina
                    </Button>
                    <Button
                      variant="outline" size="sm" onClick={() => setConfirm(row)} disabled={working}
                      className="gap-1.5 text-red-600 border-red-200 hover:bg-red-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      Elimina
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>

      <ConfirmDeleteDialog
        open={!!confirm}
        onOpenChange={(open) => { if (!open) setConfirm(null); }}
        title="Elimina definitivamente"
        description={`Questo elemento verrà eliminato in modo permanente e non potrà essere ripristinato. I file allegati verranno rimossi dallo storage. Azione irreversibile.`}
        loading={false}
        onConfirm={handleHardDelete}
      />
    </div>
  );
}

type SectionKey = "purchases" | "invoices" | "load-notes" | "clients" | "suppliers" | "inventory" | "jobs" | "workers" | "proposals" | "guest-sites";

const SECTION_LABELS: Record<SectionKey, string> = {
  purchases: "Acquisti",
  invoices: "Fatture",
  "load-notes": "Note Carico",
  clients: "Clienti",
  suppliers: "Fornitori",
  inventory: "Inventario",
  jobs: "Commesse",
  workers: "Operai",
  proposals: "Proposte",
  "guest-sites": "Cantieri ospiti",
};

const SINGULAR_LABELS: Record<SectionKey, string> = {
  purchases: "Acquisto",
  invoices: "Fattura",
  "load-notes": "Nota carico",
  clients: "Cliente",
  suppliers: "Fornitore",
  inventory: "Articolo",
  jobs: "Commessa",
  workers: "Operaio",
  proposals: "Proposta",
  "guest-sites": "Cantiere ospite",
};

const SECTION_ICONS: Record<SectionKey, typeof Trash2> = {
  purchases: ShoppingCart,
  invoices: Receipt,
  "load-notes": ClipboardList,
  clients: Users,
  suppliers: Building2,
  inventory: Package,
  jobs: Briefcase,
  workers: HardHat,
  proposals: FileText,
  "guest-sites": Building2,
};

interface SectionState {
  items: TrashItem[];
  loading: boolean;
}

const ALL_KEYS: SectionKey[] = ["purchases", "invoices", "load-notes", "clients", "suppliers", "inventory", "jobs", "workers", "proposals", "guest-sites"];

function CestinoContent() {
  const { userRole } = useAuth();

  const [typeFilter, setTypeFilter] = useState<"all" | SectionKey>("all");

  const [sections, setSections] = useState<Record<SectionKey, SectionState>>(() => ({
    purchases: { items: [], loading: false },
    invoices: { items: [], loading: false },
    "load-notes": { items: [], loading: false },
    clients: { items: [], loading: false },
    suppliers: { items: [], loading: false },
    inventory: { items: [], loading: false },
    jobs: { items: [], loading: false },
    workers: { items: [], loading: false },
    proposals: { items: [], loading: false },
    "guest-sites": { items: [], loading: false },
  }));

  const loadSection = useCallback(async (key: SectionKey) => {
    setSections((prev: Record<SectionKey, SectionState>) => ({ ...prev, [key]: { ...prev[key], loading: true } }));
    try {
      let items: TrashItem[] = [];

      if (key === "purchases") {
        const data = await purchasesApi.getDeleted();
        items = data.map((p: any) => ({
          id: p.id,
          label: `Bolla: ${p.deliveryNoteNumber || "—"}`,
          sublabel: p.supplierName,
          deletedAt: p.deletedAt,
          deletedByName: p.deletedByName,
        }));
      } else if (key === "invoices") {
        const data = await invoicesApi.getDeleted();
        items = data.map((i: any) => ({
          id: i.id,
          label: `Fattura: ${i.invoiceNumber || "—"}`,
          sublabel: i.supplierName,
          deletedAt: i.deletedAt,
          deletedByName: i.deletedByName,
        }));
      } else if (key === "load-notes") {
        const data = await loadNotesService.getDeleted();
        items = data.map((n: any) => ({
          id: n.id,
          label: `Bolla ${n.noteType === "uscita" ? "uscita" : "reso"} — ${n.date}`,
          sublabel: n.jobCode ? `Commessa: ${n.jobCode}` : n.notes,
          deletedAt: n.deletedAt,
          deletedByName: n.deletedByName,
        }));
      } else if (key === "clients") {
        const data = await clientsApi.getDeleted();
        items = data.map((c: any) => ({
          id: c.id,
          label: c.name,
          sublabel: c.city || c.email,
          deletedAt: c.deletedAt,
          deletedByName: c.deletedByName,
        }));
      } else if (key === "suppliers") {
        const data = await suppliersApi.getDeleted();
        items = data.map((s: any) => ({
          id: s.id,
          label: s.name,
          sublabel: s.email || s.phone,
          deletedAt: s.deletedAt,
          deletedByName: s.deletedByName,
        }));
      } else if (key === "inventory") {
        const data = await inventoryApi.getDeleted();
        items = data.map((i: any) => ({
          id: i.id,
          label: i.name,
          sublabel: [i.brand, i.model].filter(Boolean).join(" — "),
          deletedAt: i.deletedAt,
          deletedByName: i.deletedByName,
        }));
      } else if (key === "jobs") {
        const data = await jobsApi.getDeleted();
        items = data.map((j: any) => ({
          id: j.id,
          label: `${j.code} — ${j.name}`,
          sublabel: j.clientName,
          deletedAt: j.deletedAt,
          deletedByName: j.deletedByName,
        }));
      } else if (key === "workers") {
        const data = await workersApi.getDeleted();
        items = data.map((w: any) => ({
          id: w.id,
          label: `${w.lastName} ${w.firstName}`,
          sublabel: w.email,
          deletedAt: w.deletedAt,
          deletedByName: w.deletedByName,
        }));
      } else if (key === "proposals") {
        const data = await clientProposalsApi.getDeleted();
        items = data.map((p: any) => ({
          id: p.id,
          label: p.title,
          sublabel: p.clientName || undefined,
          deletedAt: p.deletedAt,
        }));
      } else if (key === "guest-sites") {
        const data = await guestSitesApi.getDeleted();
        items = data.map((g) => ({
          id: g.id,
          label: g.name,
          sublabel: g.address || undefined,
          deletedAt: g.deletedAt as string,
        }));
      }

      setSections((prev: Record<SectionKey, SectionState>) => ({ ...prev, [key]: { items, loading: false } }));
    } catch (err) {
      console.error(`Error loading trash for ${key}:`, err);
      notify.error(`Errore nel caricamento del cestino: ${SECTION_LABELS[key]}.`);
      setSections((prev: Record<SectionKey, SectionState>) => ({ ...prev, [key]: { items: [], loading: false } }));
    }
  }, []);

  useEffect(() => {
    if (userRole !== "admin") return;
    ALL_KEYS.forEach(loadSection);
  }, [userRole, loadSection]);

  const [purging, setPurging] = useState(false)
  const [purgeResult, setPurgeResult] = useState<string | null>(null)

  const [confirmPurge, setConfirmPurge] = useState(false)

  const handlePurge = async () => {
    setConfirmPurge(false)
    setPurging(true)
    setPurgeResult(null)
    try {
      const res = await fetch('/api/purge-trash', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      const total = data.total ?? 0
      const skipped = (data.skipped ?? []).length
      setPurgeResult(
        (total === 0 ? "Nessun elemento eliminato." : `Eliminati definitivamente ${total} elementi.`) +
        (skipped > 0 ? ` ${skipped} non eliminati perché hanno dati collegati da preservare.` : "")
      )
      ALL_KEYS.forEach(loadSection)
    } catch (e: any) {
      setPurgeResult("Errore: " + e.message)
    } finally {
      setPurging(false)
    }
  }

  const makeHardDeleter = (key: SectionKey) =>
    async (id: string) => {
      const res = await fetch('/api/hard-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ section: key, id }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Errore durante l\'eliminazione definitiva');
      }
      await loadSection(key);
    };

  if (userRole !== "admin") {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center py-24 text-slate-500">
          <Trash2 className="h-12 w-12 opacity-20 mb-4" />
          <p>Accesso riservato agli amministratori.</p>
        </div>
      </DashboardLayout>
    );
  }

  const restorers: Record<SectionKey, (id: string) => Promise<void>> = {
    purchases: purchasesApi.restore,
    invoices: invoicesApi.restore,
    "load-notes": loadNotesService.restore,
    clients: clientsApi.restore,
    suppliers: suppliersApi.restore,
    inventory: inventoryApi.restore,
    jobs: jobsApi.restore,
    workers: workersApi.restore,
    proposals: clientProposalsApi.restore,
    "guest-sites": guestSitesApi.restore,
  };

  const allRows: TrashRow[] = ALL_KEYS.flatMap(key => sections[key].items.map(item => ({ ...item, section: key })))
    .sort((x, y) => new Date(y.deletedAt).getTime() - new Date(x.deletedAt).getTime());
  const rows = typeFilter === "all" ? allRows : allRows.filter(r => r.section === typeFilter);
  const totalCount = allRows.length;
  const anyLoading = ALL_KEYS.some(k => sections[k].loading) && totalCount === 0;
  const hasExpired = allRows.some(r => daysUntilDeletion(r.deletedAt) === 0);

  return (
    <DashboardLayout>
      <div className="w-full space-y-4 pb-4">
        <NotchTabs
          title={
            <span className="flex items-center gap-2">
              Cestino
              {totalCount > 0 && <span className="rounded-full bg-slate-600 px-2 py-0.5 text-[11px] font-medium normal-case tracking-normal">{totalCount} elementi</span>}
            </span>
          }
          items={[]}
          value=""
          onValueChange={() => {}}
        >
          <NotchHelp
            title="Come funziona il cestino"
            lines={["Gli elementi vengono eliminati definitivamente dopo 30 giorni. Solo gli admin possono ripristinarli."]}
          />
        </NotchTabs>

        <div className="flex flex-wrap items-center gap-3">
          <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as "all" | SectionKey)}>
            <SelectTrigger className="w-full bg-white sm:w-56"><SelectValue placeholder="Tutti i tipi" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutti i tipi ({totalCount})</SelectItem>
              {ALL_KEYS.map(k => (
                <SelectItem key={k} value={k}>{SECTION_LABELS[k]} ({sections[k].items.length})</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hasExpired && <span className="text-xs font-medium text-red-600">Ci sono elementi scaduti: usa «Purga elementi scaduti» (pulsante rosso, o menu Azioni da telefono) per eliminarli.</span>}
          {purgeResult && <span className="text-xs text-slate-600">{purgeResult}</span>}
        </div>

        <TrashTable
          rows={rows}
          loading={anyLoading}
          onRestore={async (section, id) => { await restorers[section](id); await loadSection(section); }}
          onHardDelete={(section, id) => makeHardDeleter(section)(id)}
        />
      </div>

      <FloatingAddButton
        variant="danger"
        icon={purging ? <Loader2 className="h-7 w-7 animate-spin" /> : <Flame className="h-7 w-7" />}
        label="Purga elementi scaduti"
        onClick={() => setConfirmPurge(true)}
      />

      <ConfirmDeleteDialog
        open={confirmPurge}
        onOpenChange={setConfirmPurge}
        title="Elimina definitivamente gli elementi scaduti"
        description="Verranno eliminati in modo permanente tutti gli elementi nel cestino da più di 30 giorni. I file allegati verranno rimossi dallo storage. Azione irreversibile."
        loading={purging}
        onConfirm={handlePurge}
      />
    </DashboardLayout>
  );
}

export default function CestinoPage() {
  return (
    <Suspense fallback={
      <DashboardLayout>
        <div className="flex justify-center items-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      </DashboardLayout>
    }>
      <CestinoContent />
    </Suspense>
  );
}
