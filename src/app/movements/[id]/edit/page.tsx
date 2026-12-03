import { createClient } from '@/lib/supabase/server';
import { mapDbToDeliveryNote, mapDbItemToInventoryItem, mapDbToJob } from '@/lib/api';
import DashboardLayout from "@/components/layout/DashboardLayout";
import NewMovementContent from '@/components/movements/NewMovementContent';
import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { notFound, redirect } from 'next/navigation';
import { BlockBrowserBack } from "@/components/BlockBrowserBack";

function EditMovementSkeleton() {
    return (
        <div className="flex flex-col items-center justify-center h-full py-20 text-slate-400">
            <Loader2 className="h-8 w-8 animate-spin mb-4" />
            <p>Caricamento dati movimento...</p>
        </div>
    );
}

export default async function EditMovementPage({ params }: { params: Promise<{ id: string }> }) {
    const supabase = await createClient();
    const { id } = await params;

    // Fetch Delivery Note with details
    const { data: noteData, error } = await supabase
        .from('delivery_notes')
        .select(`
            *,
            jobs(code, description, site_address),
            delivery_note_items(
              *,
              inventory(name, code, unit, brand, category, description, price, model),
              purchase_items(price)
            )
        `)
        .eq('id', id)
        .single();

    if (error || !noteData) {
        notFound();
    }

    // Una bolla di reso non si modifica: si elimina e si rifà (il materiale torna in magazzino)
    if (noteData.type === 'return') redirect(`/movements/${id}`);

    const initialNote = mapDbToDeliveryNote(noteData);

    // Fetch initial inventory (limit 50)
    const { data: inventoryData } = await supabase
        .from('inventory')
        .select('*')
        .is('deleted_at', null) // gli admin vedono anche gli eliminati: non vanno proposti
        .order('code', { ascending: true })
        .limit(50);

    const initialInventory = inventoryData ? inventoryData.map(mapDbItemToInventoryItem) : [];

    // Fetch initial jobs (limit 50, active)
    const { data: jobsData } = await supabase
        .from('jobs')
        .select('*, clients(*)')
        .eq('status', 'active')
        .order('on_site', { ascending: false })
        .order('code', { ascending: false })
        .limit(50);

    const initialJobs = jobsData ? jobsData.map(mapDbToJob) : [];

    // Ensure the job linked to the note is in the list, if not, fetch it
    if (initialNote.jobId && !initialJobs.find(j => j.id === initialNote.jobId)) {
        const { data: linkedJob } = await supabase
            .from('jobs')
            .select('*, clients(*)')
            .eq('id', initialNote.jobId)
            .single();

        if (linkedJob) {
            initialJobs.push(mapDbToJob(linkedJob));
        }
    }

    return (
        <DashboardLayout>
            <BlockBrowserBack />
            <Suspense fallback={<EditMovementSkeleton />}>
                <NewMovementContent
                    initialNote={initialNote}
                    initialInventory={initialInventory}
                    initialJobs={initialJobs}
                />
            </Suspense>
        </DashboardLayout>
    );
}
