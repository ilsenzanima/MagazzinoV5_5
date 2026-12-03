"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Save, Undo2, AlertTriangle, ArrowLeft } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { NotchTabs, NotchActions, NotchButton } from "@/components/ui/notch-tabs";
import { useAuth } from "@/components/auth-provider";
import { notify } from "@/lib/notify";
import { warehousesApi } from "@/lib/services/warehouses";
import { deliveryNotesApi } from "@/lib/services/delivery-notes";
import {
    supplierReturnsApi, ReturnSupplier, ReturnPurchase, LotWarehouseQty,
} from "@/lib/services/supplier-returns";
import { buildNoteNumber } from "@/lib/utils/note-number";
import { RETURN_REASONS, roundQty } from "@/lib/utils/supplier-return";
import { shortWarehouseName } from "@/lib/utils/lot-warehouse";
import { LastNumberHint } from "./form/LastNumberHint";
import type { Warehouse } from "@/lib/types";

const EPS = 0.001;

// Modulo "Reso al fornitore": fornitore → bolla d'acquisto → sede di partenza → materiali.
// Una bolla di reso per ogni bolla d'acquisto. Il controllo vero è nel database (create_supplier_return).
export default function SupplierReturnForm() {
    const { userRole } = useAuth();
    const router = useRouter();
    const canEdit = userRole === "admin" || userRole === "operativo";

    const [suppliers, setSuppliers] = useState<ReturnSupplier[]>([]);
    const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
    const [supplierId, setSupplierId] = useState("");
    const [purchases, setPurchases] = useState<ReturnPurchase[]>([]);
    const [purchaseId, setPurchaseId] = useState("");
    const [stock, setStock] = useState<LotWarehouseQty[]>([]);
    const [warehouseId, setWarehouseId] = useState("");
    const [loadingPurchases, setLoadingPurchases] = useState(false);
    const [saving, setSaving] = useState(false);

    const [numberPart, setNumberPart] = useState("");
    const [date, setDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
    const [reason, setReason] = useState("");
    const [notes, setNotes] = useState("");
    const [amounts, setAmounts] = useState<Record<string, string>>({});   // pezzi (o quantità) da rendere per riga
    const [prices, setPrices] = useState<Record<string, string>>({});
    const [addressDraft, setAddressDraft] = useState("");
    const [savingAddress, setSavingAddress] = useState(false);

    useEffect(() => {
        Promise.all([supplierReturnsApi.getSuppliers(), warehousesApi.getAll()])
            .then(([s, w]) => { setSuppliers(s); setWarehouses(w); })
            .catch((e) => notify.error(e?.message || "Impossibile caricare fornitori e sedi"));
    }, []);

    const supplier = suppliers.find((s) => s.id === supplierId);
    const purchase = purchases.find((p) => p.id === purchaseId);
    const yearSuffix = (date ? new Date(date).getFullYear() : new Date().getFullYear()).toString().slice(-2);

    const changeSupplier = async (id: string) => {
        setSupplierId(id); setPurchaseId(""); setPurchases([]); setStock([]); setWarehouseId(""); setAmounts({}); setPrices({});
        setAddressDraft("");
        if (!id) return;
        setLoadingPurchases(true);
        try { setPurchases(await supplierReturnsApi.getPurchases(id)); }
        catch (e: any) { notify.error(e?.message || "Impossibile caricare le bolle d'acquisto"); }
        finally { setLoadingPurchases(false); }
    };

    const changePurchase = async (id: string) => {
        setPurchaseId(id); setStock([]); setWarehouseId(""); setAmounts({}); setPrices({});
        const p = purchases.find((x) => x.id === id);
        if (!p) return;
        try {
            const rows = await supplierReturnsApi.getLotStock(p.lots.map((l) => l.id));
            setStock(rows);
            setPrices(Object.fromEntries(p.lots.map((l) => [l.id, String(l.price)])));
        } catch (e: any) { notify.error(e?.message || "Impossibile leggere dove si trova il materiale"); }
    };

    // Sedi con materiale di questa bolla: se è una sola, la partenza si compila da sola
    const warehouseTotals = useMemo(() => {
        const map = new Map<string, number>();
        for (const r of stock) if (r.quantity > EPS) map.set(r.warehouseId, (map.get(r.warehouseId) ?? 0) + r.quantity);
        return map;
    }, [stock]);
    const warehouseIds = Array.from(warehouseTotals.keys());
    useEffect(() => {
        if (!purchaseId) return;
        if (warehouseIds.length === 1) setWarehouseId(warehouseIds[0]);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [purchaseId, warehouseIds.join(",")]);

    const warehouseName = (id: string) => shortWarehouseName(warehouses.find((w) => w.id === id)?.name) || "sede";

    const rows = useMemo(() => {
        if (!purchase) return [];
        return purchase.lots.map((lot) => {
            const here = stock.filter((s) => s.purchaseItemId === lot.id && s.warehouseId === warehouseId);
            const availQty = roundQty(here.reduce((n, s) => n + s.quantity, 0));
            const availPieces = lot.pieces != null ? roundQty(here.reduce((n, s) => n + (s.pieces ?? 0), 0)) : null;
            const elsewhere = stock
                .filter((s) => s.purchaseItemId === lot.id && s.warehouseId !== warehouseId && s.quantity > EPS)
                .map((s) => `${roundQty(s.quantity)} ${warehouseName(s.warehouseId)}`);
            const inStock = stock.filter((s) => s.purchaseItemId === lot.id).reduce((n, s) => n + s.quantity, 0);
            const gone = roundQty(lot.quantity - lot.returnedQuantity - inStock);   // uscito: in commessa o venduto
            return { lot, availQty, availPieces, elsewhere, gone };
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [purchase, stock, warehouseId, warehouses]);

    // Quantità reale della riga: se il lotto ha i pezzi si inseriscono i pezzi e la quantità segue il coefficiente
    const lineQty = (lot: ReturnPurchase["lots"][number], text: string | undefined) => {
        const n = parseFloat((text ?? "").replace(",", "."));
        if (!isFinite(n) || n <= 0) return { qty: 0, pieces: null as number | null };
        return lot.pieces != null ? { qty: roundQty(n * lot.coefficient), pieces: n } : { qty: n, pieces: null };
    };

    const selected = rows
        .map((r) => ({ ...r, ...lineQty(r.lot, amounts[r.lot.id]) }))
        .filter((r) => r.qty > 0);
    const overLimit = selected.some((r) =>
        r.qty > r.availQty + EPS || (r.pieces != null && r.availPieces != null && r.pieces > r.availPieces + EPS));
    const total = selected.reduce((n, r) => n + r.qty * (parseFloat((prices[r.lot.id] ?? "").replace(",", ".")) || 0), 0);
    const fullNumber = buildNoteNumber(numberPart, yearSuffix, false);
    const hasLegacy = selected.some((r) => r.lot.hasLegacyReturn);
    const addressMissing = !!supplier && !supplier.address.trim();

    const saveAddress = async () => {
        if (!supplier || !addressDraft.trim()) return;
        setSavingAddress(true);
        try {
            await supplierReturnsApi.updateSupplierAddress(supplier.id, addressDraft);
            setSuppliers((list) => list.map((s) => (s.id === supplier.id ? { ...s, address: addressDraft.trim() } : s)));
            notify.success("Indirizzo del fornitore salvato");
        } catch (e: any) { notify.error(e?.message || "Impossibile salvare l'indirizzo"); }
        finally { setSavingAddress(false); }
    };

    const canSave = !!supplier && !addressMissing && !!purchase && !!warehouseId && !!numberPart.trim()
        && !!reason && selected.length > 0 && !overLimit && !hasLegacy && !saving;

    const handleSave = async () => {
        if (!canSave || !purchase) return;
        setSaving(true);
        try {
            const id = await deliveryNotesApi.createReturn({
                purchaseId: purchase.id,
                number: fullNumber,
                date,
                fromWarehouseId: warehouseId,
                reason,
                notes,
                lines: selected.map((r) => ({
                    purchaseItemId: r.lot.id,
                    quantity: r.qty,
                    pieces: r.pieces,
                    price: parseFloat((prices[r.lot.id] ?? "").replace(",", ".")),
                })),
            });
            notify.success(`Bolla di reso ${fullNumber} registrata`);
            router.push(`/movements/${id}`);
        } catch (e: any) {
            notify.error(e?.message || "Errore durante la registrazione del reso");
            setSaving(false);
        }
    };

    if (userRole === "user") {
        return (
            <div className="flex flex-col items-center justify-center py-20">
                <h2 className="mb-2 text-xl font-bold text-slate-800 dark:text-slate-100">Accesso Negato</h2>
                <p className="mb-6 text-slate-500 dark:text-slate-400">Solo admin e operativo possono registrare un reso al fornitore.</p>
                <Link href="/movements"><Button variant="outline"><ArrowLeft className="mr-2 h-4 w-4" />Torna ai Movimenti</Button></Link>
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-20">
            <NotchTabs title={<span className="flex items-center gap-2"><Undo2 className="h-5 w-5 text-rose-400" />Reso al fornitore</span>}>
                <NotchActions>
                    <Link href="/movements"><NotchButton type="button">Annulla</NotchButton></Link>
                    <NotchButton
                        type="button"
                        onClick={handleSave}
                        disabled={!canSave || !canEdit}
                        className="border-blue-700 bg-blue-600 text-white hover:bg-blue-700 hover:text-white [&_svg]:text-white"
                    >
                        {saving ? <Loader2 className="animate-spin" /> : <Save />}
                        Crea bolla di reso
                    </NotchButton>
                </NotchActions>
            </NotchTabs>

            <Card>
                <CardHeader><CardTitle className="text-sm font-medium text-slate-500">1. Fornitore e bolla d&apos;acquisto</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <Label>Fornitore</Label>
                            <SearchableSelect
                                options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
                                value={supplierId}
                                onValueChange={changeSupplier}
                                placeholder="Scegli il fornitore"
                                searchPlaceholder="Scrivi per cercare..."
                            />
                        </div>
                        <div>
                            <Label>Bolla d&apos;acquisto da cui rendere</Label>
                            <SearchableSelect
                                options={purchases.map((p) => ({
                                    value: p.id,
                                    label: `n. ${p.number || "—"}${p.date ? ` del ${format(new Date(p.date), "dd/MM/yyyy")}` : ""}`,
                                }))}
                                value={purchaseId}
                                onValueChange={changePurchase}
                                placeholder={!supplierId ? "Scegli prima il fornitore" : loadingPurchases ? "Carico..." : "Scegli la bolla"}
                                searchPlaceholder="Scrivi il numero..."
                                disabled={!supplierId || loadingPurchases}
                            />
                        </div>
                    </div>

                    {supplier && !addressMissing && (
                        <p className="text-sm text-slate-600 dark:text-slate-300">
                            <span className="text-slate-500">Destinazione (indirizzo del fornitore):</span> {supplier.address}
                        </p>
                    )}
                    {addressMissing && (
                        <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-700 dark:bg-amber-900/20">
                            <p className="flex items-center gap-2 font-medium text-amber-800 dark:text-amber-300">
                                <AlertTriangle className="h-4 w-4" />
                                Questo fornitore non ha un indirizzo: serve per la destinazione della bolla di reso.
                            </p>
                            <div className="flex flex-col gap-2 sm:flex-row">
                                <Input value={addressDraft} onChange={(e) => setAddressDraft(e.target.value)} placeholder="Via, CAP, città (provincia)" />
                                <Button type="button" onClick={saveAddress} disabled={!addressDraft.trim() || savingAddress}>
                                    {savingAddress ? <Loader2 className="h-4 w-4 animate-spin" /> : "Salva indirizzo"}
                                </Button>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            {purchase && (
                <Card>
                    <CardHeader><CardTitle className="text-sm font-medium text-slate-500">2. Documento</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            <div>
                                <Label>Numero bolla di reso</Label>
                                <div className="flex items-center gap-2">
                                    <Input placeholder="N." value={numberPart} onChange={(e) => setNumberPart(e.target.value)} className="w-24" />
                                    <span className="font-mono text-sm text-slate-500">/PP{yearSuffix}</span>
                                </div>
                                <LastNumberHint numberPart={numberPart} yearSuffix={yearSuffix} transfer={false} onUse={setNumberPart} />
                            </div>
                            <div>
                                <Label>Data</Label>
                                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                            </div>
                            <div>
                                <Label>Motivo del reso</Label>
                                <Select value={reason} onValueChange={setReason}>
                                    <SelectTrigger><SelectValue placeholder="Scegli il motivo" /></SelectTrigger>
                                    <SelectContent>
                                        {RETURN_REASONS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div>
                            <Label>Luogo di partenza</Label>
                            {warehouseIds.length === 0 ? (
                                <p className="text-sm text-amber-700 dark:text-amber-400">
                                    Di questa bolla non c&apos;è più materiale in nessuna sede: non si può rendere da qui.
                                </p>
                            ) : warehouseIds.length === 1 ? (
                                <p className="text-sm font-medium">
                                    {warehouseName(warehouseIds[0])} <span className="font-normal text-slate-500">(il materiale si trova solo qui)</span>
                                </p>
                            ) : (
                                <div className="space-y-1">
                                    <p className="text-sm text-slate-500">Il materiale di questa bolla è in più sedi: da quale parte rendi?</p>
                                    <Select value={warehouseId} onValueChange={(v) => { setWarehouseId(v); setAmounts({}); }}>
                                        <SelectTrigger className="max-w-md"><SelectValue placeholder="Scegli la sede" /></SelectTrigger>
                                        <SelectContent>
                                            {warehouseIds.map((id) => (
                                                <SelectItem key={id} value={id}>{warehouseName(id)}: {roundQty(warehouseTotals.get(id) ?? 0)} disponibili</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                        </div>

                        <div>
                            <Label>Note</Label>
                            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Facoltative: es. riferimento RMA del fornitore" />
                        </div>
                    </CardContent>
                </Card>
            )}

            {purchase && warehouseId && (
                <Card>
                    <CardHeader><CardTitle className="text-sm font-medium text-slate-500">3. Materiali da rendere</CardTitle></CardHeader>
                    <CardContent className="space-y-3">
                        {hasLegacy && (
                            <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-900/20 dark:text-amber-300">
                                Una riga scelta ha un reso registrato con il vecchio metodo: va prima convertito in bolla di reso.
                            </p>
                        )}
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b text-left text-xs uppercase text-slate-500">
                                        <th className="py-2 pr-2">Materiale</th>
                                        <th className="px-2 text-right">Arrivati</th>
                                        <th className="px-2 text-right">Già resi</th>
                                        <th className="px-2 text-right">Disponibili qui</th>
                                        <th className="px-2">Da rendere</th>
                                        <th className="px-2">Prezzo reso €</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map(({ lot, availQty, availPieces, elsewhere, gone }) => {
                                        const unit = lot.unit ?? "";
                                        const usesPieces = lot.pieces != null;
                                        const max = usesPieces ? availPieces ?? 0 : availQty;
                                        const value = amounts[lot.id] ?? "";
                                        const parsed = lineQty(lot, value);
                                        const over = parsed.qty > availQty + EPS || (parsed.pieces != null && availPieces != null && parsed.pieces > availPieces + EPS);
                                        return (
                                            <tr key={lot.id} className="border-b align-top">
                                                <td className="py-2 pr-2">
                                                    <div className="font-medium">{lot.name}{lot.model ? ` (${lot.model})` : ""}</div>
                                                    {lot.code && <div className="text-xs text-slate-500">{lot.code}</div>}
                                                    {elsewhere.length > 0 && <div className="text-xs text-slate-500">Altrove: {elsewhere.join(", ")}</div>}
                                                    {gone > EPS && (
                                                        <div className="text-xs text-amber-700 dark:text-amber-400">
                                                            {gone} {unit} sono usciti (commessa o vendita): per rendere anche quelli, fai prima un rientro.
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-2 text-right">{lot.quantity} {unit}</td>
                                                <td className="px-2 text-right">{lot.returnedQuantity > 0 ? `${lot.returnedQuantity} ${unit}` : "—"}</td>
                                                <td className="px-2 text-right">{usesPieces ? `${availPieces} pz (${availQty} ${unit})` : `${availQty} ${unit}`}</td>
                                                <td className="px-2">
                                                    <div className="flex items-center gap-1">
                                                        <Input
                                                            inputMode="decimal"
                                                            value={value}
                                                            disabled={max <= EPS || lot.hasLegacyReturn}
                                                            onChange={(e) => setAmounts((a) => ({ ...a, [lot.id]: e.target.value }))}
                                                            className={`w-24 ${over ? "border-red-500" : ""}`}
                                                            aria-label={`Quantità da rendere di ${lot.name}`}
                                                        />
                                                        <span className="text-xs text-slate-500">{usesPieces ? "pz" : unit}</span>
                                                        <Button type="button" variant="ghost" size="sm" disabled={max <= EPS || lot.hasLegacyReturn}
                                                            onClick={() => setAmounts((a) => ({ ...a, [lot.id]: String(max) }))}>Tutto</Button>
                                                    </div>
                                                    {over && <p className="text-xs text-red-600">Più di quanto disponibile in questa sede.</p>}
                                                    {lot.hasLegacyReturn && <p className="text-xs text-amber-700">Reso col vecchio metodo.</p>}
                                                </td>
                                                <td className="px-2">
                                                    <Input
                                                        inputMode="decimal"
                                                        value={prices[lot.id] ?? ""}
                                                        onChange={(e) => setPrices((p) => ({ ...p, [lot.id]: e.target.value }))}
                                                        className="w-28"
                                                        aria-label={`Prezzo del reso di ${lot.name}`}
                                                    />
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        {selected.length > 0 && (
                            <p className="text-right text-sm font-medium">
                                Importo reso: {total.toLocaleString("it-IT", { style: "currency", currency: "EUR" })}
                            </p>
                        )}
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
