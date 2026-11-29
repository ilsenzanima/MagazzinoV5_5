-- Segnalazioni: gli utenti scrivono note libere (errori, consigli, proposte), l'admin le legge e
-- le chiude. Ogni nota salva da sola la pagina da cui e' stata scritta (source_path).
-- Il nome e' feedback_notes per non confonderla con load_notes (Note di carico).
--
-- Permessi:
--   - scrivere: qualunque utente collegato (anche con ruolo "user"), solo a proprio nome e in stato "nuova"
--   - leggere: l'autore le sue, l'admin tutte
--   - cambiare stato: solo admin (il database lo impone, non solo la schermata)
--   - modificare il testo / eliminare: l'autore solo finche' e' "nuova", l'admin sempre
-- Undo: DROP TABLE public.feedback_notes; DROP FUNCTION public.feedback_notes_track_status();

CREATE TABLE IF NOT EXISTS public.feedback_notes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    title text CHECK (title IS NULL OR char_length(title) <= 200),
    body text NOT NULL CHECK (char_length(btrim(body)) > 0 AND char_length(body) <= 5000),
    source_path text CHECK (source_path IS NULL OR char_length(source_path) <= 500),
    status text NOT NULL DEFAULT 'nuova' CHECK (status IN ('nuova', 'letta', 'risolta')),
    status_changed_at timestamptz,
    status_changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.feedback_notes IS 'Segnalazioni degli utenti (bug, consigli, proposte) lette e chiuse dall''admin. Non confondere con load_notes (Note di carico).';

-- Indici: per "le mie note" e per l'elenco admin per stato
CREATE INDEX IF NOT EXISTS feedback_notes_author_id_idx ON public.feedback_notes (author_id);
CREATE INDEX IF NOT EXISTS feedback_notes_status_created_idx ON public.feedback_notes (status, created_at DESC);
CREATE INDEX IF NOT EXISTS feedback_notes_status_changed_by_idx ON public.feedback_notes (status_changed_by);

-- updated_at automatico (stessa funzione usata dalle altre tabelle)
DROP TRIGGER IF EXISTS feedback_notes_updated_at ON public.feedback_notes;
CREATE TRIGGER feedback_notes_updated_at BEFORE UPDATE ON public.feedback_notes
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Quando lo stato cambia, registra quando e chi (non falsificabile dal client)
CREATE OR REPLACE FUNCTION public.feedback_notes_track_status()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        NEW.status_changed_at := now();
        NEW.status_changed_by := auth.uid();
    ELSE
        NEW.status_changed_at := OLD.status_changed_at;
        NEW.status_changed_by := OLD.status_changed_by;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS feedback_notes_track_status ON public.feedback_notes;
CREATE TRIGGER feedback_notes_track_status BEFORE UPDATE ON public.feedback_notes
    FOR EACH ROW EXECUTE FUNCTION public.feedback_notes_track_status();

ALTER TABLE public.feedback_notes ENABLE ROW LEVEL SECURITY;

-- Lettura: l'autore le sue, l'admin tutte
DROP POLICY IF EXISTS feedback_notes_select ON public.feedback_notes;
CREATE POLICY feedback_notes_select ON public.feedback_notes FOR SELECT TO authenticated
    USING (author_id = (SELECT auth.uid()) OR (SELECT public.get_my_role()) = 'admin');

-- Creazione: a proprio nome e sempre in stato "nuova"
DROP POLICY IF EXISTS feedback_notes_insert ON public.feedback_notes;
CREATE POLICY feedback_notes_insert ON public.feedback_notes FOR INSERT TO authenticated
    WITH CHECK (author_id = (SELECT auth.uid()) AND status = 'nuova');

-- Modifica: l'admin tutto; l'autore solo il testo e solo finche' la nota e' "nuova"
-- (lo stato deve restare "nuova", quindi un utente normale non puo' chiuderla da solo)
DROP POLICY IF EXISTS feedback_notes_update_admin ON public.feedback_notes;
CREATE POLICY feedback_notes_update_admin ON public.feedback_notes FOR UPDATE TO authenticated
    USING ((SELECT public.get_my_role()) = 'admin')
    WITH CHECK ((SELECT public.get_my_role()) = 'admin');

DROP POLICY IF EXISTS feedback_notes_update_author ON public.feedback_notes;
CREATE POLICY feedback_notes_update_author ON public.feedback_notes FOR UPDATE TO authenticated
    USING (author_id = (SELECT auth.uid()) AND status = 'nuova')
    WITH CHECK (author_id = (SELECT auth.uid()) AND status = 'nuova');

-- Eliminazione: l'admin sempre; l'autore solo finche' e' "nuova"
DROP POLICY IF EXISTS feedback_notes_delete ON public.feedback_notes;
CREATE POLICY feedback_notes_delete ON public.feedback_notes FOR DELETE TO authenticated
    USING ((SELECT public.get_my_role()) = 'admin' OR (author_id = (SELECT auth.uid()) AND status = 'nuova'));

-- Nessun accesso senza login
REVOKE ALL ON public.feedback_notes FROM anon;
