"use client"

import { notify } from "@/lib/notify";;

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
    Download,
    Upload,
    Loader2,
    CheckCircle,
    AlertTriangle,
    Database,
    Calendar,
    FileJson,
    RefreshCw,
    Clock,
    FolderOpen
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/auth-provider";
import { useMobileActions } from "@/components/layout/mobile-actions";
import { BACKUP_TABLES, fetchAllRows } from "@/lib/backup-tables";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
// Tables to RESTORE (in dependency order). Il backup usa BACKUP_TABLES (elenco completo).
const TABLES = [
    'profiles',
    'warehouses',
    'brands',
    'item_types',
    'units',
    'clients',
    'client_contacts',
    'suppliers',
    'supplier_compliance_documents',
    'inventory',
    'inventory_supplier_codes',
    'fictitious_item_prices',
    'jobs',
    'sites',
    'job_logs',
    'job_documents',
    'job_document_folders',
    'job_conformita_document_types',
    'job_site_document_types',
    'job_inventory',
    'job_sal_names',
    'job_sal_items',
    'job_sal_costs',
    'job_sal_approvati',
    'job_fatture_committente',
    'job_sal_fattura_links',
    'job_cost_analysis_params',
    'job_cost_analysis_rows',
    'client_proposals',
    'proposal_cost_analysis_versions',
    'proposal_cost_analysis_params',
    'proposal_cost_analysis_rows',
    'shared_documents',
    'shared_site_documents',
    'shared_supplier_offers',
    'shared_compliance_associations',
    'compliance_document_types',
    'purchases',
    'purchase_items',
    'purchase_compliance_associations',
    'invoices',
    'delivery_notes',
    'delivery_note_items',
    'load_notes',
    'load_note_items',
    'movements',
    'workers',
    'attendance',
    'attendance_corrections',
    'leave_requests',
    'worker_courses',
    'worker_medical_exams',
    'user_notification_preferences',
];

interface BackupData {
    timestamp: string;
    tables: { [key: string]: any[] };
    totalRecords: number;
    // Presenti solo nei backup manuali: tabelle con problemi e righe attese per tabella
    errors?: { [key: string]: string };
    expectedCounts?: { [key: string]: number | null };
}

interface StoredBackup {
    name: string;
    date: Date;
}

export function BackupTool() {
    const { userRole, realRole } = useAuth();
    const isAdmin = userRole === 'admin' || realRole === 'admin';

    const [isBackingUp, setIsBackingUp] = useState(false);
    const [isRestoring, setIsRestoring] = useState(false);
    const [backupData, setBackupData] = useState<BackupData | null>(null);
    const [backupStatus, setBackupStatus] = useState<string>("");
    const [restoreFile, setRestoreFile] = useState<File | null>(null);
    const [restoreData, setRestoreData] = useState<BackupData | null>(null);
    const [selectedTable, setSelectedTable] = useState<string>("all");
    const [showRestoreConfirm, setShowRestoreConfirm] = useState(false);
    const [restoreStatus, setRestoreStatus] = useState<string>("");

    // Backup automatici salvati su Supabase Storage
    const [storedBackups, setStoredBackups] = useState<StoredBackup[]>([]);
    const [loadingStoredBackups, setLoadingStoredBackups] = useState(true);
    const [downloadingBackup, setDownloadingBackup] = useState<string | null>(null);
    // Backup scelto nel menu: se non ne hai scelto uno, resta selezionato il più recente (l'elenco è già in ordine)
    const [selectedStoredName, setSelectedStoredName] = useState<string>("");
    const selectedStored = storedBackups.some(b => b.name === selectedStoredName) ? selectedStoredName : (storedBackups[0]?.name ?? "");

    useEffect(() => {
        if (isAdmin) loadStoredBackups();
    }, [isAdmin]);

    // Recupera l'elenco dei backup automatici dal bucket Supabase Storage (via API admin-gated)
    const loadStoredBackups = async () => {
        setLoadingStoredBackups(true);
        try {
            const response = await fetch('/api/backups');
            if (!response.ok) throw new Error('Failed to fetch backups');
            const { folders } = await response.json();

            const parsed = (folders as string[])
                .map((name) => {
                    const dateParts = name.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})/);
                    let date = new Date();
                    if (dateParts) {
                        date = new Date(
                            parseInt(dateParts[1]),
                            parseInt(dateParts[2]) - 1,
                            parseInt(dateParts[3]),
                            parseInt(dateParts[4]),
                            parseInt(dateParts[5])
                        );
                    }
                    return { name, date };
                })
                .sort((a, b) => b.date.getTime() - a.date.getTime());

            setStoredBackups(parsed);
        } catch (error) {
            console.error('Error loading stored backups:', error);
            notify.error("Errore nel caricamento dei backup");
            setStoredBackups([]);
        } finally {
            setLoadingStoredBackups(false);
        }
    };

    // Scarica un backup automatico specifico dal bucket Supabase Storage
    const downloadStoredBackup = async (backup: StoredBackup) => {
        setDownloadingBackup(backup.name);
        try {
            const response = await fetch(`/api/backups?folder=${encodeURIComponent(backup.name)}`);
            if (!response.ok) throw new Error('Failed to fetch backup contents');
            const combinedBackup: BackupData = await response.json();

            const blob = new Blob([JSON.stringify(combinedBackup, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `backup_${backup.name}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

        } catch (error) {
            console.error('Error downloading backup:', error);
            notify.error('Errore durante il download del backup');
        } finally {
            setDownloadingBackup(null);
        }
    };

    // Backup all tables
    const handleBackup = async () => {
        setIsBackingUp(true);
        setBackupStatus("Avvio backup...");

        try {
            const backup: BackupData = {
                timestamp: new Date().toISOString(),
                tables: {},
                totalRecords: 0,
                errors: {},
                expectedCounts: {}
            };

            for (const table of BACKUP_TABLES) {
                setBackupStatus(`Backup ${table}...`);

                // Legge tutte le righe (a pagine) e le confronta con il conteggio reale del database
                const result = await fetchAllRows(supabase, table);
                backup.tables[table] = result.rows;
                backup.expectedCounts![table] = result.expected;
                backup.totalRecords += result.rows.length;
                if (result.error) {
                    console.error(`Backup ${table}:`, result.error);
                    backup.errors![table] = result.error;
                }
            }

            setBackupData(backup);
            const failed = Object.keys(backup.errors!);
            setBackupStatus(failed.length === 0
                ? `Backup completato e verificato! ${backup.totalRecords} record in ${BACKUP_TABLES.length} tabelle`
                : `Backup scaricato ma con ${failed.length} tabelle da controllare: ${failed.join(', ')}`);

            // Auto-download
            downloadBackup(backup);

        } catch (error) {
            console.error("Backup error:", error);
            setBackupStatus("Errore durante il backup");
        } finally {
            setIsBackingUp(false);
        }
    };

    // Download backup as JSON
    const downloadBackup = (data: BackupData) => {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `backup_${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    // Handle file upload for restore
    const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setRestoreFile(file);

        try {
            const text = await file.text();
            const data = JSON.parse(text) as BackupData;

            if (!data.timestamp || !data.tables) {
                throw new Error("File di backup non valido");
            }

            setRestoreData(data);
            setRestoreStatus(`File caricato: ${data.totalRecords} record da ${new Date(data.timestamp).toLocaleString('it-IT')}`);
        } catch (error) {
            console.error("Error parsing backup file:", error);
            setRestoreStatus("Errore: File di backup non valido");
            setRestoreData(null);
        }
    };

    // Perform restore
    const handleRestore = async () => {
        if (!restoreData) return;

        setShowRestoreConfirm(false);
        setIsRestoring(true);
        setRestoreStatus("Avvio ripristino...");

        try {
            const tablesToRestore = selectedTable === "all"
                ? TABLES
                : [selectedTable];

            let totalRestored = 0;

            for (const table of tablesToRestore) {
                const tableData = restoreData.tables[table];
                if (!tableData || tableData.length === 0) {
                    setRestoreStatus(`${table}: nessun dato, saltato`);
                    continue;
                }

                setRestoreStatus(`Ripristino ${table} (${tableData.length} record)...`);

                // Delete existing data
                const { error: deleteError } = await supabase
                    .from(table)
                    .delete()
                    .neq('id', '00000000-0000-0000-0000-000000000000');

                if (deleteError) {
                    console.error(`Error clearing ${table}:`, deleteError);
                    continue;
                }

                // Insert in batches
                const batchSize = 50;
                for (let i = 0; i < tableData.length; i += batchSize) {
                    const batch = tableData.slice(i, i + batchSize);
                    const { error: insertError } = await supabase
                        .from(table)
                        .insert(batch);

                    if (insertError) {
                        console.error(`Error inserting into ${table}:`, insertError);
                    } else {
                        totalRestored += batch.length;
                    }
                }
            }

            setRestoreStatus(`✅ Ripristino completato! ${totalRestored} record ripristinati`);

        } catch (error) {
            console.error("Restore error:", error);
            setRestoreStatus("❌ Errore durante il ripristino");
        } finally {
            setIsRestoring(false);
        }
    };

    // Su telefono i pulsanti stanno nel pannello «Azioni» della barra in basso (nella pagina restano solo da PC)
    const selectedStoredBackup = storedBackups.find(x => x.name === selectedStored);
    useMobileActions(isAdmin ? [
        { label: "Scarica backup completo", icon: <Database />, onClick: () => { if (!isBackingUp) handleBackup(); } },
        ...(selectedStoredBackup ? [{ label: "Scarica backup precedente", icon: <Download />, onClick: () => { if (downloadingBackup !== selectedStored) downloadStoredBackup(selectedStoredBackup); } }] : []),
        { label: "Aggiorna elenco backup", icon: <RefreshCw />, onClick: () => { if (!loadingStoredBackups) loadStoredBackups(); } },
        ...(restoreData ? [{ label: `Ripristina ${selectedTable === "all" ? "tutto" : selectedTable}`, icon: <RefreshCw />, danger: true, onClick: () => { if (!isRestoring) setShowRestoreConfirm(true); } }] : []),
    ] : []);

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-medium">Backup e Ripristino</h3>
                <p className="text-sm text-muted-foreground">
                    Gestisci i backup del database. Il backup automatico viene eseguito ogni domenica notte.
                </p>
            </div>
            <Separator />

            {!isAdmin ? (
                <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-sm border border-amber-200 dark:border-amber-800 rounded-lg p-4 bg-amber-50 dark:bg-amber-900/20">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Solo gli amministratori possono gestire backup e ripristino dei dati.
                </div>
            ) : (
            <div className="space-y-6">
                {/* Stored Backups Section */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <FolderOpen className="h-5 w-5" />
                            Backup Precedenti
                        </CardTitle>
                        <CardDescription>
                            Scarica un backup automatico precedente. I backup vengono creati ogni domenica.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center justify-between mb-4">
                            <span className="text-sm text-muted-foreground">
                                {storedBackups.length} backup disponibili
                            </span>
                            <Button
                                variant="outline"
                                size="sm"
                                className="hidden lg:inline-flex"
                                onClick={loadStoredBackups}
                                disabled={loadingStoredBackups}
                            >
                                {loadingStoredBackups ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <RefreshCw className="h-4 w-4" />
                                )}
                                <span className="ml-2">Aggiorna</span>
                            </Button>
                        </div>

                        {loadingStoredBackups ? (
                            <div className="flex items-center gap-2 text-muted-foreground py-4">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Caricamento backup...
                            </div>
                        ) : storedBackups.length === 0 ? (
                            <p className="text-sm text-muted-foreground italic py-4">
                                Nessun backup automatico trovato.
                            </p>
                        ) : (
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                                <Select value={selectedStored} onValueChange={setSelectedStoredName}>
                                    <SelectTrigger className="w-full min-w-0 sm:w-96 [&>span]:truncate">
                                        <SelectValue placeholder="Scegli un backup" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {storedBackups.map((backup, i) => (
                                            <SelectItem key={backup.name} value={backup.name}>
                                                {backup.date.toLocaleDateString('it-IT', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                                                {' alle '}
                                                {backup.date.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
                                                {i === 0 ? ' (più recente)' : ''}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Button
                                    variant="outline"
                                    className="hidden lg:inline-flex"
                                    onClick={() => {
                                        const b = storedBackups.find(x => x.name === selectedStored);
                                        if (b) downloadStoredBackup(b);
                                    }}
                                    disabled={!selectedStored || downloadingBackup === selectedStored}
                                >
                                    {downloadingBackup === selectedStored ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                        <Download className="h-4 w-4" />
                                    )}
                                    <span className="ml-2">Scarica</span>
                                </Button>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Manual Backup Section */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Download className="h-5 w-5" />
                            Backup Manuale
                        </CardTitle>
                        <CardDescription>
                            Scarica una copia completa di tutti i dati correnti in formato JSON.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <Button
                            onClick={handleBackup}
                            disabled={isBackingUp}
                            className="hidden lg:inline-flex"
                        >
                            {isBackingUp ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                                <Database className="mr-2 h-4 w-4" />
                            )}
                            Scarica Backup Completo
                        </Button>
                        <p className="text-sm text-muted-foreground lg:hidden">Per scaricare il backup usa il pulsante «Azioni» in basso.</p>
                        {isBackingUp && (
                            <div className="flex items-start gap-2 text-sm text-muted-foreground">
                                <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />
                                <span className="min-w-0 break-words">{backupStatus}</span>
                            </div>
                        )}

                        {backupData && !isBackingUp && (
                            Object.keys(backupData.errors ?? {}).length === 0 ? (
                                <div className="flex items-center gap-2 text-green-600 dark:text-green-400">
                                    <CheckCircle className="h-4 w-4 shrink-0" />
                                    <span className="min-w-0 break-words text-sm">{backupStatus}</span>
                                </div>
                            ) : (
                                <div className="text-amber-600 dark:text-amber-400 text-sm space-y-1">
                                    <div className="flex items-center gap-2">
                                        <AlertTriangle className="h-4 w-4 shrink-0" />
                                        <span>{backupStatus}</span>
                                    </div>
                                    {Object.entries(backupData.errors ?? {}).map(([table, msg]) => (
                                        <p key={table} className="text-xs pl-6">{table}: {msg}</p>
                                    ))}
                                </div>
                            )
                        )}

                        <div className="mt-4 p-4 bg-muted/50 rounded-lg">
                            <h4 className="font-medium text-sm mb-2">Tabelle incluse nel backup ({BACKUP_TABLES.length}):</h4>
                            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-muted-foreground">
                                {BACKUP_TABLES.map(table => (
                                    <div key={table} className="flex min-w-0 items-center gap-1">
                                        <FileJson className="h-3 w-3 shrink-0" />
                                        <span className="truncate">{table}</span>
                                        {backupData && !isBackingUp && (
                                            <span className={backupData.errors?.[table] ? 'text-amber-600' : 'text-green-600'}>
                                                ({backupData.tables[table]?.length ?? 0})
                                            </span>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Restore Section */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Upload className="h-5 w-5" />
                            Ripristino Dati
                        </CardTitle>
                        <CardDescription>
                            Ripristina i dati da un file di backup precedente.
                            <span className="text-amber-600 dark:text-amber-400 font-medium block mt-1">
                                ⚠️ Attenzione: il ripristino sovrascriverà i dati esistenti!
                            </span>
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {/* File Upload */}
                        <div>
                            <label className="block text-sm font-medium mb-2">
                                1. Seleziona il file di backup
                            </label>
                            <input
                                type="file"
                                accept=".json"
                                onChange={handleFileUpload}
                                className="block w-full text-sm text-muted-foreground
                  file:mr-4 file:py-2 file:px-4
                  file:rounded-md file:border-0
                  file:text-sm file:font-semibold
                  file:bg-primary file:text-primary-foreground
                  hover:file:bg-primary/90
                  cursor-pointer"
                            />
                        </div>

                        {/* Restore options */}
                        {restoreData && (
                            <>
                                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                                    <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300">
                                        <Calendar className="h-4 w-4" />
                                        <span className="text-sm font-medium">
                                            Backup del {new Date(restoreData.timestamp).toLocaleString('it-IT')}
                                        </span>
                                    </div>
                                    <p className="text-sm text-blue-600 dark:text-blue-400 mt-1">
                                        {restoreData.totalRecords} record totali
                                    </p>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium mb-2">
                                        2. Scegli cosa ripristinare
                                    </label>
                                    <Select value={selectedTable} onValueChange={setSelectedTable}>
                                        <SelectTrigger className="w-full min-w-0 sm:w-64 [&>span]:truncate">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">Tutte le tabelle</SelectItem>
                                            {TABLES.map(table => (
                                                <SelectItem key={table} value={table}>
                                                    {table} ({restoreData.tables[table]?.length || 0} record)
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <Button
                                    onClick={() => setShowRestoreConfirm(true)}
                                    disabled={isRestoring}
                                    variant="destructive"
                                    className="hidden lg:inline-flex"
                                >
                                    {isRestoring ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                                    Ripristina {selectedTable === "all" ? "Tutto" : selectedTable}
                                </Button>
                                <p className="text-sm text-muted-foreground lg:hidden">Per ripristinare usa il pulsante «Azioni» in basso.</p>
                            </>
                        )}

                        {restoreStatus && (
                            <div className={`flex items-start gap-2 ${isRestoring ? 'text-muted-foreground' : ''} ${restoreStatus.includes('✅')
                                ? 'text-green-600 dark:text-green-400'
                                : restoreStatus.includes('❌')
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-muted-foreground'
                                }`}>
                                {isRestoring && <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />}
                                <span className="min-w-0 break-words text-sm">{restoreStatus}</span>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
            )}

            {/* Confirm Dialog */}
            <AlertDialog open={showRestoreConfirm} onOpenChange={setShowRestoreConfirm}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                            <AlertTriangle className="h-5 w-5 text-amber-500" />
                            Conferma Ripristino
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Stai per ripristinare {selectedTable === "all" ? "TUTTE le tabelle" : `la tabella "${selectedTable}"`}.
                            <br /><br />
                            <strong className="text-foreground">
                                Questa azione eliminerà i dati correnti e li sostituirà con quelli del backup.
                            </strong>
                            <br /><br />
                            Sei sicuro di voler continuare?
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Annulla</AlertDialogCancel>
                        <AlertDialogAction onClick={handleRestore} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                            Sì, Ripristina
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
