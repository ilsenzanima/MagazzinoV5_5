"use client"

import { MostUsedBadge } from "@/components/inventory/MostUsedBadge";
import { ctxItem } from "@/lib/context-menu/targets"
import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import Image from "next/image"; // Import Next.js Image component
import {
  Search,
  Filter,
  Plus,
  ChevronLeft,
  Package,
  ScanLine,
  Loader2,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Barcode,
  Wrench } from "lucide-react";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { checkDateInfo } from "@/lib/utils/equipment-check";
import { FloatingAddButton } from "@/components/ui/floating-add-button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// Articoli per pagina: fisso, uguale per tutti
const PAGE_SIZE = 50;
import { PaginationControls } from "@/components/ui/pagination-controls";
import { ListPageHeader } from "@/components/ui/list-page-header";
import Link from "next/link";
import { ListsLink } from "@/components/lists/ListsLink";
import { useRouter, useSearchParams } from "next/navigation";
import { InventoryItem } from "@/lib/mock-data";
import { inventoryApi, itemTypesApi, ItemType } from "@/lib/api";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { RowActionsMenu } from "@/components/ui/row-actions";
import { QuickAliasDialog } from "@/components/inventory/QuickAliasDialog";
import { ItemCodesDialog } from "@/components/inventory/ItemCodesDialog";
import { notify } from "@/lib/notify";
import type { Html5Qrcode } from "html5-qrcode";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetFooter,
  SheetClose
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { brandsApi, Brand } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import { loadNotesService } from "@/lib/services/load-notes";
import { vansService } from "@/lib/services/vans";
import { warehousesApi } from "@/lib/services/warehouses";
import type { Warehouse } from "@/lib/types";

interface InventoryClientProps {
  initialItems: InventoryItem[];
  initialTotal: number;
  initialTypes: ItemType[];
}

function InventoryItemImage({ item, typeInfo, thumb }: { item: InventoryItem; typeInfo?: ItemType; thumb?: boolean }) {
  const [imgError, setImgError] = useState(false);
  const hasCustomImage = !!item.image && !imgError;
  const hasTypeImage = !!typeInfo?.imageUrl;
  const imageUrl = hasCustomImage ? item.image! : (typeInfo?.imageUrl || "/placeholder.svg");
  const objectFitClass = (hasCustomImage || (!imgError && hasTypeImage))
    ? (thumb ? "object-cover" : "object-cover group-hover:scale-105")
    : (thumb ? "object-contain p-1.5 opacity-50" : "object-contain p-8 opacity-50");

  return (
    <Image
      src={imageUrl}
      alt={item.name}
      fill
      sizes={thumb ? "40px" : "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"}
      className={`transition-transform duration-300 ${objectFitClass} ${item.quantity === 0 ? "grayscale opacity-80" : ""}`}
      onError={() => setImgError(true)}
    />
  );
}

// Scorta minima modificabile direttamente nella tabella (solo admin e operativi): clic, scrivi, Invio per salvare
function MinStockCell({ item, canEdit, onSaved }: { item: InventoryItem; canEdit: boolean; onSaved: (value: number) => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const done = useRef(false);

  const shown = item.minStock ? item.minStock.toLocaleString('it-IT', { maximumFractionDigits: 2 }) : null;

  const start = (e: React.MouseEvent) => {
    e.stopPropagation();
    done.current = false;
    setValue(String(item.minStock ?? 0));
    setEditing(true);
  };

  const finish = async (save: boolean) => {
    if (done.current) return;
    done.current = true;
    if (!save) { setEditing(false); return; }
    const n = Math.round(Number(value.replace(",", ".")) * 100) / 100;
    if (!Number.isFinite(n) || n < 0) {
      notify.error("La scorta minima deve essere un numero maggiore o uguale a zero");
      setEditing(false);
      return;
    }
    if (n === (item.minStock ?? 0)) { setEditing(false); return; }
    setSaving(true);
    try {
      await inventoryApi.update(item.id, { minStock: n });
      onSaved(n);
    } catch (err) {
      console.error("Failed to update min stock", err);
      notify.error("Non sono riuscito a salvare la scorta minima");
    } finally {
      setSaving(false);
      setEditing(false);
    }
  };

  if (!canEdit) return shown ? <>{shown}</> : <span className="text-slate-300">—</span>;

  if (editing) {
    return (
      <Input
        autoFocus
        type="number"
        min={0}
        step="any"
        value={value}
        disabled={saving}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => finish(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); finish(true); }
          if (e.key === "Escape") { e.preventDefault(); finish(false); }
        }}
        className="ml-auto h-7 w-20 text-right text-sm"
        aria-label="Scorta minima"
      />
    );
  }

  return (
    <button type="button" onClick={start} title="Clicca per modificare la scorta minima"
      className="ml-auto block min-w-10 rounded px-1.5 py-0.5 text-right hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-900/30">
      {shown ?? <span className="text-slate-300">—</span>}
    </button>
  );
}

// Cella modificabile direttamente nella tabella (solo admin e operativi): clic, scrivi, Invio per salvare
function InlineCell({ display, initial, type, canEdit, label, onSave, align = "left" }: {
  display: React.ReactNode; initial: string; type: "text" | "number" | "date"; canEdit: boolean; label: string;
  onSave: (value: string) => Promise<void>; align?: "left" | "right"
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const done = useRef(false);

  const finish = async (save: boolean) => {
    if (done.current) return;
    done.current = true;
    if (!save || value === initial) { setEditing(false); return; }
    setSaving(true);
    try { await onSave(value); }
    catch (err) { console.error("Failed to save " + label, err); notify.error("Non sono riuscito a salvare: " + label); }
    finally { setSaving(false); setEditing(false); }
  };

  if (!canEdit) return <>{display}</>;
  if (editing) {
    return (
      <Input
        autoFocus
        type={type}
        step={type === "number" ? "any" : undefined}
        min={type === "number" ? 0 : undefined}
        value={value}
        disabled={saving}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => finish(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); finish(true); }
          if (e.key === "Escape") { e.preventDefault(); finish(false); }
        }}
        className={`h-7 text-sm ${type === "number" ? "w-24 text-right" : "w-full min-w-32"} ${align === "right" ? "ml-auto" : ""}`}
        aria-label={label}
      />
    );
  }
  return (
    <button type="button" title={"Clicca per modificare: " + label}
      onClick={(e) => { e.stopPropagation(); done.current = false; setValue(initial); setEditing(true); }}
      className={`block min-h-6 w-full min-w-10 rounded px-1.5 py-0.5 hover:bg-blue-50 dark:hover:bg-blue-900/30 ${align === "right" ? "text-right" : "text-left"}`}>
      {display}
    </button>
  );
}

export default function InventoryClient({ initialItems, initialTotal, initialTypes }: InventoryClientProps) {
  const { userRole } = useAuth();
  const router = useRouter();
  const canEditCells = userRole === 'admin' || userRole === 'operativo';
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") || "all";
  const initialKind: "materials" | "equipment" = searchParams.get("kind") === "equipment" ? "equipment" : "materials";
  const initialSearch = searchParams.get("q") || "";
  const initialBrand = searchParams.get("brand") || "all";
  const initialType = searchParams.get("type") || "all";
  const initialWarehouse = searchParams.get("wh") || "all";
  const initialPage = Number(searchParams.get("page")) || 1;
  const initialSort = searchParams.get("sort") || "name";
  const initialDir: "asc" | "desc" = searchParams.get("dir") === "desc" ? "desc" : "asc";

  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState(initialSearch);
  const [activeTab, setActiveTab] = useState(initialTab);
  // Due elenchi separati: materiali di consumo e attrezzature
  const [kind, setKind] = useState<"materials" | "equipment">(initialKind);
  const [isScanning, setIsScanning] = useState(false);
  const [items, setItems] = useState<InventoryItem[]>(initialItems);
  const [codesTarget, setCodesTarget] = useState<{ id: string; name: string } | null>(null);
  const [aliasTarget, setAliasTarget] = useState<{ id: string; name: string } | null>(null);
  const [itemTypes, setItemTypes] = useState<ItemType[]>(initialTypes);
  const [selectedBrand, setSelectedBrand] = useState<string>(initialBrand);
  const [selectedType, setSelectedType] = useState<string>(initialType);
  const [selectedWarehouse, setSelectedWarehouse] = useState<string>(initialWarehouse);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(false); // Initial loading is false because we have props
  const [error, setError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<string>(initialSort);
  const [sortDir, setSortDir] = useState<"asc" | "desc">(initialDir);
  const [stockMap, setStockMap] = useState<Map<string, { warehouseId: string; quantity: number }[]>>(new Map());
  const [pendingMap, setPendingMap] = useState<Map<string, { uscita: number; reso: number }>>(new Map());

  // Pagination state
  const [page, setPage] = useState(initialPage);
  const limit = PAGE_SIZE;
  const [totalPages, setTotalPages] = useState(Math.ceil(initialTotal / PAGE_SIZE) || 1);
  const [totalItems, setTotalItems] = useState(initialTotal);

  // Debounce search term
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
      if (searchTerm !== debouncedSearchTerm) {
        setPage(1); // Reset to first page on new search
      }
    }, 500);
    return () => clearTimeout(handler);
  }, [searchTerm, debouncedSearchTerm]);

  // Keep the URL in sync with tab/search/filters/page so browser back/forward
  // restores the exact view instead of resetting it.
  useEffect(() => {
    const params = new URLSearchParams();
    if (kind !== "materials") params.set("kind", kind);
    if (activeTab !== "all") params.set("tab", activeTab);
    if (debouncedSearchTerm) params.set("q", debouncedSearchTerm);
    if (selectedBrand !== "all") params.set("brand", selectedBrand);
    if (selectedType !== "all") params.set("type", selectedType);
    if (selectedWarehouse !== "all") params.set("wh", selectedWarehouse);
    if (page !== 1) params.set("page", String(page));
    if (sortKey !== "name") params.set("sort", sortKey);
    if (sortDir !== "asc") params.set("dir", sortDir);
    const query = params.toString();
    router.replace(query ? `/inventory?${query}` : "/inventory", { scroll: false });
  }, [kind, activeTab, debouncedSearchTerm, selectedBrand, selectedType, selectedWarehouse, page, sortKey, sortDir, router]);

  // Load warehouses for the location tabs
  useEffect(() => {
    warehousesApi.getAll().then(setWarehouses).catch(console.error);
  }, []);

  // Load types if not provided (fallback)
  useEffect(() => {
    if (itemTypes.length === 0) {
      itemTypesApi.getAll().then(setItemTypes).catch(console.error);
    }
  }, [itemTypes.length]);

  // Load brands
  useEffect(() => {
    brandsApi.getAll().then(setBrands).catch(console.error);
  }, []);

  // In quali magazzini si trova ogni articolo della pagina
  useEffect(() => {
    let cancelled = false;
    inventoryApi.getStockByWarehouse(items.map(i => i.id))
      .then(map => { if (!cancelled) setStockMap(map); })
      .catch(console.error);
    return () => { cancelled = true; };
  }, [items]);

  const toggleSort = (key: string) => {
    if (sortKey === key) setSortDir(d => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
    setPage(1);
  };

  const warehouseName = (id: string) => warehouses.find(w => w.id === id)?.name ?? "";

  // Quantità totale per articolo sui furgoni (conteggio separato dalle note)
  const [vanMap, setVanMap] = useState<Map<string, number>>(new Map());
  useEffect(() => {
    vansService.getTotalsByItem().then(setVanMap).catch(console.error);
  }, []);

  // Load pending notes and build per-item map
  useEffect(() => {
    loadNotesService.getAll({ status: 'pending' }).then(notes => {
      const map = new Map<string, { uscita: number; reso: number }>();
      notes.forEach(note => {
        note.items.forEach(noteItem => {
          const existing = map.get(noteItem.inventoryId) || { uscita: 0, reso: 0 };
          if (note.noteType === 'uscita') existing.uscita += noteItem.quantity;
          else existing.reso += noteItem.quantity;
          map.set(noteItem.inventoryId, existing);
        });
      });
      setPendingMap(map);
    }).catch(console.error);
  }, []);

  const resetFilters = () => {
    setSelectedBrand("all");
    setSelectedType("all");
    setSearchTerm("");
  };

  const anyFilterActive = (selectedBrand !== "all" || selectedType !== "all") || selectedWarehouse !== "all" || activeTab !== "all";
  const activeFiltersCount = (selectedBrand !== "all" ? 1 : 0) + (selectedType !== "all" ? 1 : 0);

  // Tutte le sedi della tabella magazzini compaiono nel filtro: anche la sede
  // legale può avere merce in giacenza, e prima veniva esclusa per nome.
  const stockWarehouses = warehouses;

  // Load items when dependencies change
  useEffect(() => {
    // Skip first load if parameters match initial props
    // This prevents double fetching on mount
    if (page === 1 && debouncedSearchTerm === "" && kind === "materials" && activeTab === "all" && selectedBrand === "all" && selectedType === "all" && selectedWarehouse === "all" && sortKey === "name" && sortDir === "asc" && items === initialItems) {
      return;
    }

    loadItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, debouncedSearchTerm, kind, activeTab, selectedBrand, selectedType, selectedWarehouse, sortKey, sortDir]);

  const loadItems = async () => {
    try {
      setLoading(true);
      setError(null);

      // Server-side pagination for ALL tabs (including low_stock via RPC)
      const { items: paginatedItems, total } = await inventoryApi.getPaginated({
        page,
        limit,
        search: debouncedSearchTerm,
        tab: activeTab,
        kind,
        brand: selectedBrand !== "all" ? selectedBrand : undefined,
        type: selectedType !== "all" ? selectedType : undefined,
        warehouseId: selectedWarehouse !== "all" ? selectedWarehouse : undefined,
        sort: sortKey,
        dir: sortDir
      });
      setItems(paginatedItems);
      setTotalItems(total);
      setTotalPages(Math.ceil(total / limit) || 1);

    } catch (error: any) {
      console.error("Failed to load inventory:", error);
      setError(error.message || "Errore sconosciuto durante il caricamento inventario");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isScanning) {
      let closed = false;
      let scanner: Html5Qrcode | null = null;

      // stop() lancia in modo sincrono se la fotocamera non è mai partita:
      // l'await dentro try intercetta sia quel caso sia la promise rifiutata
      const stopScanner = async (target: Html5Qrcode) => {
        try {
          await target.stop();
          target.clear();
        } catch (err) {
          console.warn("Scanner non fermato", err);
        }
      };

      // Small delay to ensure DOM is ready
      const timer = setTimeout(async () => {
        try {
          // Check if element exists
          if (document.getElementById("reader")) {
            // Initialize scanner dynamically to avoid SSR issues
            const { Html5Qrcode } = await import("html5-qrcode");
            if (closed) return;

            const html5QrCode = new Html5Qrcode("reader");

            // Start scanning
            await html5QrCode.start(
              { facingMode: "environment" }, // Prefer back camera
              {
                fps: 10,
                qrbox: { width: 250, height: 250 },
                aspectRatio: 1.0
              },
              (decodedText) => {
                setSearchTerm(decodedText);
                setIsScanning(false);
              },
              (errorMessage) => {
                // ignore parsing errors
              }
            );

            // Finestra chiusa mentre la fotocamera si stava avviando: spegnila
            if (closed) await stopScanner(html5QrCode);
            else scanner = html5QrCode;
          }
        } catch (err) {
          console.error("Scanner setup error", err);
          if (!closed) notify.error("Impossibile avviare la fotocamera per lo scanner");
        }
      }, 200);

      return () => {
        closed = true;
        clearTimeout(timer);
        if (scanner) stopScanner(scanner);
      };
    }
  }, [isScanning]);

  return (
    <DashboardLayout>

      <ListPageHeader
        strip
        title="Gestione Inventario"
        tabs={{
          items: [
            { value: "materials", label: "Materiali", icon: <Package /> },
            { value: "equipment", label: "Attrezzature", icon: <Wrench /> },
          ],
          value: kind,
          onValueChange: v => { setKind(v as "materials" | "equipment"); setPage(1); },
        }}
        actions={(userRole === 'admin' || userRole === 'operativo') && (
          <Link href="/inventory/new" className="w-full sm:w-auto md:hidden">
            <Button className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto">
              <Plus className="mr-2 h-4 w-4" />
              Nuovo Articolo
            </Button>
          </Link>
        )}
        search={{ id: "inventory-search", label: "Cerca articoli", value: searchTerm, onChange: setSearchTerm, placeholder: "Cerca Articoli (Nome, Codice, Marca... usa * per \"qualsiasi testo\")" }}
        searchActions={
          <>
        {anyFilterActive && (
          <Button variant="ghost" className="shrink-0 text-xs text-slate-600 hover:bg-slate-700 hover:text-white md:text-slate-200" onClick={() => { setSelectedBrand("all"); setSelectedType("all"); setSelectedWarehouse("all"); setActiveTab("all"); setPage(1); }}>
            Azzera filtri
          </Button>
        )}
        <Sheet>
          <SheetTrigger asChild>
            <Button variant={activeFiltersCount > 0 ? "secondary" : "outline"} size="icon" className="shrink-0 relative md:hidden" aria-label="Filtra">
              <Filter className={`h-5 w-5 ${activeFiltersCount > 0 ? "text-blue-600" : "text-slate-600 dark:text-slate-400"}`} />
              {activeFiltersCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-blue-600 text-white text-[10px] grid place-items-center h-4 w-4 rounded-full">
                  {activeFiltersCount}
                </span>
              )}
            </Button>
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Filtri Avanzati</SheetTitle>
              <SheetDescription>
                Affina la ricerca per trovare specifici articoli.
              </SheetDescription>
            </SheetHeader>
            <div className="py-6 space-y-6">
              {/* Brand Filter */}
              <div className="space-y-2">
                <Label>Marca</Label>
                <Select value={selectedBrand} onValueChange={setSelectedBrand}>
                  <SelectTrigger>
                    <SelectValue placeholder="Tutte le marche" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tutte le marche</SelectItem>
                    {brands.map((b) => (
                      <SelectItem key={b.id} value={b.name}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Type Filter */}
              <div className="space-y-2">
                <Label>Tipologia</Label>
                <Select value={selectedType} onValueChange={setSelectedType}>
                  <SelectTrigger>
                    <SelectValue placeholder="Tutte le tipologie" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tutte le tipologie</SelectItem>
                    {itemTypes.map((t) => (
                      <SelectItem key={t.id} value={t.name}>{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <SheetFooter>
              <SheetClose asChild>
                <Button variant="outline" onClick={resetFilters}>Resetta</Button>
              </SheetClose>
              <SheetClose asChild>
                <Button>Chiudi</Button>
              </SheetClose>
            </SheetFooter>
          </SheetContent>
        </Sheet>
          <Button variant="outline" size="icon" className="shrink-0 border-slate-300 bg-white text-blue-600 shadow-sm hover:bg-slate-100 hover:text-blue-700" onClick={() => setIsScanning(true)} title="Scansiona Barcode/QR" aria-label="Scansiona Barcode/QR">
            <ScanLine className="h-4 w-4" />
          </Button>
          {(userRole === 'admin' || userRole === 'operativo') && <ListsLink href="/inventory/elenchi" label="Elenchi: marche, tipologie, unità, magazzini" />}
          </>
        }
      >
        {/* Telefono: magazzino e scorte in due menu sulla stessa riga */}
        {kind !== "equipment" && <div className="grid grid-cols-2 gap-2 md:hidden">
          {stockWarehouses.length > 1 ? (
            <Select value={selectedWarehouse} onValueChange={(val) => { setSelectedWarehouse(val); setPage(1); }}>
              <SelectTrigger aria-label="Magazzino"><SelectValue placeholder="Magazzino" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti i magazzini</SelectItem>
                {stockWarehouses.map((w) => (<SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>))}
              </SelectContent>
            </Select>
          ) : <div />}
          <Select value={activeTab} onValueChange={(val) => { setActiveTab(val); setPage(1); }}>
            <SelectTrigger aria-label="Scorte"><SelectValue placeholder="Scorte" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutte le scorte</SelectItem>
              <SelectItem value="low_stock">Basse scorte</SelectItem>
              <SelectItem value="out_of_stock">Esauriti</SelectItem>
            </SelectContent>
          </Select>
        </div>}
      </ListPageHeader>

      {/* Lista Articoli */}
      {loading ? (
        <div className="flex justify-center items-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          <span className="ml-2 text-slate-500 dark:text-slate-400">Caricamento inventario...</span>
        </div>
      ) : error ? (
        <div className="flex flex-col justify-center items-center py-12 text-center">
          <div className="bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 p-4 rounded-full mb-4">
            <Package className="h-8 w-8" />
          </div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">Errore di Caricamento</h3>
          <p className="text-slate-500 dark:text-slate-400 mb-6 max-w-md">{error}</p>
          <Button onClick={loadItems} variant="outline">
            Riprova
          </Button>
        </div>
      ) : (
        <>
          {/* Tabella: da tablet in su */}
          <div className="mb-4 hidden overflow-hidden rounded-lg border border-slate-200 bg-white md:block dark:border-slate-700 dark:bg-card">
            <Table className="table-fixed border-collapse [&_td]:px-2 [&_th]:px-2">
              <TableHeader>
                <TableRow className="bg-slate-100 hover:bg-slate-100 dark:bg-muted">
                  <TableHead className="w-12 border-r" />
                  <TableHead className="w-24 border-r text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <button type="button" onClick={() => toggleSort("code")} className="inline-flex items-center gap-1 uppercase hover:text-slate-900">
                      Codice
                      {sortKey === "code" ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-30" />}
                    </button>
                  </TableHead>
                  <TableHead className=" border-r text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <button type="button" onClick={() => toggleSort("name")} className="inline-flex items-center gap-1 uppercase hover:text-slate-900">
                      Nome
                      {sortKey === "name" ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-30" />}
                    </button>
                  </TableHead>
                  <TableHead className="w-32 border-r text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <button type="button" onClick={() => toggleSort("model")} className="inline-flex items-center gap-1 uppercase hover:text-slate-900">
                      Modello / variante
                      {sortKey === "model" ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-30" />}
                    </button>
                  </TableHead>
                  <TableHead className="w-28 border-r text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <div className="flex items-center gap-1">
                      <div className="min-w-0 flex-1">
                        <SearchableSelect
                          options={[{ value: "all", label: "Tutte le marche" }, ...brands.map((b) => ({ value: b.name, label: b.name }))]}
                          value={selectedBrand === "all" ? "" : selectedBrand}
                          onValueChange={(v) => { setSelectedBrand(v); setPage(1); }}
                          placeholder="Marca"
                          searchPlaceholder="Scrivi per cercare marca..."
                          className="h-7 border-slate-300 bg-white px-2 text-xs font-semibold uppercase"
                          contentClassName="min-w-[14rem]"
                        />
                      </div>
                      <button type="button" aria-label="Ordina" onClick={() => toggleSort("brand")} className="shrink-0 text-slate-500 hover:text-slate-900">
                        {sortKey === "brand" ? (sortDir === "asc" ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />) : <ArrowUpDown className="h-3.5 w-3.5 opacity-30" />}
                      </button>
                    </div>
                  </TableHead>
                  {kind !== "equipment" && (
                  <TableHead className="w-32 border-r text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <div className="flex items-center gap-1">
                      <div className="min-w-0 flex-1">
                        <SearchableSelect
                          options={[{ value: "all", label: "Tutte le tipologie" }, ...itemTypes.map((t) => ({ value: t.name, label: t.name }))]}
                          value={selectedType === "all" ? "" : selectedType}
                          onValueChange={(v) => { setSelectedType(v); setPage(1); }}
                          placeholder="Tipologia"
                          searchPlaceholder="Scrivi per cercare tipologia..."
                          className="h-7 border-slate-300 bg-white px-2 text-xs font-semibold uppercase"
                          contentClassName="min-w-[14rem]"
                        />
                      </div>
                      <button type="button" aria-label="Ordina" onClick={() => toggleSort("type")} className="shrink-0 text-slate-500 hover:text-slate-900">
                        {sortKey === "type" ? (sortDir === "asc" ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />) : <ArrowUpDown className="h-3.5 w-3.5 opacity-30" />}
                      </button>
                    </div>
                  </TableHead>
                  )}
                  {kind === "equipment" ? (
                    <>
                  <TableHead className="w-36 whitespace-nowrap border-r text-right text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <button type="button" onClick={() => toggleSort("purchased")} className="inline-flex items-center gap-1 uppercase hover:text-slate-900">
                      Acquistate
                      {sortKey === "purchased" ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-30" />}
                    </button>
                  </TableHead>
                  <TableHead className="w-36 whitespace-nowrap border-r text-right text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <button type="button" onClick={() => toggleSort("available_count")} className="inline-flex items-center gap-1 uppercase hover:text-slate-900">
                      Disponibili
                      {sortKey === "available_count" ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-30" />}
                    </button>
                  </TableHead>
                  <TableHead className="w-56 whitespace-nowrap border-r text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <button type="button" onClick={() => toggleSort("location")} className="inline-flex items-center gap-1 uppercase hover:text-slate-900">
                      Posizione
                      {sortKey === "location" ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-30" />}
                    </button>
                  </TableHead>
                  <TableHead className="w-56 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <button type="button" onClick={() => toggleSort("next_check_date")} className="inline-flex items-center gap-1 uppercase hover:text-slate-900">
                      Prossima verifica
                      {sortKey === "next_check_date" ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-30" />}
                    </button>
                  </TableHead>
                    </>
                  ) : (
                    <>
                  <TableHead className="w-40 border-r text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {stockWarehouses.length > 1 ? (
                      <Select value={selectedWarehouse} onValueChange={(val) => { setSelectedWarehouse(val); setPage(1); }}>
                        <SelectTrigger aria-label="Filtra per magazzino" className="h-7 border-slate-300 bg-white px-2 text-xs font-semibold uppercase"><SelectValue placeholder="Magazzino" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Tutti i magazzini</SelectItem>
                          {stockWarehouses.map((w) => (<SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    ) : "Magazzino"}
                  </TableHead>
                  <TableHead className="w-36 border-r text-right text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <div className="flex items-center gap-1">
                      <div className="min-w-0 flex-1">
                        <Select value={activeTab} onValueChange={(val) => { setActiveTab(val); setPage(1); }}>
                          <SelectTrigger aria-label="Filtra la giacenza" className="h-7 border-slate-300 bg-white px-2 text-xs font-semibold uppercase">
                            <SelectValue>{activeTab === "low_stock" ? "Da riordinare" : activeTab === "out_of_stock" ? "Esauriti" : "Giacenza"}</SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">Tutte le giacenze</SelectItem>
                            <SelectItem value="low_stock">Da riordinare</SelectItem>
                            <SelectItem value="out_of_stock">Esauriti</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <button type="button" aria-label="Ordina" onClick={() => toggleSort("quantity")} className="shrink-0 text-slate-500 hover:text-slate-900">
                        {sortKey === "quantity" ? (sortDir === "asc" ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />) : <ArrowUpDown className="h-3.5 w-3.5 opacity-30" />}
                      </button>
                    </div>
                  </TableHead>
                  <TableHead className="w-24 text-right border-r text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <button type="button" onClick={() => toggleSort("min_stock")} className="inline-flex items-center gap-1 uppercase hover:text-slate-900">
                      Scorta min.
                      {sortKey === "min_stock" ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-30" />}
                    </button>
                  </TableHead>
                  <TableHead className="w-28 text-right text-xs font-semibold uppercase tracking-wide text-slate-600">Da processare</TableHead>
                    </>
                  )}
                  {canEditCells && <TableHead className="w-20 border-l" aria-label="Azioni" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={(kind === "equipment" ? 9 : 10) + (canEditCells ? 1 : 0)} className="py-10 text-center text-slate-400 dark:text-slate-500">
                      <Package className="mx-auto mb-2 h-12 w-12 opacity-20" />
                      <p>Nessun articolo trovato</p>
                    </TableCell>
                  </TableRow>
                ) : items.map((item) => {
                  const qtyColor = item.quantity === 0 ? 'text-red-600'
                    : item.quantity <= item.minStock ? 'text-amber-600'
                    : 'text-slate-800 dark:text-slate-200';
                  const pending = pendingMap?.get(item.id);
                  return (
                    <TableRow key={item.id} className="cursor-pointer" {...ctxItem(item.id, item.name, item.code)} data-ctx-href={`/inventory/${item.id}`} onClick={() => router.push(`/inventory/${item.id}`)}>
                      <TableCell className="border-r py-1.5">
                        <div className="relative h-10 w-10 overflow-hidden rounded border bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                          <InventoryItemImage item={item} typeInfo={itemTypes.find(t => t.name === item.type)} thumb />
                        </div>
                      </TableCell>
                      <TableCell className="border-r py-2 font-mono text-xs text-slate-500">
                        <div className="flex items-center gap-1">
                          <span>{item.code}</span>
                          <Button type="button" variant="ghost" size="icon" className="h-6 w-6 shrink-0 text-slate-400 hover:text-slate-700" title="Visualizza codici" aria-label="Visualizza codici"
                            onClick={(e) => { e.stopPropagation(); setCodesTarget({ id: item.id, name: item.name }); }}>
                            <Barcode className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell className="border-r py-2 font-medium text-slate-900 dark:text-white">
                        <Link href={`/inventory/${item.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{item.name}</Link><MostUsedBadge usageCount={item.usageCount} />
                      </TableCell>
                      <TableCell className="border-r py-2 text-sm text-slate-600 dark:text-slate-300">{item.model || <span className="text-slate-300">—</span>}</TableCell>
                      <TableCell className="border-r py-2 text-sm text-slate-600 dark:text-slate-300">{item.brand}</TableCell>
                      {kind !== "equipment" && <TableCell className="border-r py-2 text-sm text-slate-600 dark:text-slate-300">{item.type}</TableCell>}
                      {kind === "equipment" ? (
                        <>
                      <TableCell className="border-r py-2 text-right text-sm text-slate-600 dark:text-slate-300">
                        {(item.purchasedQuantity ?? 0) > 0 ? item.purchasedQuantity!.toLocaleString('it-IT', { maximumFractionDigits: 2 }) : <span className="text-slate-300" title="Nessuna quantita' registrata negli acquisti">—</span>}
                      </TableCell>
                      <TableCell className="border-r py-1 text-right text-sm font-semibold text-slate-800 dark:text-slate-200" onClick={(e) => e.stopPropagation()}>
                        <InlineCell type="number" align="right" label="Disponibili" canEdit={canEditCells}
                          initial={item.availableCount != null ? String(item.availableCount) : ""}
                          display={item.availableCount != null ? item.availableCount.toLocaleString('it-IT', { maximumFractionDigits: 2 }) : <span className="font-normal text-slate-300">—</span>}
                          onSave={async (v) => { const n = v.trim() === "" ? null : Math.max(0, Number(v.replace(",", "."))); if (n !== null && !Number.isFinite(n)) throw new Error("numero non valido"); await inventoryApi.update(item.id, { availableCount: n }); setItems(prev => prev.map(i => i.id === item.id ? { ...i, availableCount: n } : i)); }} />
                      </TableCell>
                      <TableCell className="border-r py-1 text-sm text-slate-600 dark:text-slate-300" onClick={(e) => e.stopPropagation()}>
                        <InlineCell type="text" label="Posizione" canEdit={canEditCells} initial={item.location ?? ""}
                          display={item.location || <span className="text-slate-300">—</span>}
                          onSave={async (v) => { const t = v.trim(); await inventoryApi.update(item.id, { location: t }); setItems(prev => prev.map(i => i.id === item.id ? { ...i, location: t } : i)); }} />
                      </TableCell>
                      <TableCell className="py-1 text-sm" onClick={(e) => e.stopPropagation()}>
                        <InlineCell type="date" label="Prossima verifica" canEdit={canEditCells} initial={item.nextCheckDate ?? ""}
                          display={<span className={checkDateInfo(item.nextCheckDate).cls}>{checkDateInfo(item.nextCheckDate).label}</span>}
                          onSave={async (v) => { const d = v || null; await inventoryApi.update(item.id, { nextCheckDate: d }); setItems(prev => prev.map(i => i.id === item.id ? { ...i, nextCheckDate: d } : i)); }} />
                      </TableCell>
                        </>
                      ) : (
                        <>
                      <TableCell className="border-r py-2 text-xs text-slate-600 dark:text-slate-300">
                        {(() => {
                          const where = stockMap.get(item.id) || [];
                          if (where.length === 0) return <span className="text-slate-300">—</span>;
                          return where.map(w => (
                            <div key={w.warehouseId} className="flex justify-between gap-2">
                              <span className="truncate" title={warehouseName(w.warehouseId)}>{warehouseName(w.warehouseId).replace(/^OPI FIRESAFE S\.R\.L\.\s*/i, "")}</span>
                              {where.length > 1 && (
                                <span className="shrink-0 text-slate-400">{w.quantity.toLocaleString('it-IT', { maximumFractionDigits: 2 })}</span>
                              )}
                            </div>
                          ));
                        })()}
                      </TableCell>
                      <TableCell className={`border-r py-2 text-right text-sm font-semibold ${qtyColor}`}>
                        {item.quantity.toLocaleString('it-IT', { maximumFractionDigits: 2, useGrouping: true })} {item.unit}
                        {item.coefficient !== 1 && (
                          <div className="text-[11px] font-normal text-slate-400">{(item.quantity / item.coefficient).toLocaleString('it-IT', { maximumFractionDigits: 2, useGrouping: true })} pz</div>
                        )}
                      </TableCell>
                      <TableCell className="border-r py-2 text-right text-sm text-slate-500" onClick={(e) => e.stopPropagation()}>
                        <MinStockCell
                          item={item}
                          canEdit={userRole === 'admin' || userRole === 'operativo'}
                          onSaved={(value) => setItems(prev => prev.map(i => i.id === item.id ? { ...i, minStock: value } : i))}
                        />
                      </TableCell>
                      <TableCell className="py-2 text-right text-xs">
                        {pending && pending.uscita > 0 && (
                          <div className="text-amber-600">↑ {pending.uscita.toLocaleString('it-IT', { maximumFractionDigits: 2, useGrouping: true })} uscita</div>
                        )}
                        {pending && pending.reso > 0 && (
                          <div className="text-green-600">↓ {pending.reso.toLocaleString('it-IT', { maximumFractionDigits: 2, useGrouping: true })} entrata</div>
                        )}
                        {vanMap.get(item.id) ? (
                          <div className="text-blue-600" title="Materiale caricato sui furgoni (non ancora su una nota)">🚚 {vanMap.get(item.id)!.toLocaleString('it-IT', { maximumFractionDigits: 2, useGrouping: true })} furgoni</div>
                        ) : null}
                        {!(pending && (pending.uscita > 0 || pending.reso > 0)) && !vanMap.get(item.id) && <span className="text-slate-300">—</span>}
                      </TableCell>
                        </>
                      )}
                      {canEditCells && (
                        <TableCell className="border-l !px-1 py-1 text-center" onClick={(e) => e.stopPropagation()}>
                          <RowActionsMenu items={[
                            { label: "Modifica", href: `/inventory/${item.id}?edit=1`, newTab: true, contextOnly: true },
                            { label: "Aggiungi alias", onClick: () => setAliasTarget({ id: item.id, name: item.name }) },
                          ]} />
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Schede: telefono */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:hidden">
            {items.length === 0 ? (
              <div className="col-span-full text-center py-10 text-slate-400 dark:text-slate-500">
                <Package className="h-12 w-12 mx-auto mb-2 opacity-20" />
                <p>Nessun articolo trovato</p>
              </div>
            ) : (
              items.map((item) => (
                <Link href={`/inventory/${item.id}`} key={item.id} {...ctxItem(item.id, item.name, item.code)}>
                  {/* Voci del tasto destro / pressione lunga sulla scheda (nessun pulsante) */}
                  {canEditCells && <RowActionsMenu items={[
                    { label: "Modifica", href: `/inventory/${item.id}?edit=1`, newTab: true, contextOnly: true },
                    { label: "Aggiungi alias", onClick: () => setAliasTarget({ id: item.id, name: item.name }), contextOnly: true },
                  ]} />}
                  <Card className="overflow-hidden hover:shadow-md transition-shadow cursor-pointer group h-full">
                    <CardContent className="p-0 flex flex-col h-full">
                      {/* Immagine */}
                      <div className="w-full h-48 shrink-0 relative flex items-center justify-center bg-card overflow-hidden">
                        <InventoryItemImage
                          item={item}
                          typeInfo={itemTypes.find(t => t.name === item.type)}
                        />

                        {kind !== "equipment" && item.quantity === 0 && (
                          <div className="absolute inset-0 bg-white/10 flex items-center justify-center z-10">
                            <Badge variant="destructive" className="text-sm font-bold shadow-sm">ESAURITO</Badge>
                          </div>
                        )}
                      </div>

                      {/* Dettagli */}
                      <div className="flex-1 p-3 sm:p-4 flex flex-col gap-2">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mb-1">{item.code}</p>
                            <h3 className="font-bold text-slate-900 dark:text-white line-clamp-2 leading-tight" title={item.name}>
                              {item.name}
                              {item.model && <span className="text-slate-500 dark:text-slate-400 font-medium ml-1">({item.model})</span>}
                            </h3>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1 mt-auto pt-2">
                          <Badge variant="secondary" className="text-[10px] font-normal text-slate-600 dark:text-slate-400">
                            {item.brand}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px] font-normal text-slate-600 dark:text-slate-400">
                            {item.type}
                          </Badge>
                          {kind === "equipment" && (
                            <div className="ml-auto flex flex-col items-end gap-0.5 text-right text-[11px]">
                              {item.availableCount != null && <span className="font-semibold text-slate-700 dark:text-slate-200">Disponibili: {item.availableCount.toLocaleString('it-IT', { maximumFractionDigits: 2 })}</span>}
                              {item.location && <span className="text-slate-500 dark:text-slate-400">{item.location}</span>}
                              {item.nextCheckDate && <span className={checkDateInfo(item.nextCheckDate).cls}>Verifica: {checkDateInfo(item.nextCheckDate).label}</span>}
                            </div>
                          )}
                          {kind !== "equipment" && <div className="ml-auto text-right flex flex-col items-end gap-1">
                            {item.coefficient !== 1 ? (
                              <>
                                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium mr-1">
                                  {(item.quantity / item.coefficient).toLocaleString('it-IT', { maximumFractionDigits: 2 , useGrouping: true})} pz =
                                </span>
                                <Badge variant="outline" className={
                                  item.quantity === 0 ? "text-red-600 border-red-200 bg-red-50" :
                                    item.quantity <= item.minStock ? "text-amber-600 border-amber-200 bg-amber-50" :
                                      "text-slate-600"
                                }>
                                  {item.quantity.toLocaleString('it-IT', { maximumFractionDigits: 2 , useGrouping: true})} {item.unit}
                                </Badge>
                              </>
                            ) : (
                              <Badge variant="outline" className={
                                item.quantity === 0 ? "text-red-600 border-red-200 bg-red-50" :
                                  item.quantity <= item.minStock ? "text-amber-600 border-amber-200 bg-amber-50" :
                                    "text-slate-600"
                              }>
                                {item.quantity.toLocaleString('it-IT', { maximumFractionDigits: 2 , useGrouping: true})} {item.unit}
                              </Badge>
                            )}
                            {vanMap.get(item.id) ? (
                              <Badge variant="outline" className="text-[10px] text-blue-600 border-blue-300 bg-blue-50 dark:bg-blue-900/20">
                                🚚 {vanMap.get(item.id)!.toLocaleString('it-IT', { maximumFractionDigits: 2, useGrouping: true })} furgoni
                              </Badge>
                            ) : null}
                            {(() => {
                              const pending = pendingMap.get(item.id);
                              if (!pending || (pending.uscita === 0 && pending.reso === 0)) return null;
                              return (
                                <>
                                  {pending.uscita > 0 && (
                                    <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-300 bg-amber-50 dark:bg-amber-900/20">
                                      ↑ {pending.uscita.toLocaleString('it-IT', { maximumFractionDigits: 2 , useGrouping: true})} uscita
                                    </Badge>
                                  )}
                                  {pending.reso > 0 && (
                                    <Badge variant="outline" className="text-[10px] text-green-600 border-green-300 bg-green-50 dark:bg-green-900/20">
                                      ↓ {pending.reso.toLocaleString('it-IT', { maximumFractionDigits: 2 , useGrouping: true})} entrata
                                    </Badge>
                                  )}
                                </>
                              );
                            })()}
                          </div>}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))
            )}
          </div>

          <PaginationControls
            page={page}
            totalPages={totalPages}
            loading={loading}
            onPageChange={setPage}
            totalItems={totalItems}
            itemLabel="articoli"
          />
        </>
      )}

      {/* Pulsante «Aggiungi articolo» sempre visibile (PC) */}
      {(userRole === 'admin' || userRole === 'operativo') && (
        <FloatingAddButton href="/inventory/new" label="Aggiungi articolo" />
      )}

      {/* Scanner Dialog */}
      <Dialog open={isScanning} onOpenChange={setIsScanning}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Scansiona Codice</DialogTitle>
            <DialogDescription>
              Inquadra il codice a barre o il QR code per cercare l&apos;articolo.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
            <div id="reader" className="w-full"></div>
          </div>
        </DialogContent>
      </Dialog>
      <QuickAliasDialog item={aliasTarget} onClose={() => setAliasTarget(null)} />
      <ItemCodesDialog item={codesTarget} onClose={() => setCodesTarget(null)} />
    </DashboardLayout>
  );
}
