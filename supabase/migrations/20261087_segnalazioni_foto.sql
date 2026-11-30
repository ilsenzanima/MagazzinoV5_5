-- Segnalazioni, foto: fino a 3 immagini per nota, in un archivio PRIVATO (mai pubblico).
-- Permessi come per le note: l'autore carica e vede le sue foto, l'admin vede e cancella tutte.
-- Le foto delle note risolte da piu' di 30 giorni le toglie ogni notte /api/cron/feedback-cleanup.
-- Undo: DROP TABLE public.feedback_note_attachments; DELETE FROM storage.buckets WHERE id = 'feedback-attachments';
--       (le policy su storage.objects con nome feedback_attachments_* vanno eliminate a mano)

-- 1. Elenco delle foto di ogni nota
CREATE TABLE IF NOT EXISTS public.feedback_note_attachments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    note_id uuid NOT NULL REFERENCES public.feedback_notes(id) ON DELETE CASCADE,
    author_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    path text NOT NULL UNIQUE CHECK (char_length(path) <= 300),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS feedback_note_attachments_note_id_idx ON public.feedback_note_attachments (note_id);
CREATE INDEX IF NOT EXISTS feedback_note_attachments_author_id_idx ON public.feedback_note_attachments (author_id);

-- Massimo 3 foto per nota (lo impone il database)
CREATE OR REPLACE FUNCTION public.feedback_attachments_limit()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
    IF (SELECT count(*) FROM public.feedback_note_attachments WHERE note_id = NEW.note_id) >= 3 THEN
        RAISE EXCEPTION 'Massimo 3 foto per segnalazione';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS feedback_attachments_limit ON public.feedback_note_attachments;
CREATE TRIGGER feedback_attachments_limit BEFORE INSERT ON public.feedback_note_attachments
    FOR EACH ROW EXECUTE FUNCTION public.feedback_attachments_limit();

ALTER TABLE public.feedback_note_attachments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS feedback_attachments_select ON public.feedback_note_attachments;
CREATE POLICY feedback_attachments_select ON public.feedback_note_attachments FOR SELECT TO authenticated
    USING (author_id = (SELECT auth.uid()) OR (SELECT public.get_my_role()) = 'admin');

-- Si aggiunge una foto solo a una propria nota ancora "nuova"
DROP POLICY IF EXISTS feedback_attachments_insert ON public.feedback_note_attachments;
CREATE POLICY feedback_attachments_insert ON public.feedback_note_attachments FOR INSERT TO authenticated
    WITH CHECK (
        author_id = (SELECT auth.uid())
        AND EXISTS (SELECT 1 FROM public.feedback_notes n WHERE n.id = note_id AND n.author_id = (SELECT auth.uid()) AND n.status = 'nuova')
    );

DROP POLICY IF EXISTS feedback_attachments_delete ON public.feedback_note_attachments;
CREATE POLICY feedback_attachments_delete ON public.feedback_note_attachments FOR DELETE TO authenticated
    USING (
        (SELECT public.get_my_role()) = 'admin'
        OR (author_id = (SELECT auth.uid())
            AND EXISTS (SELECT 1 FROM public.feedback_notes n WHERE n.id = note_id AND n.status = 'nuova'))
    );

REVOKE ALL ON public.feedback_note_attachments FROM anon;

-- 2. Archivio privato: solo immagini, 5 MB al massimo
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('feedback-attachments', 'feedback-attachments', false, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = 5242880, allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];

-- Ogni utente lavora solo nella propria cartella (il primo pezzo del percorso e' il suo id); l'admin vede e cancella tutto
DROP POLICY IF EXISTS feedback_attachments_storage_insert ON storage.objects;
CREATE POLICY feedback_attachments_storage_insert ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'feedback-attachments' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS feedback_attachments_storage_select ON storage.objects;
CREATE POLICY feedback_attachments_storage_select ON storage.objects FOR SELECT TO authenticated
    USING (bucket_id = 'feedback-attachments' AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR (SELECT public.get_my_role()) = 'admin'));

DROP POLICY IF EXISTS feedback_attachments_storage_delete ON storage.objects;
CREATE POLICY feedback_attachments_storage_delete ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'feedback-attachments' AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR (SELECT public.get_my_role()) = 'admin'));
