"use client";

import { usePasteImage } from "@/hooks/usePasteImage";
import { FloatingAddButton } from "@/components/ui/floating-add-button";
import { useState, useEffect, useRef } from "react";
import { confirmDialog } from "@/components/ui/confirm-host";
import { useParams, useRouter } from "next/navigation";
import { openWithChoice } from "@/lib/context-menu/open-choice";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Save, Trash2, Upload, QrCode, Plus, Minus, FileText, AlertTriangle, Copy, RotateCcw, ArrowUpRight, ArrowDownRight } from "lucide-react";
import {
  InventoryItem
} from "@/lib/mock-data";
import {
  inventoryApi,
  movementsApi,
  jobsApi,
  brandsApi,
  itemTypesApi,
  unitsApi,
  inventorySupplierCodesApi,
  suppliersApi,
  supplierGroupsApi,
  Movement,
  Job,
  Brand,
  ItemType,
  Unit,
  InventorySupplierCode,
  Supplier
} from "@/lib/api";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import QRCode from "react-qr-code";
import Barcode from "react-barcode";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import Link from "next/link";
import { useAuth } from "@/components/auth-provider";
import { Loader2, Pencil, X } from "lucide-react";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { NotchTabs, NotchActions, NotchButton, NotchHelp } from "@/components/ui/notch-tabs";
import { ActionsMenu } from "@/components/ui/actions-menu";
import { Layers, History, BarChart3 } from "lucide-react";
import { ItemLots } from "@/components/inventory/ItemLots";
import { ItemAliases } from "@/components/inventory/ItemAliases";
import { ItemStats } from "@/components/inventory/ItemStats";
import { PageControls, paginate } from "@/components/ui/page-controls";
import { supabase } from "@/lib/supabase";
import { inventoryCountsApi, type ItemDiscrepancy, type ItemCountPhoto } from "@/lib/services/inventory-counts";
import { discrepancyFromDiff, sumDiscrepancies } from "@/components/inventory/count/review-utils";
import { FieldTip } from "@/components/ui/field-tip";
import { DuplicateItemsNotice } from "@/components/inventory/DuplicateItemsNotice";
import { HelpTip } from "@/components/ui/help-tip";
import dynamic from "next/dynamic";
import { loadNotesService } from "@/lib/services/load-notes";
import { vansService } from "@/lib/services/vans";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { isEquipmentType, checkDateInfo } from "@/lib/utils/equipment-check";
const ImageCropper = dynamic(
  () => import("@/components/ui/image-cropper").then((m) => ({ default: m.ImageCropper })),
  { ssr: false, loading: () => null }
);

export default function InventoryDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { userRole } = useAuth();
  const id = params?.id as string;

  const [item, setItem] = useState<InventoryItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [stockValue, setStockValue] = useState<number>(0);
  const [isStockValueComplete, setIsStockValueComplete] = useState(true);
  const [calculatedPieces, setCalculatedPieces] = useState<number>(0);
  const [isCropperOpen, setIsCropperOpen] = useState(false);
  const [tempImageSrc, setTempImageSrc] = useState<string | null>(null);

  // Edit Mode State
  const [isEditing, setIsEditing] = useState(false);
  const [showAddCode, setShowAddCode] = useState(false);
  const [showAddAlias, setShowAddAlias] = useState(false);
  const [lockedAliases, setLockedAliases] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [types, setTypes] = useState<ItemType[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [supplierCodes, setSupplierCodes] = useState<InventorySupplierCode[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [newSupplierCode, setNewSupplierCode] = useState({ supplierId: "", code: "", note: "" });
  const [editForm, setEditForm] = useState<Partial<InventoryItem>>({});
  const [coefficientInput, setCoefficientInput] = useState<string>("1");

  // Movement Form State
  const [isMovementOpen, setIsMovementOpen] = useState(false);
  const [movementType, setMovementType] = useState<'load' | 'unload' | 'purchase' | 'entry' | 'exit' | 'sale'>('load');
  const [movementQty, setMovementQty] = useState<string>("");
  const [movementPieces, setMovementPieces] = useState<string>("");
  const [movementRef, setMovementRef] = useState("");
  const [movementNotes, setMovementNotes] = useState("");
  const [movementJob, setMovementJob] = useState("");
  const [activeJobs, setActiveJobs] = useState<Job[]>([]);
  const [submittingMovement, setSubmittingMovement] = useState(false);

  // Lots State
  const [lotsData, setLotsData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState("lots");
  const [showCodes, setShowCodes] = useState(false);
  const [movementsPage, setMovementsPage] = useState(1);
  const [jobUsage, setJobUsage] = useState<{ jobs: number; quantity: number } | null>(null);

  // Pending notes for this item
  const [vanQty, setVanQty] = useState(0);
  const [pendingQty, setPendingQty] = useState<{ uscita: number; reso: number }>({ uscita: 0, reso: 0 });

  // Helper to handle pieces/quantity change
  const handleMovementPiecesChange = (val: string) => {
    setMovementPieces(val);
    if (!val) {
      setMovementQty("");
      return;
    }
    const p = parseFloat(val);
    if (!isNaN(p) && item) {
      setMovementQty((p * item.coefficient).toFixed(2));
    }
  };

  const handleMovementQtyChange = (val: string) => {
    setMovementQty(val);
    if (!val) {
      setMovementPieces("");
      return;
    }
    const q = parseFloat(val);
    if (!isNaN(q) && item && item.coefficient) {
      setMovementPieces((q / item.coefficient).toFixed(2));
    }
  };

  // Load lots data
  const loadLots = async () => {
    if (!id) return;
    try {
      const data = await inventoryApi.getLotsForItem(id);
      setLotsData(data);
    } catch (err) {
      console.error("Error loading lots:", err);
    }
  };

  // Load data
  const loadData = async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);

      // 1. Load Item (Critical)
      try {
        const itemData = await inventoryApi.getById(id);
        setItem(itemData);
        // Alias nati dal collegamento di altri articoli (non si tolgono a mano)
        inventoryApi.getLinkedClones(id).then(c => setLockedAliases(c.flatMap(x => x.linkedAliases))).catch(() => setLockedAliases([]));

        // Unblock UI immediately after item is loaded
        setLoading(false);

        // Valore stock: parte in parallelo al resto, senza bloccare la pagina
        void (async () => {
        try {
          const batches = await inventoryApi.getAvailableBatches(id);
          let val = 0;
          let complete = true;
          let totalPieces = 0;

          batches.forEach(b => {
            if (b.remainingQty > 0) {
              if (b.price !== undefined && b.price !== null) {
                val += b.remainingQty * b.price;
              } else {
                complete = false; // Batch without price
              }
            }
            // Sum pieces from all batches
            if (b.remainingPieces !== undefined && b.remainingPieces !== null) {
              totalPieces += b.remainingPieces;
            }
          });

          setStockValue(val);
          setIsStockValueComplete(complete);
          setCalculatedPieces(totalPieces);
        } catch (e) {
          console.error("Error calculating stock value", e);
          setIsStockValueComplete(false);
        }
        })();

      } catch (err: any) {
        console.error("Error loading item:", err);
        throw new Error(err.message || "Impossibile caricare l'articolo");
      }

      // 2. Load History & Jobs & Aux Data (Non-critical)
      try {
        // Load history first as it is displayed immediately
        inventoryApi.getHistory(id).then(data => { setMovements(data); setMovementsPage(1); }).catch(console.error);

        // Commesse in cui l'articolo si trova adesso
        supabase.from("job_inventory").select("quantity").eq("item_id", id).gt("quantity", 0)
          .then(({ data }) => setJobUsage({ jobs: (data || []).length, quantity: (data || []).reduce((s, r) => s + Number(r.quantity || 0), 0) }));

        // Load lots data
        loadLots();

        // Load pending notes quantities for this item
        loadNotesService.getAll({ status: 'pending' }).then(notes => {
          let uscita = 0, reso = 0;
          notes.forEach(note => {
            note.items.forEach(noteItem => {
              if (noteItem.inventoryId === id) {
                if (note.noteType === 'uscita') uscita += noteItem.quantity;
                else reso += noteItem.quantity;
              }
            });
          });
          setPendingQty({ uscita, reso });
        }).catch(console.error);

        // Quantità di questo articolo sui furgoni (somma di tutti)
        vansService.getTotalsByItem().then(t => setVanQty(t.get(id) || 0)).catch(console.error);

        // Load auxiliary data for forms in background
        const [jobsData, brandsData, typesData, unitsData, supplierCodesData, suppliersData, hiddenSupplierIds] = await Promise.all([
          jobsApi.getAll(),
          brandsApi.getAll(),
          itemTypesApi.getAll(),
          unitsApi.getAll(),
          inventorySupplierCodesApi.getByItemId(id),
          suppliersApi.getAll(),
          supplierGroupsApi.getHiddenFromPurchasesIds()
        ]);

        setActiveJobs(jobsData.filter(j => j.status === 'active'));
        setBrands(brandsData);
        setTypes(typesData);
        setUnits(unitsData);
        setSupplierCodes(supplierCodesData);
        setSuppliers(suppliersData.filter(s => !hiddenSupplierIds.includes(s.id)));
      } catch (err) {
        console.warn("Error loading auxiliary data:", err);
        // Don't block the page if history fails
      }

    } catch (error: any) {
      console.error("Error loading data:", error);
      setError(error.message || "Errore durante il caricamento dei dati");
      setLoading(false); // Ensure loading is disabled on error
    }
    // finally { setLoading(false); } // Removed finally as we set it earlier
  };

  useEffect(() => {
    loadData();
  }, [id]);

  // Conte inventario attive (in revisione o chiuse): la discrepanza e' la SOMMA delle loro differenze, rispetto al magazzino
  const [countDiscrepancies, setCountDiscrepancies] = useState<ItemDiscrepancy[]>([]);
  const [countPhotos, setCountPhotos] = useState<ItemCountPhoto[]>([]);
  useEffect(() => {
    let alive = true;
    inventoryCountsApi.getDiscrepancies(id as string).then(c => { if (alive) setCountDiscrepancies(c); }).catch(() => { });
    inventoryCountsApi.getItemPhotos(id as string).then(c => { if (alive) setCountPhotos(c); }).catch(() => { });
    return () => { alive = false; };
  }, [id]);

  const handleEdit = () => {
    if (item) {
      setEditForm({
        name: item.name,
        brand: item.brand,
        type: item.type,
        model: item.model,
        supplierCode: item.supplierCode,
        minStock: item.minStock,
        unit: item.unit,
        coefficient: item.coefficient,
        packQuantity: item.packQuantity ?? null,
        description: item.description,
        location: item.location,
        availableCount: item.availableCount ?? null,
        nextCheckDate: item.nextCheckDate ?? null
      });
      setCoefficientInput(item.coefficient != null ? String(item.coefficient) : "1");
      setIsEditing(true);
    }
  };

  // «Modifica» dal tasto destro sull'elenco articoli apre la scheda già in modifica (?edit=1)
  const editRequested = useRef(false);
  useEffect(() => {
    if (editRequested.current || !item) return;
    if (new URLSearchParams(window.location.search).get("edit") !== "1") return;
    const t = setTimeout(() => {
      if (editRequested.current) return;
      editRequested.current = true;
      handleEdit();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditForm({});
  };

  const handleSaveEdit = async () => {
    if (!item) return;
    setIsSaving(true);
    try {
      // Validate
      if (!editForm.name || !editForm.brand || !editForm.type) {
        alert("Compila i campi obbligatori (Nome, Marca, Tipo)");
        return;
      }

      if (editForm.coefficient !== undefined && editForm.coefficient <= 0) {
        alert("Il coefficiente deve essere maggiore di 0");
        return;
      }

      if (editForm.minStock !== undefined && editForm.minStock < 0) {
        alert("La scorta minima non può essere negativa");
        return;
      }

      await inventoryApi.update(item.id, {
        ...editForm
      });

      // Refresh
      const updatedItem = { ...item, ...editForm };
      setItem(updatedItem as InventoryItem);
      setIsEditing(false);
    } catch (error) {
      console.error("Failed to update item", error);
      alert("Errore durante il salvataggio");
    } finally {
      setIsSaving(false);
    }
  };

  // Handle Delete Item
  const handleDelete = async () => {
    if (!item) return;
    try {
      await inventoryApi.delete(item.id);
      router.push('/inventory');
    } catch (error: any) {
      console.error("Failed to delete item", error);
      alert(error?.message || "Errore durante l'eliminazione.");
    } finally {
      setDeleteDialogOpen(false);
    }
  };

  const handleAddSupplierCode = async () => {
    if (!item || !newSupplierCode.code) return;
    try {
      const added = await inventorySupplierCodesApi.create({
        inventoryId: item.id,
        code: newSupplierCode.code,
        supplierId: newSupplierCode.supplierId || undefined,
        note: newSupplierCode.note
      });
      setSupplierCodes([added, ...supplierCodes]);
      setNewSupplierCode({ supplierId: "", code: "", note: "" });
    } catch (error) {
      console.error("Failed to add code", error);
      alert("Errore durante l'aggiunta del codice");
    }
  };

  const handleDeleteSupplierCode = async (codeId: string) => {
    if (!await confirmDialog("Eliminare questo codice?")) return;
    try {
      await inventorySupplierCodesApi.delete(codeId);
      setSupplierCodes(supplierCodes.filter(c => c.id !== codeId));
    } catch (error) {
      console.error("Failed to delete code", error);
      alert("Errore durante l'eliminazione");
    }
  };

  // Apre il ritaglio con il file scelto (o incollato)
  const openCropperWithFile = (file: File) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      setTempImageSrc(reader.result?.toString() || "");
      setIsCropperOpen(true);
    });
    reader.readAsDataURL(file);
  };

  // Handle Image Upload
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && item) {
      openCropperWithFile(file);
      e.target.value = "";
    }
  };

  // Ctrl+V: incolla un'immagine copiata (solo admin e operativo, e se il ritaglio non e' gia' aperto)
  usePasteImage(
    (file) => { if (item) openCropperWithFile(file); },
    !!item && (userRole === "admin" || userRole === "operativo") && !isCropperOpen,
  );

  const handleCropComplete = async (croppedFile: File) => {
    if (!item) return;
    try {
      const imageUrl = await inventoryApi.uploadImage(croppedFile);

      // Update item with new image URL
      await inventoryApi.update(item.id, { image: imageUrl });

      // Update local state
      setItem({ ...item, image: imageUrl });
      alert("Immagine caricata con successo!");
    } catch (error) {
      console.error("Image upload failed", error);
      alert("Errore caricamento immagine");
    }
  };

  const handleRemoveImage = async () => {
    if (!item || !item.image) return;
    if (!await confirmDialog("Sei sicuro di voler rimuovere l'immagine dell'articolo?")) return;

    try {
      await inventoryApi.update(item.id, { image: "" });
      setItem({ ...item, image: "" });
    } catch (error) {
      console.error("Failed to remove image", error);
      alert("Errore durante la rimozione dell'immagine");
    }
  };

  // Handle Movement Submit
  const handleMovementSubmit = async () => {
    if (!item) return;

    const qtyCheck = parseFloat(movementQty);
    if (isNaN(qtyCheck) || qtyCheck <= 0) {
      alert("La quantità deve essere maggiore di 0");
      return;
    }

    if (movementType === 'unload') {
      // Check pieces first (source of truth)
      if (movementPieces && item.pieces !== undefined && parseFloat(movementPieces) > item.pieces) {
        alert(`Non puoi scaricare più pezzi di quelli disponibili (${item.pieces})!`);
        return;
      }
      // Fallback to quantity check
      if (qtyCheck > item.quantity) {
        alert("Non puoi scaricare più quantità di quella disponibile!");
        return;
      }
    }

    try {
      setSubmittingMovement(true);

      const piecesVal = parseFloat(movementPieces);
      const qtyVal = qtyCheck;

      if (isNaN(qtyVal) || qtyVal <= 0) {
        alert("Inserire una quantità valida");
        return;
      }

      // 1. Create movement record
      await movementsApi.create({
        itemId: item.id,
        type: movementType,
        quantity: qtyVal,
        pieces: isNaN(piecesVal) ? undefined : piecesVal,
        coefficient: item.coefficient,
        reference: movementRef || "Manuale",
        notes: movementNotes,
        jobId: movementType === 'unload' ? movementJob : undefined
      });

      // 2. Reload data (Trigger will update stock)
      setIsMovementOpen(false);
      setMovementQty("");
      setMovementPieces("");
      setMovementRef("");
      setMovementNotes("");
      setMovementJob("");

      // Wait a bit for trigger
      setTimeout(() => loadData(), 500);

    } catch (error) {
      console.error("Error creating movement:", error);
      alert("Errore durante la registrazione del movimento");
    } finally {
      setSubmittingMovement(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex h-full items-center justify-center">
          <p>Caricamento...</p>
        </div>
      </DashboardLayout>
    );
  }

  if (!item) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center h-[50vh] gap-4">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            {error ? "Errore di Caricamento" : "Articolo non trovato"}
          </h2>
          {error && (
            <p className="text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 px-4 py-2 rounded-md max-w-md text-center">
              {error}
            </p>
          )}
          <div className="flex gap-4">
            <Link href="/inventory">
              <Button variant="outline">
                <ArrowLeft className="mr-2 h-4 w-4" /> Torna all'Inventario
              </Button>
            </Link>
            {error && (
              <Button onClick={loadData}>
                Riprova
              </Button>
            )}
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // Logic for Stock Status
  const getStatus = (qty: number, min: number) => {
    if (qty === 0) return { label: "Esaurito", color: "bg-red-100 text-red-700 border-red-200" };
    if (qty <= min) return { label: "Basse Scorte", color: "bg-amber-100 text-amber-700 border-amber-200" };
    return { label: "Disponibile", color: "bg-green-100 text-green-700 border-green-200" };
  };

  const status = getStatus(item.quantity, item.minStock);

  // Senza foto si usa l'immagine della tipologia, poi il segnaposto
  const typeImage = types.find(t => t.name === item.type)?.imageUrl || "/placeholder.svg";
  // Ultimo acquisto con prezzo, dai lotti già caricati
  const lastPurchase = ((lotsData?.lots || []) as { price?: number; date: string }[])
    .filter(l => l.price != null && l.price > 0)
    .reduce<{ price: number; date: string } | null>((best, l) => (!best || new Date(l.date) > new Date(best.date) ? { price: l.price as number, date: l.date } : best), null);

  const statCards = (
        <div className={isEditing ? "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5" : "grid grid-cols-1 gap-3 sm:grid-cols-2"}>
          <Card>
            <CardContent className="space-y-1.5 p-3">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs">Quantità disponibile</Label>
                <span className={`rounded-md border px-1.5 py-0 text-[10px] font-bold ${status.color}`}>{status.label}</span>
              </div>
              <div className="text-2xl font-bold leading-none text-blue-700 dark:text-blue-300">
                {item.quantity.toLocaleString('it-IT', { maximumFractionDigits: 2, useGrouping: true })} <span className="text-sm font-normal text-blue-500 dark:text-blue-400">{item.unit}</span>
              </div>
              <div className="text-[11px] leading-tight text-slate-500 dark:text-slate-400">
                {item.coefficient !== 1
                  ? `${calculatedPieces > 0 ? calculatedPieces.toLocaleString('it-IT', { maximumFractionDigits: 2, useGrouping: true }) : (item.quantity / item.coefficient).toLocaleString('it-IT', { maximumFractionDigits: 2, useGrouping: true })} pezzi fisici`
                  : `1 ${item.unit} = 1 pezzo`}
                {jobUsage && (
                  <> · {jobUsage.jobs > 0
                    ? `in ${jobUsage.jobs} ${jobUsage.jobs === 1 ? 'commessa' : 'commesse'} (${jobUsage.quantity.toLocaleString('it-IT', { maximumFractionDigits: 2 })} ${item.unit})`
                    : 'in nessuna commessa'}</>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-1.5 p-3">
              <Label className="text-xs">Da processare (note di carico)</Label>
              <div className="space-y-0.5 rounded-md border border-amber-100 bg-amber-50 px-2.5 py-1.5 dark:border-amber-800 dark:bg-amber-900/20">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1 text-amber-700 dark:text-amber-300"><ArrowUpRight className="h-3 w-3" /> Uscita</span>
                  <span className={`font-bold ${pendingQty.uscita > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-slate-400 dark:text-slate-500'}`}>
                    {pendingQty.uscita > 0 ? `${pendingQty.uscita.toLocaleString('it-IT', { maximumFractionDigits: 2, useGrouping: true })} ${item.unit}` : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1 text-green-700 dark:text-green-300"><ArrowDownRight className="h-3 w-3" /> Entrata</span>
                  <span className={`font-bold ${pendingQty.reso > 0 ? 'text-green-700 dark:text-green-300' : 'text-slate-400 dark:text-slate-500'}`}>
                    {pendingQty.reso > 0 ? `${pendingQty.reso.toLocaleString('it-IT', { maximumFractionDigits: 2, useGrouping: true })} ${item.unit}` : '—'}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-1.5 p-3">
              <Label className="text-xs">Sui furgoni</Label>
              <div className="flex items-center justify-between rounded-md border border-blue-100 bg-blue-50 px-2.5 py-1.5 text-xs dark:border-blue-800 dark:bg-blue-900/20">
                <Link href="/load-notes?vista=furgoni" className="text-blue-700 hover:underline dark:text-blue-300">Totale nei furgoni</Link>
                <span className={`font-bold ${vanQty > 0 ? 'text-blue-700 dark:text-blue-300' : 'text-slate-400 dark:text-slate-500'}`}>
                  {vanQty > 0 ? `${vanQty.toLocaleString('it-IT', { maximumFractionDigits: 2, useGrouping: true })} ${item.unit}` : '—'}
                </span>
              </div>
            </CardContent>
          </Card>

          {(userRole === 'admin' || userRole === 'operativo') && (
            <Card>
              <CardContent className="space-y-1.5 p-3">
                <Label className="text-xs">Valore stock attuale</Label>
                <div className="text-2xl font-bold leading-none text-slate-700 dark:text-slate-300">
                  {stockValue.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', useGrouping: true })}
                </div>
                {lastPurchase && (
                  <div className="text-[11px] leading-tight text-slate-500 dark:text-slate-400">
                    Ultimo acquisto: <span className="font-medium">{lastPurchase.price.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' })}/{item.unit}</span> del {new Date(lastPurchase.date).toLocaleDateString('it-IT')}
                  </div>
                )}
                {!isStockValueComplete && (
                  <div className="flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-800 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>Dati costo incompleti (valore parziale)</span>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {(userRole === 'admin' || userRole === 'operativo') && (
            <Card>
              <CardContent className="space-y-1.5 p-3">
                <Label className="text-xs font-semibold text-blue-600">Discrepanze inventario</Label>
                {(() => {
                  const countRows = countDiscrepancies.filter(c => c.kind === "count")
                  if (countRows.length === 0) {
                    return <p className="text-xs text-slate-500 dark:text-slate-400">Nessuna discrepanza registrata: l&apos;articolo non è in nessuna conta inventario in revisione o chiusa.</p>
                  }
                  const total = sumDiscrepancies(countDiscrepancies)
                  const d = discrepancyFromDiff(total)
                  const fmtDate = (x: string | null) => (x ? x.slice(0, 10).split("-").reverse().join("/") : "")
                  return (
                    <>
                      <div className={`flex items-center justify-between rounded-md border px-2 py-1.5 text-sm font-bold ${d.kind === "nessuna"
                        ? "border-green-200 bg-green-50 text-green-700 dark:border-green-800 dark:bg-green-900/30 dark:text-green-300"
                        : d.kind === "eccesso"
                          ? "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-900/30 dark:text-red-300"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"}`}>
                        <span>{d.text}</span>
                        {d.kind !== "nessuna" && <span className="text-xs font-medium">{item.unit}</span>}
                      </div>
                      <div className="space-y-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs text-blue-800 dark:border-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                        <div className="font-medium">{countRows.length > 1 ? `Somma di ${countRows.length} conte:` : "Deriva dalla conta:"}</div>
                        {countRows.map(c => (
                          <div key={c.refId}>
                            «{c.label}» ({fmtDate(c.referenceDate)}{c.status !== "chiusa" ? ", in revisione" : ""}): contati <b>{c.countedPieces ?? "—"}</b> · sistema <b>{c.systemPieces ?? "—"}</b> → {discrepancyFromDiff(c.diffPieces).text}
                          </div>
                        ))}
                        {countDiscrepancies.filter(c => c.kind === "adjustment").length > 0 && (
                          <div className="border-t border-blue-200 pt-1 dark:border-blue-800">
                            <div className="font-medium">Rettifiche già fatte in bolla:</div>
                            {countDiscrepancies.filter(c => c.kind === "adjustment").map(c => (
                              <div key={c.refId}>
                                {c.docType === "entry" ? "Entrata" : c.docType === "sale" ? "Vendita" : "Uscita"} {c.docNumber ? `n. ${c.docNumber}` : ""} ({fmtDate(c.eventAt)}): {Math.abs(c.diffPieces)} pezzi sistemati
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )
                })()}
                {countPhotos.length > 0 && (
                  <div>
                    <div className="mb-1 text-[10px] font-medium text-slate-500">Foto scattate durante le conte</div>
                    <div className="flex flex-wrap gap-1.5">
                      {countPhotos.map(ph => (
                        <a key={ph.id} href={ph.url} target="_blank" rel="noreferrer" title={ph.countName ? `Conta «${ph.countName}»` : "Foto conta"}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={ph.url} alt="Foto della conta" className="h-12 w-12 rounded border object-cover" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
                <p className="text-[10px] leading-tight text-slate-400 dark:text-slate-500">
                  Il valore è rispetto al magazzino: «Eccesso a sistema» = a sistema c&apos;è più merce di quella trovata (da scaricare); «Difetto a sistema» = la merce trovata è più di quella a sistema (da caricare). Serve per compensare le bolle. Se ci sono più conte attive, i valori si sommano; eliminando una conta la sua parte sparisce.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
  );

  return (
    <>
    <DashboardLayout>
      <ImageCropper
        open={isCropperOpen}
        onOpenChange={setIsCropperOpen}
        imageSrc={tempImageSrc}
        onCropComplete={handleCropComplete}
        title="Ritaglia Foto Articolo"
      />
      <div className="mx-auto max-w-[1700px] space-y-6 pb-20">
        {/* Intestazione: striscia scura con nome, codice e azioni */}
        <div className="space-y-2">
          <Link href="/inventory" className="inline-flex items-center text-sm text-slate-500 hover:text-slate-900 dark:hover:text-slate-300">
            <ArrowLeft className="mr-1 h-4 w-4" /> Inventario
          </Link>
          <NotchTabs
            title={
              <span className="flex flex-wrap items-baseline gap-x-2">
                <span>{item.name}</span>
                {item.model && <span className="font-normal normal-case text-slate-300">({item.model})</span>}
                <span className="font-mono text-xs font-normal normal-case tracking-normal text-slate-400">{item.code}</span>
              </span>
            }
          >
            {(userRole === 'admin' || userRole === 'operativo') && (
              <NotchActions>
                {isEditing ? (
                  <>
                    <NotchButton type="button" onClick={handleCancelEdit} disabled={isSaving}>
                      <X /> Annulla
                    </NotchButton>
                    <NotchButton
                      type="button" onClick={handleSaveEdit} disabled={isSaving}
                      className="border-blue-700 bg-blue-600 text-white hover:bg-blue-700 hover:text-white [&_svg]:text-white"
                    >
                      {isSaving ? <Loader2 className="animate-spin" /> : <Save />} Salva
                    </NotchButton>
                  </>
                ) : (
                  <ActionsMenu rightClick={false} items={[
                    { label: "Modifica", icon: <Pencil />, onClick: handleEdit },
                    { label: "Elimina", icon: <Trash2 />, onClick: () => setDeleteDialogOpen(true), danger: true, hidden: userRole !== 'admin' },
                  ]} />
                )}
              </NotchActions>
            )}
          </NotchTabs>
        </div>

        {isEditing && statCards}

        {isEditing ? (
          <>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* Foto e codici */}
          <div className="space-y-6">
            <Card>
              <CardContent className="space-y-4 p-4">
                {/* Image Section */}
                <div className="aspect-square relative mx-auto w-full max-w-[260px] rounded-md overflow-hidden bg-slate-100 dark:bg-slate-800 border dark:border-slate-700 flex items-center justify-center group">
                  <img
                    src={item.image || typeImage}
                    alt={item.name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      { const img = e.target as HTMLImageElement; img.src = img.src.endsWith(typeImage) || typeImage === "/placeholder.svg" ? "/placeholder.svg" : typeImage; }
                    }}
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    {(userRole === 'admin' || userRole === 'operativo') && (
                      <>
                        <Label htmlFor="image-upload" className="cursor-pointer">
                          <div className="bg-secondary text-secondary-foreground hover:bg-secondary/80 h-9 px-3 rounded-md flex items-center text-sm font-medium shadow-sm">
                            <Upload className="mr-2 h-4 w-4" /> Cambia
                          </div>
                          <Input
                            id="image-upload"
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            onChange={handleImageUpload}
                          />
                        </Label>

                        {item.image && (
                          <Button
                            variant="destructive"
                            size="sm"
                            className="h-9 px-3"
                            onClick={(e) => {
                              e.preventDefault();
                              handleRemoveImage();
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* QR Code & Barcode */}
                <div className="flex flex-col items-center gap-2 border-t pt-3 dark:border-slate-700">
                  <Label className="text-xs text-slate-500 dark:text-slate-400">Codice identificativo</Label>
                  <div className="flex w-full items-center justify-center gap-3">
                    <div className="shrink-0 rounded border bg-white p-1.5 dark:border-slate-700 dark:bg-card">
                      <QRCode value={item.code} size={88} />
                    </div>
                    <div className="min-w-0 overflow-hidden rounded border bg-white p-1.5 dark:border-slate-700 dark:bg-card">
                      <Barcode value={item.code} width={1} height={44} fontSize={10} margin={0} />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Dettagli */}
          <div className="min-w-0 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Dettagli Articolo</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="space-y-2">
                    <Label htmlFor="code" className="flex items-center">
                      Codice Articolo
                      <FieldTip text="Generato automaticamente in ordine progressivo, non è modificabile." />
                    </Label>
                    <Input id="code" value={item.code} readOnly className="bg-slate-50 dark:bg-muted text-slate-500 dark:text-slate-400" />
                    <p className="text-[10px] text-slate-400 dark:text-slate-500">Generato Automaticamente</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="brand">Marca</Label>
                    {isEditing ? (
                      <SearchableSelect
                        options={brands.map((b) => ({ value: b.name, label: b.name }))}
                        value={editForm.brand ?? ""}
                        onValueChange={(val) => setEditForm({ ...editForm, brand: val })}
                        placeholder="Seleziona marca"
                        searchPlaceholder="Scrivi per cercare marca..."
                      />
                    ) : (
                      <Input id="brand" value={item.brand} readOnly className="bg-slate-50 dark:bg-muted" />
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="type">Tipologia</Label>
                    {isEditing ? (
                      <SearchableSelect
                        options={types.map((t) => ({ value: t.name, label: t.name }))}
                        value={editForm.type ?? ""}
                        onValueChange={(val) => setEditForm({ ...editForm, type: val })}
                        placeholder="Seleziona tipo"
                        searchPlaceholder="Scrivi per cercare tipologia..."
                      />
                    ) : (
                      <Input id="type" value={item.type} readOnly className="bg-slate-50 dark:bg-muted" />
                    )}
                  </div>
                  {isEquipmentType(isEditing ? editForm.type : item.type) && (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="availableCount" className="flex items-center">
                          Disponibili
                          <FieldTip text="Quanti pezzi sono disponibili adesso. Lo segni tu a mano (es. comprati 10, disponibili 3)." />
                        </Label>
                        {isEditing ? (
                          <Input id="availableCount" type="number" min={0} step="any" value={editForm.availableCount ?? ""} onChange={(e) => setEditForm({ ...editForm, availableCount: e.target.value === "" ? null : Number(e.target.value) })} />
                        ) : (
                          <Input id="availableCount" value={item.availableCount ?? "—"} readOnly className="bg-slate-50 dark:bg-muted" />
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="location" className="flex items-center">
                          Posizione
                          <FieldTip text="Dove si trova adesso l'attrezzatura (es. Magazzino principale, In uso a Rossi, Cantiere X). Si aggiorna a mano quando cambia." />
                        </Label>
                        {isEditing ? (
                          <Input id="location" placeholder="Es. Magazzino principale, in uso a Rossi..." value={editForm.location ?? ""} onChange={(e) => setEditForm({ ...editForm, location: e.target.value })} />
                        ) : (
                          <Input id="location" value={item.location || "—"} readOnly className="bg-slate-50 dark:bg-muted" />
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="nextCheckDate" className="flex items-center">
                          Prossima verifica
                          <FieldTip text="Data entro cui va fatta la verifica o la revisione. Compare nell'Agenda e nell'avviso del mattino a partire da 60 giorni prima." />
                        </Label>
                        {isEditing ? (
                          <Input id="nextCheckDate" type="date" value={editForm.nextCheckDate ?? ""} onChange={(e) => setEditForm({ ...editForm, nextCheckDate: e.target.value || null })} />
                        ) : (
                          <Input id="nextCheckDate" value={checkDateInfo(item.nextCheckDate).label} readOnly className={`bg-slate-50 dark:bg-muted ${checkDateInfo(item.nextCheckDate).cls}`} />
                        )}
                      </div>
                    </>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="unit">Unità di Misura</Label>
                    {isEditing ? (
                      <SearchableSelect
                        options={units.map((u) => ({ value: u.name, label: u.name }))}
                        value={editForm.unit ?? ""}
                        onValueChange={(val) => setEditForm({ ...editForm, unit: val })}
                        placeholder="Seleziona unità"
                        searchPlaceholder="Scrivi per cercare unità..."
                      />
                    ) : (
                      <Input id="unit" value={item.unit} readOnly className="bg-slate-50 dark:bg-muted" />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="space-y-2">
                    <Label htmlFor="minStock" className="flex items-center">
                      Scorta Minima
                      <FieldTip text={'Sotto questa soglia l\'articolo compare nel filtro "Basse Scorte". Se lasci 0, l\'avviso non scatta mai.'} />
                    </Label>
                    {isEditing ? (
                      <Input
                        id="minStock"
                        type="number"
                        step="0.01"
                        value={editForm.minStock || 0}
                        onChange={(e) => setEditForm({ ...editForm, minStock: parseFloat(e.target.value) })}
                      />
                    ) : (
                      <Input id="minStock" type="number" step="0.01" value={item.minStock} readOnly className="bg-slate-50 dark:bg-muted" />
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="coefficient" className="flex items-center">
                      Coeff. Moltiplicazione
                      <FieldTip text="Converte l'unità di stock in pezzi fisici. Es: una lastra di cartongesso 2500x1200mm equivale a 3 mq; se in stock tieni 1 pezzo (la lastra), il coefficiente è 3." />
                    </Label>
                    {isEditing ? (
                      <div className="space-y-1">
                        <Input
                          id="coefficient"
                          type="number"
                          step="0.01"
                          value={coefficientInput}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setCoefficientInput(raw);
                            const parsed = parseFloat(raw);
                            setEditForm({ ...editForm, coefficient: isNaN(parsed) ? undefined : parsed });
                          }}
                          disabled={userRole !== 'admin'}
                          className={userRole !== 'admin' ? "bg-slate-100 dark:bg-muted" : ""}
                        />
                        {userRole !== 'admin' && (
                          <p className="text-[10px] text-red-400 dark:text-red-500">Modificabile solo da Admin</p>
                        )}
                      </div>
                    ) : (
                      <Input id="coefficient" type="number" step="0.01" value={item.coefficient} readOnly className="bg-slate-50 dark:bg-muted" />
                    )}
                  </div>
                <div className="space-y-2">
                  <Label htmlFor="packQuantity" className="flex items-center">
                    Quantità per confezione
                    <FieldTip text="Quante unità ci sono normalmente in una scatola o confezione (es. 18 ML). Serve a segnalare acquisti con prezzo o quantità che non tornano." />
                  </Label>
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <Input
                        id="packQuantity"
                        type="number"
                        step="0.01"
                        min="0"
                        className="w-40"
                        placeholder="Es. 18"
                        value={editForm.packQuantity ?? ""}
                        onChange={(e) => {
                          const parsed = parseFloat(e.target.value);
                          setEditForm({ ...editForm, packQuantity: isNaN(parsed) || parsed <= 0 ? null : parsed });
                        }}
                      />
                      <span className="text-sm text-slate-500">{item.unit}</span>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-700 dark:text-slate-200">
                      {item.packQuantity ? `${item.packQuantity.toLocaleString('it-IT', { maximumFractionDigits: 2, useGrouping: true })} ${item.unit}` : "Non indicata"}
                    </p>
                  )}
                </div>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name">Nome Prodotto</Label>
                  {isEditing ? (
                    <Input
                      id="name"
                      value={editForm.name || ""}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    />
                  ) : (
                    <Input id="name" value={item.name} readOnly className="bg-slate-50 dark:bg-muted" />
                  )}
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="model" className="flex items-center">
                      Modello / Variante
                      <FieldTip text="Distingue varianti dello stesso prodotto (es. colore, misura, diametro). Usa 'Crea Variante' per clonare questo articolo cambiando solo questo campo." />
                    </Label>
                    {!isEditing && (
                      <Link href={`/inventory/new?cloneId=${item.id}`} title="Crea variante da questo articolo">
                        <Button variant="ghost" size="sm" className="h-6 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 px-2">
                          <Copy className="h-3 w-3 mr-1" />
                          Crea Variante
                        </Button>
                      </Link>
                    )}
                  </div>
                  {isEditing ? (
                    <Input
                      id="model"
                      placeholder="Es. 10mm, DN 50..."
                      value={editForm.model || ""}
                      onChange={(e) => setEditForm({ ...editForm, model: e.target.value })}
                    />
                  ) : (
                    <Input id="model" value={item.model || ""} readOnly className="bg-slate-50 dark:bg-muted" placeholder="-" />
                  )}
                  {isEditing && (
                    <DuplicateItemsNotice name={editForm.name || ""} model={editForm.model || ""} brand={editForm.brand || ""} supplierCode={editForm.supplierCode || ""} excludeId={item.id} />
                  )}
                </div>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="supplierCode" className="flex items-center">
                    Codice Fornitore Principale
                    <FieldTip text="Codice del fornitore principale. Se acquisti lo stesso articolo da più fornitori con codici diversi, aggiungili qui sotto in 'Altri Codici Fornitore'." />
                  </Label>
                  {isEditing ? (
                    <Input
                      id="supplierCode"
                      value={editForm.supplierCode || ""}
                      onChange={(e) => setEditForm({ ...editForm, supplierCode: e.target.value })}
                      placeholder="Codice Fornitore (Opzionale)"
                    />
                  ) : (
                    item.supplierCode ? (
                      <Input id="supplierCode" value={item.supplierCode} readOnly className="bg-slate-50 dark:bg-muted" />
                    ) : (
                      <p className="text-sm text-slate-400 dark:text-slate-500 italic py-2">Nessun codice fornitore specificato</p>
                    )
                  )}
                </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Descrizione</Label>
                  {isEditing ? (
                    <Textarea
                      id="description"
                      value={editForm.description || ""}
                      onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                      className="min-h-[100px]"
                    />
                  ) : (
                    <Textarea
                      id="description"
                      value={item.description}
                      readOnly
                      className="min-h-[100px] bg-slate-50 dark:bg-muted"
                    />
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
          </>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-9">
            {/* Info + colonna codici/QR: l'altezza la decide la scheda info */}
            <div className="grid grid-cols-1 gap-6 lg:col-span-5 lg:grid-cols-5">
            {/* Scheda prodotto: 1/3 */}
            <Card className="lg:col-span-3">
              <CardContent className="space-y-4 p-4">
                <div className="flex flex-wrap items-center justify-center gap-4">
                <div className="h-40 w-40 overflow-hidden rounded-md border bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                  <img
                    src={item.image || typeImage}
                    alt={item.name}
                    className="h-full w-full object-cover"
                    onError={(e) => { { const img = e.target as HTMLImageElement; img.src = img.src.endsWith(typeImage) || typeImage === "/placeholder.svg" ? "/placeholder.svg" : typeImage; } }}
                  />
                </div>
                <div className="rounded-md border bg-white p-2 dark:border-slate-700"><QRCode value={item.code} size={140} /></div>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                  {([
                    ["Marca", item.brand],
                    ["Tipologia", item.type],
                    ["Unità di misura", item.unit],
                    ["Confezione", item.packQuantity ? `${item.packQuantity.toLocaleString('it-IT', { maximumFractionDigits: 2 })} ${item.unit}` : null],
                    ["Scorta minima", item.minStock != null ? String(item.minStock) : null],
                    ["Coeff. moltiplicazione", item.coefficient !== 1 ? String(item.coefficient) : null],
                    ["Modello / variante", item.model],
                    ["Codice fornitore", item.supplierCode],
                    ["Codice articolo", item.code],
                  ] as [string, string | null | undefined][]).filter(([, v]) => v).map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <p className="text-[11px] text-slate-400 dark:text-slate-500">{label}</p>
                      <p className="break-words text-sm text-slate-900 dark:text-slate-100">{value}</p>
                    </div>
                  ))}
                </div>
                {item.description && (
                  <div>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">Descrizione</p>
                    <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">{item.description}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Altri codici fornitore e QR sotto: insieme non superano la scheda info */}
            <div className="relative lg:col-span-2">
              <div className="flex flex-col gap-6 lg:absolute lg:inset-0">
                <Card className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                  <CardHeader><CardTitle className="text-base">Altri Codici Fornitore</CardTitle></CardHeader>
                  <CardContent className="space-y-2">
                    {supplierCodes.length === 0 && (
                      <p className="text-sm text-slate-400">Nessun altro codice. Usa il pulsante + in basso per aggiungerne uno.</p>
                    )}
                    {supplierCodes.map(code => (
                      <div key={code.id} className="flex items-center justify-between rounded border bg-slate-50 p-2.5 text-sm dark:border-slate-700 dark:bg-muted">
                        <div className="flex flex-col">
                          <span className="font-mono font-bold">{code.code}</span>
                          {code.supplierName && <span className="text-xs text-slate-500 dark:text-slate-400">{code.supplierName}</span>}
                        </div>
                        {(userRole === 'admin' || userRole === 'operativo') && (
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500" onClick={() => handleDeleteSupplierCode(code.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Altri nomi (alias): si aggiungono dal pulsante + in basso */}
            <ItemAliases
                itemId={item.id}
                aliases={item.aliases ?? []}
                lockedAliases={lockedAliases}
                canEdit={userRole === 'admin' || userRole === 'operativo'}
                onChange={(aliases) => setItem(prev => (prev ? { ...prev, aliases } : prev))}
                addOpen={showAddAlias}
                onAddOpenChange={setShowAddAlias}
              />
            </div>

            {/* Le altre schede: nello spazio che avanza */}
            <div className="lg:col-span-4">
              {statCards}
            </div>
          </div>
        )}

        {(userRole === 'admin' || userRole === 'operativo') && !isEditing && (
          <FloatingAddButton actions={[{ label: "Aggiungi codice fornitore", onClick: () => setShowAddCode(true) }, { label: "Aggiungi alias", onClick: () => setShowAddAlias(true) }]} />
        )}

        <Dialog open={showAddCode} onOpenChange={setShowAddCode}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Nuovo codice fornitore</DialogTitle>
              <DialogDescription>Un altro codice con cui questo articolo è venduto da un fornitore.</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Nuovo codice" value={newSupplierCode.code} onChange={(e) => setNewSupplierCode({ ...newSupplierCode, code: e.target.value })} />
              <SearchableSelect
                options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
                value={newSupplierCode.supplierId}
                onValueChange={(val) => setNewSupplierCode({ ...newSupplierCode, supplierId: val })}
                placeholder="Fornitore"
                searchPlaceholder="Scrivi per cercare fornitore..."
              />
              <div className="flex justify-end">
                <Button onClick={async () => { await handleAddSupplierCode(); setShowAddCode(false); }} disabled={!newSupplierCode.code}>
                  <Plus className="mr-1 h-4 w-4" /> Aggiungi
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

            {/* Tabs: Lotti / Storico Movimenti */}
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <NotchTabs
                title="Dettaglio articolo"
                items={[
                  { value: "lots", label: "Lotti", icon: <Layers /> },
                  { value: "movements", label: "Storico Movimenti", icon: <History /> },
                  { value: "stats", label: "Statistiche", icon: <BarChart3 /> },
                ]}
                value={activeTab}
                onValueChange={setActiveTab}
              >
                <NotchHelp
                  title="Lotti e movimenti"
                  lines={[
                    "Lotti: lo stock è tracciato per lotto d'acquisto con logica FIFO, si consuma prima il lotto più vecchio. Se una quantità non risulta assegnata a nessun lotto, puoi riassegnarla da qui.",
                    "Storico Movimenti: ogni riga è un movimento di magazzino. Carico/Entrata aumentano lo stock, Scarico/Uscita/Vendita/Reso al Fornitore lo diminuiscono. Un movimento «Fittizio» pareggia i conti senza spostare merce reale.",
                    "Statistiche: andamento e consumi dell'articolo.",
                  ]}
                />
              </NotchTabs>

              <TabsContent value="lots" className="mt-4">
                {lotsData ? (
                  <ItemLots
                    itemId={id}
                    itemUnit={item.unit}
                    lots={lotsData.lots}
                    untrackedQuantity={lotsData.untrackedQuantity}
                    untrackedPieces={lotsData.untrackedPieces}
                    onReassignComplete={() => {
                      loadData();
                      loadLots();
                    }}
                  />
                ) : (
                  <Card>
                    <CardContent className="py-8 text-center text-slate-400 dark:text-slate-500">
                      Caricamento lotti...
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="movements" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Storico Movimenti</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Data</TableHead>
                          <TableHead>Tipo</TableHead>
                          <TableHead>Riferimento</TableHead>
                          <TableHead>Commessa</TableHead>
                          <TableHead>Pezzi</TableHead>
                          <TableHead className="text-right">Quantità</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {movements.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={6} className="text-center text-slate-400 py-6">
                              Nessun movimento registrato
                            </TableCell>
                          </TableRow>
                        ) : (
                          paginate(movements, movementsPage).map((move) => {
                            const isPositive = move.quantity > 0;
                            // Documento del movimento: la bolla (DDT) di movimentazione, oppure la bolla di acquisto
                            const moveHref = move.deliveryNoteId ? `/movements/${move.deliveryNoteId}`
                              : (move.type === 'purchase' || move.type === 'return_to_supplier') && move.purchaseId ? `/purchases/${move.purchaseId}` : null;
                            let typeLabel: string = move.type;
                            let typeColor: string = "bg-slate-500";

                            switch (move.type) {
                              case 'purchase':
                                typeLabel = "Acquisto";
                                typeColor = "bg-blue-600";
                                if (move.jobId) {
                                  typeLabel = "Acquisto (Cantiere)";
                                  typeColor = "bg-purple-600";
                                }
                                break;
                              case 'entry':
                                typeLabel = "Entrata";
                                typeColor = "bg-green-600";
                                break;
                              case 'load':
                                typeLabel = "Carico";
                                typeColor = "bg-green-600";
                                break;
                              case 'exit':
                                typeLabel = "Uscita";
                                typeColor = "bg-red-600";
                                break;
                              case 'unload':
                                typeLabel = "Scarico";
                                typeColor = "bg-red-600";
                                break;
                              case 'sale':
                                typeLabel = "Vendita";
                                typeColor = "bg-red-600";
                                break;
                              case 'return_to_supplier':
                                typeLabel = "Reso al Fornitore";
                                typeColor = "bg-red-700";
                                break;
                              default:
                                typeLabel = move.type;
                                typeColor = "bg-slate-500";
                                break;
                            }

                            if (move.isFictitious) {
                              typeColor = "bg-orange-500";
                            }

                            return (
                              <TableRow
                                key={move.id}
                                className={`${move.isFictitious ? "bg-orange-50/50" : ""} ${moveHref ? "cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20" : ""}`}
                                {...(moveHref ? { "data-ctx-href": moveHref, onClick: (e: React.MouseEvent) => openWithChoice(e, moveHref), title: "Apri il documento" } : {})}
                              >
                                <TableCell>
                                  <div className="flex flex-col">
                                    <span className="font-medium">
                                      {new Date(move.date).toLocaleDateString('it-IT')}
                                    </span>
                                    <span className="text-xs text-slate-400">
                                      {new Date(move.date).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <Badge className={`${typeColor} hover:${typeColor}`}>
                                      {typeLabel}
                                    </Badge>
                                    {move.isFictitious && (
                                      <Badge variant="outline" className="border-orange-500 text-orange-600 bg-orange-50 text-[10px] h-5 px-1">
                                        Fittizio
                                      </Badge>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <div className="font-mono text-sm">{move.reference}</div>
                                  {move.notes && <div className="text-xs text-slate-500 max-w-[200px] truncate" title={move.notes}>{move.notes}</div>}
                                </TableCell>
                                <TableCell>
                                  {move.jobCode ? (
                                    <div className="flex flex-col">
                                      <span className="font-medium text-sm text-blue-600">{move.jobCode}</span>
                                      <span className="text-[10px] text-slate-500 truncate max-w-[150px]" title={move.jobDescription}>
                                        {move.jobDescription}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-slate-300 text-xs">-</span>
                                  )}
                                </TableCell>
                                <TableCell>
                                  {move.pieces ? (
                                    <span className="font-mono">{move.pieces}</span>
                                  ) : (
                                    <span className="text-slate-300">-</span>
                                  )}
                                </TableCell>
                                <TableCell className="text-right">
                                  <span className={`font-bold font-mono ${isPositive ? "text-green-600" : "text-red-600"}`}>
                                    {isPositive ? "+" : ""}{move.quantity.toFixed(2)}
                                  </span>
                                </TableCell>
                              </TableRow>
                            );
                          })
                        )}
                      </TableBody>
                    </Table>
                    <PageControls page={movementsPage} total={movements.length} onPageChange={setMovementsPage} />
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="stats" className="mt-4">
                <ItemStats itemId={id} unit={item.unit} movements={movements} showPrices={userRole === 'admin' || userRole === 'operativo'} />
              </TabsContent>
            </Tabs>

      </div>
    </DashboardLayout>

    <ConfirmDeleteDialog
      open={deleteDialogOpen}
      onOpenChange={setDeleteDialogOpen}
      title="Elimina articolo"
      description={`L'articolo "${item?.name}${item?.model ? ` (${item.model})` : ''}" verrà spostato nel Cestino e potrà essere ripristinato dagli admin entro 30 giorni. L'eliminazione è bloccata se l'articolo ha ancora stock o lotti attivi.`}
      onConfirm={handleDelete}
    />
    </>
  );
}
