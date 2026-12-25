"use client"

import { notify } from "@/lib/notify";
import { confirmDialog } from "@/components/ui/confirm-host";
import { DuplicateItemsNotice } from "@/components/inventory/DuplicateItemsNotice";
import { DUPLICATE_CONFIRM } from "@/lib/services/inventory";
import dynamic from "next/dynamic";
const ImageCropper = dynamic(
  () => import("@/components/ui/image-cropper").then((m) => ({ default: m.ImageCropper })),
  { ssr: false, loading: () => null }
);

import { useState, useEffect, forwardRef, useImperativeHandle } from "react";
import { usePasteImage } from "@/hooks/usePasteImage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Save, Upload, Loader2 } from "lucide-react";
import { brandsApi, itemTypesApi, inventoryApi, unitsApi, Brand, ItemType, Unit } from "@/lib/api";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { FieldTip } from "@/components/ui/field-tip";
import { SearchableSelect } from "@/components/ui/searchable-select";
export interface InventoryFormData {
    code: string;
    name: string;
    model: string;
    brand: string;
    type: string;
    supplierCode: string;
    minStock: string;
    unit: string;
    coefficient: string;
    packQuantity: string;
    description: string;
    image: string;
    variantAttributes?: Record<string, string>; // valori della scheda della tipologia (procedura guidata)
}

// Permette alla procedura guidata di creare l'articolo con gli stessi controlli del pulsante normale
export interface InventoryItemFormHandle {
    submitWith: (overrides: Partial<InventoryFormData>, imageFile?: File | null, confirmDuplicate?: (message: string) => Promise<boolean>) => Promise<boolean>;
    // Valori attuali dei campi (anche quelli modificati a mano), per riaprire la procedura guidata senza perderli
    getValues: () => { data: Omit<InventoryFormData, 'code'>; imageFile: File | null };
}

interface InventoryItemFormProps {
    mode: 'create' | 'edit';
    initialData?: Partial<InventoryFormData>;
    initialCode?: string;
    onSubmit: (data: InventoryFormData, imageFile: File | null) => Promise<void>;
    onCancel: () => void;
    isSubmitting?: boolean;
    presetImageFile?: File | null;
}

export const InventoryItemForm = forwardRef<InventoryItemFormHandle, InventoryItemFormProps>(function InventoryItemForm({
    mode,
    initialData,
    initialCode,
    onSubmit,
    onCancel,
    isSubmitting = false,
    presetImageFile
}, ref) {
    // Reference data
    const [brands, setBrands] = useState<Brand[]>([]);
    const [types, setTypes] = useState<ItemType[]>([]);
    const [units, setUnits] = useState<Unit[]>([]);
    const [loadingData, setLoadingData] = useState(true);

    // Form state
    const [code, setCode] = useState(initialCode || "");
    const [formData, setFormData] = useState<Omit<InventoryFormData, 'code'>>({
        name: initialData?.name || "",
        model: initialData?.model || "",
        brand: initialData?.brand || "",
        type: initialData?.type || "",
        supplierCode: initialData?.supplierCode || "",
        minStock: initialData?.minStock || "0",
        unit: initialData?.unit || "PZ",
        coefficient: initialData?.coefficient || "1.0",
        packQuantity: initialData?.packQuantity || "",
        description: initialData?.description || "",
        image: initialData?.image || "",
        variantAttributes: initialData?.variantAttributes
    });

    const [imageFile, setImageFile] = useState<File | null>(null);
    const [previewImage, setPreviewImage] = useState<string>(initialData?.image || "");

    // Load reference data
    useEffect(() => {
        const loadData = async () => {
            try {
                const [brandsData, typesData, unitsData] = await Promise.all([
                    brandsApi.getAll(),
                    itemTypesApi.getAll(),
                    unitsApi.getAll()
                ]);
                setBrands(brandsData);
                setTypes(typesData);
                setUnits(unitsData);

                // Generate code for new items
                if (mode === 'create' && !initialCode) {
                    try {
                        const nextCode = await inventoryApi.getNextCode();
                        setCode(nextCode);
                    } catch (err) {
                        console.error("Failed to generate code", err);
                        const randomSuffix = crypto.randomUUID().split('-')[0].toUpperCase();
                        setCode(`PPA-${randomSuffix}`);
                    }
                }
            } catch (error) {
                console.error("Failed to load data", error);
                notify.error("Errore nel caricamento dei dati del modulo");
            } finally {
                setLoadingData(false);
            }
        };
        loadData();
    }, [mode, initialCode]);

    // Update form when initial data changes
    useEffect(() => {
        if (initialData) {
            setFormData({
                name: initialData.name || "",
                model: initialData.model || "",
                brand: initialData.brand || "",
                type: initialData.type || "",
                supplierCode: initialData.supplierCode || "",
                minStock: initialData.minStock || "0",
                unit: initialData.unit || "PZ",
                coefficient: initialData.coefficient || "1.0",
                packQuantity: initialData.packQuantity || "",
                description: initialData.description || "",
                image: initialData.image || "",
                variantAttributes: initialData.variantAttributes
            });
            if (initialData.image) {
                setPreviewImage(initialData.image);
            }
        }
    }, [initialData]);

    // Foto scelta nella procedura guidata
    useEffect(() => {
        if (presetImageFile) {
            setImageFile(presetImageFile);
            setPreviewImage(URL.createObjectURL(presetImageFile));
        }
    }, [presetImageFile]);

    const [isCropperOpen, setIsCropperOpen] = useState(false);
    const [tempImageSrc, setTempImageSrc] = useState<string | null>(null);

    // Apre il ritaglio con il file scelto (o incollato)
    const openCropperWithFile = (file: File) => {
        const reader = new FileReader();
        reader.addEventListener("load", () => {
            setTempImageSrc(reader.result?.toString() || "");
            setIsCropperOpen(true);
        });
        reader.readAsDataURL(file);
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            openCropperWithFile(file);
            // Reset input so same file selection triggers change again if needed
            e.target.value = "";
        }
    };

    // Ctrl+V: incolla un'immagine copiata dagli appunti
    usePasteImage(openCropperWithFile, !isCropperOpen);

    const handleCropComplete = (croppedFile: File) => {
        setImageFile(croppedFile);
        const objectUrl = URL.createObjectURL(croppedFile);
        setPreviewImage(objectUrl);
        // Maybe cleanup objectUrl later? React handles it mostly relevantly or we rely on re-renders. 
        // For simplicity, this is fine.
    };

    const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false);

    // Crea (o salva) l'articolo; `overrides` e `file` permettono alla procedura guidata di inviare i propri dati.
    // Restituisce true se l'invio è andato a buon fine.
    const runSubmit = async (overrides: Partial<InventoryFormData> = {}, file: File | null = imageFile, confirmDuplicate: (message: string) => Promise<boolean> = confirmDialog): Promise<boolean> => {
        const data = { ...formData, ...overrides };
        if (!(data.name && data.brand && data.type)) return false;

        // Check duplicates
        setIsCheckingDuplicate(true);
        try {
            if (mode === 'create') {
                const isDuplicate = await inventoryApi.checkDuplicate({
                    name: data.name,
                    brand: data.brand,
                    type: data.type,
                    model: data.model
                });

                // Non blocca: chiede una conferma in più (di solito conviene usare l'articolo già creato)
                if (isDuplicate && !(await confirmDuplicate(DUPLICATE_CONFIRM))) return false;
            }

            await onSubmit({ ...data, code: overrides.code ?? code }, file);
            return true;
        } catch (error) {
            console.error("Error checking duplicate or submitting", error);
            notify.error("Si è verificato un errore durante il salvataggio.");
            return false;
        } finally {
            setIsCheckingDuplicate(false);
        }
    };

    const handleSubmit = async () => {
        if (!isFormValid) return;
        await runSubmit();
    };

    useImperativeHandle(ref, () => ({
        submitWith: (overrides, file, confirmDuplicate) => runSubmit(overrides, file === undefined ? imageFile : file, confirmDuplicate),
        getValues: () => ({ data: formData, imageFile }),
    }));

    const isFormValid = formData.name && formData.brand && formData.type;

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <ImageCropper
                open={isCropperOpen}
                onOpenChange={setIsCropperOpen}
                imageSrc={tempImageSrc}
                onCropComplete={handleCropComplete}
                title="Ritaglia Foto Articolo"
            />

            {/* Left Column: Image */}
            <div className="space-y-6">
                <Card>
                    <CardContent className="p-4 space-y-4">
                        <div className="aspect-square relative rounded-md overflow-hidden bg-slate-100 border flex items-center justify-center group">
                            {previewImage ? (
                                <img
                                    src={previewImage}
                                    alt="Preview"
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <div className="text-center p-4">
                                    <Upload className="mx-auto h-8 w-8 text-slate-400 mb-2" />
                                    <span className="text-xs text-slate-500">Carica Immagine</span>
                                </div>
                            )}
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <Label htmlFor="image-upload" className="cursor-pointer">
                                    <div className="bg-secondary text-secondary-foreground hover:bg-secondary/80 h-9 px-3 rounded-md flex items-center text-sm font-medium shadow-sm">
                                        Scegli File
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
                            </div>
                        </div>

                        {mode === 'create' && (
                            <>
                                <div className="space-y-2">
                                    <Label>Stato Iniziale</Label>
                                    <div className="flex items-center justify-center p-2 rounded-md border font-bold bg-slate-100 text-slate-500 border-slate-200">
                                        In Attesa di Carico
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label>Quantità Iniziale</Label>
                                    <Input
                                        type="number"
                                        value="0"
                                        readOnly
                                        className="text-lg font-bold bg-slate-50 text-slate-600"
                                    />
                                    <p className="text-xs text-slate-400">La quantità sarà aggiornata col primo carico</p>
                                </div>
                            </>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Right Column: Form */}
            <div className="md:col-span-2 space-y-6">
                <Card>
                    <CardHeader>
                        <CardTitle>Dettagli Articolo</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="code" className="flex items-center">
                                    Codice Articolo
                                    <FieldTip text="Generato automaticamente in ordine progressivo, non è modificabile." />
                                </Label>
                                <Input
                                    id="code"
                                    value={code}
                                    readOnly
                                    className="bg-slate-50 text-slate-500"
                                />
                                <p className="text-[10px] text-slate-400">Generato Automaticamente</p>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="brand">Marca</Label>
                                <SearchableSelect
                                  options={brands.map((brand) => ({ value: brand.name, label: brand.name }))}
                                  value={formData.brand}
                                  onValueChange={(val) => setFormData({ ...formData, brand: val })}
                                  placeholder={loadingData ? "Caricamento..." : "Seleziona Marca"}
                                  searchPlaceholder="Scrivi per cercare marca..."
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="supplierCode" className="flex items-center">
                                Codice Fornitore / Originale
                                <FieldTip text="Codice del fornitore principale (es. da catalogo). Dopo la creazione potrai aggiungere altri codici se acquisti lo stesso articolo da fornitori diversi." />
                            </Label>
                            <Input
                                id="supplierCode"
                                placeholder="Es. Codice catalogo fornitore"
                                value={formData.supplierCode}
                                onChange={(e) => setFormData({ ...formData, supplierCode: e.target.value })}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="name">Nome Prodotto</Label>
                            <Input
                                id="name"
                                placeholder="Es. Trapano Avvitatore 18V"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="model" className="flex items-center">
                                Modello / Variante / Dimensioni
                                <FieldTip text="Distingue varianti dello stesso prodotto (es. colore, misura, diametro). Dopo aver creato l'articolo potrai clonarlo in una nuova variante dalla sua scheda." />
                            </Label>
                            <Input
                                id="model"
                                placeholder="Es. DN 50, 10mm, XL..."
                                value={formData.model}
                                onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                            />
                            <p className="text-[10px] text-slate-400">Opzionale: Utile per distinguere articoli con lo stesso nome ma dimensioni diverse.</p>
                        </div>

                        {mode === 'create' && (
                            <DuplicateItemsNotice name={formData.name} model={formData.model} brand={formData.brand} supplierCode={formData.supplierCode} />
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="type">Tipologia</Label>
                                <SearchableSelect
                                  options={types.map((type) => ({ value: type.name, label: type.name }))}
                                  value={formData.type}
                                  onValueChange={(val) => setFormData({ ...formData, type: val })}
                                  placeholder={loadingData ? "Caricamento..." : "Seleziona Tipologia"}
                                  searchPlaceholder="Scrivi per cercare tipologia..."
                                />
                                {formData.type.trim().toLowerCase() === "attrezzatura" && (
                                    <p className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
                                        Attrezzatura = tutto ciò che serve per lavorare: utensili, punte, pennelli, dischi, guanti. Va nel tab Attrezzature, senza scorta minima: indica dove si trova e quanti ne hai disponibili. I materiali (pittura, siliconi, viti, lastre) vanno nelle altre tipologie.
                                    </p>
                                )}
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="minStock" className="flex items-center">
                                    Scorta Minima
                                    <FieldTip text={'Sotto questa soglia l\'articolo compare nel filtro "Basse Scorte". Se lasci 0, l\'avviso non scatta mai.'} />
                                </Label>
                                <Input
                                    id="minStock"
                                    type="number"
                                    step="0.01"
                                    value={formData.minStock}
                                    onChange={(e) => setFormData({ ...formData, minStock: e.target.value })}
                                />
                                <p className="text-[10px] text-slate-400">Soglia per avviso "Basse Scorte"</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="unit">Unità di Misura</Label>
                                <SearchableSelect
                                  options={units.map((u) => ({ value: u.name, label: u.name }))}
                                  value={formData.unit}
                                  onValueChange={(val) => setFormData({ ...formData, unit: val })}
                                  placeholder={loadingData ? "Caricamento..." : "U.M."}
                                  searchPlaceholder="Scrivi per cercare unità..."
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="coefficient" className="flex items-center">
                                    Coeff. Moltiplicazione
                                    <FieldTip text="Converte l'unità di stock in pezzi fisici. Es: una lastra di cartongesso 2500x1200mm equivale a 3 mq; se in stock tieni 1 pezzo (la lastra), il coefficiente è 3." />
                                </Label>
                                <Input
                                    id="coefficient"
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    value={formData.coefficient}
                                    onChange={(e) => setFormData({ ...formData, coefficient: e.target.value })}
                                />
                                <p className="text-[10px] text-slate-400">
                                    Dopo la creazione sarà modificabile solo da un Admin: verifica il valore prima di salvare.
                                </p>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="packQuantity" className="flex items-center">
                                Quantità per confezione <span className="ml-1 font-normal text-slate-500">(facoltativa)</span>
                                <FieldTip text="Quante unità ci sono normalmente in una scatola o confezione (es. 18 ML). Serve a segnalare acquisti con prezzo o quantità che non tornano." />
                            </Label>
                            <div className="flex items-center gap-2">
                                <Input
                                    id="packQuantity"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    className="w-40"
                                    placeholder="Es. 18"
                                    value={formData.packQuantity}
                                    onChange={(e) => setFormData({ ...formData, packQuantity: e.target.value })}
                                />
                                <span className="text-sm text-slate-500">{formData.unit}</span>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="description">Descrizione</Label>
                            <Textarea
                                id="description"
                                placeholder="Inserisci dettagli aggiuntivi..."
                                className="min-h-[100px]"
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            />
                        </div>

                        {!isFormValid && (
                            <p className="pt-4 text-xs text-amber-700 dark:text-amber-400">
                                Per salvare compila: {[!formData.name && "Nome", !formData.brand && "Marca", !formData.type && "Tipologia"].filter(Boolean).join(", ")}
                            </p>
                        )}
                        <div className="pt-4 flex justify-end gap-2">
                            <Button variant="outline" onClick={onCancel}>
                                Annulla
                            </Button>
                            <Button
                                className="bg-blue-600 hover:bg-blue-700"
                                onClick={handleSubmit}
                                disabled={!isFormValid || isSubmitting || isCheckingDuplicate}
                            >
                                {isSubmitting || isCheckingDuplicate ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        {isCheckingDuplicate ? "Verifica..." : "Salvataggio..."}
                                    </>
                                ) : (
                                    <>
                                        <Save className="mr-2 h-4 w-4" />
                                        {mode === 'create' ? 'Crea Articolo' : 'Salva Modifiche'}
                                    </>
                                )}
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
});
