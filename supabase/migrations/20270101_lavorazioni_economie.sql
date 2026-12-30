-- Scheda «Lavorazioni ed economie» dentro Analisi costi della commessa.
-- Un documento (job_work_documents) ha righe (job_work_lines) di due tipi:
--   'corpo'    = lavorazione a corpo (descrizione, base, altezza, mq, quantita', costo unitario o totale)
--   'economia' = lavorazione in economia (descrizione, ore per persona, persone, costo orario)
-- Visibile e modificabile solo da admin e operativo. MIGRAZIONE SOLO ADDITIVA.
-- Undo: DROP TABLE public.job_work_lines; DROP TABLE public.job_work_documents;

CREATE TABLE IF NOT EXISTS public.job_work_documents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
    name text NOT NULL,
    note text,
    created_by uuid DEFAULT auth.uid(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_job_work_documents_job_id ON public.job_work_documents(job_id);

CREATE TABLE IF NOT EXISTS public.job_work_lines (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id uuid NOT NULL REFERENCES public.job_work_documents(id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('corpo', 'economia')),
    sort_order integer NOT NULL DEFAULT 0,
    description text NOT NULL DEFAULT '',
    -- a corpo
    base numeric,
    height numeric,
    sqm numeric,
    quantity numeric,
    unit_cost numeric,
    total_cost numeric,
    -- quale dei due costi ha scritto l'utente: l'altro si calcola ('unit' | 'total')
    cost_mode text CHECK (cost_mode IN ('unit', 'total')),
    -- in economia
    persons numeric,
    hours_each numeric,
    hourly_rate numeric,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_job_work_lines_document_id ON public.job_work_lines(document_id);

ALTER TABLE public.job_work_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_work_lines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS job_work_documents_staff ON public.job_work_documents;
CREATE POLICY job_work_documents_staff ON public.job_work_documents FOR ALL TO authenticated
    USING ((SELECT public.get_my_role()) IN ('admin', 'operativo'))
    WITH CHECK ((SELECT public.get_my_role()) IN ('admin', 'operativo'));

DROP POLICY IF EXISTS job_work_lines_staff ON public.job_work_lines;
CREATE POLICY job_work_lines_staff ON public.job_work_lines FOR ALL TO authenticated
    USING ((SELECT public.get_my_role()) IN ('admin', 'operativo'))
    WITH CHECK ((SELECT public.get_my_role()) IN ('admin', 'operativo'));

REVOKE ALL ON public.job_work_documents FROM anon;
REVOKE ALL ON public.job_work_lines FROM anon;
