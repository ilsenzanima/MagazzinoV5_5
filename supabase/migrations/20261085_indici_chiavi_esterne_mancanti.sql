-- Sette chiavi esterne senza indice (segnalate dall'analisi prestazioni di Supabase): gli indici accelerano
-- i join e le cancellazioni a cascata sulle tabelle collegate. Solo CREATE INDEX IF NOT EXISTS: non cambia dati
-- ne' permessi; ripetibile senza danni.
-- Undo: DROP INDEX IF EXISTS <nome_indice>; per ciascuno degli indici qui sotto.

CREATE INDEX IF NOT EXISTS idx_agenda_items_job_id ON public.agenda_items (job_id);
CREATE INDEX IF NOT EXISTS idx_agenda_items_worker_id ON public.agenda_items (worker_id);
CREATE INDEX IF NOT EXISTS idx_job_conformita_type_notes_document_type_id ON public.job_conformita_type_notes (document_type_id);
CREATE INDEX IF NOT EXISTS idx_job_site_type_notes_document_type_id ON public.job_site_type_notes (document_type_id);
CREATE INDEX IF NOT EXISTS idx_proposal_cost_analysis_versions_source_version_id ON public.proposal_cost_analysis_versions (source_version_id);
CREATE INDEX IF NOT EXISTS idx_proposal_site_type_notes_document_type_id ON public.proposal_site_type_notes (document_type_id);
CREATE INDEX IF NOT EXISTS idx_vans_created_by ON public.vans (created_by);
