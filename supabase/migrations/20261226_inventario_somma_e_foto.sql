-- Conta inventario, passo 7: somma delle discrepanze tra conte e foto che restano sull'articolo.
--
-- 1. inventory_item_discrepancies(articolo): UNA riga per ogni conta attiva (in revisione o chiusa) dell'articolo,
--    con giacenza del sistema e valore contato. L'app somma le differenze: eliminando una conta, la sua parte sparisce.
--    Sostituisce inventory_item_discrepancy (singola conta, creata dal file 20261225). Solo admin e operativi. Sola lettura.
-- 2. inventory_item_photos: le foto scattate durante la conta vengono collegate all'ARTICOLO. Se la conta viene annullata
--    o eliminata la foto resta (il file nell'archivio privato non viene cancellato). Le foto gia esistenti vengono collegate.
--
-- Undo: DROP TRIGGER inventory_entry_item_photo ON public.inventory_count_entries;
--       DROP FUNCTION public.inventory_entry_item_photo(); DROP TABLE public.inventory_item_photos;
--       DROP FUNCTION public.inventory_item_discrepancies(uuid);
--       (la vecchia funzione si ricrea rieseguendo il file 20261225)

DROP FUNCTION IF EXISTS public.inventory_item_discrepancy(uuid);

CREATE OR REPLACE FUNCTION public.inventory_item_discrepancies(p_item_id uuid)
RETURNS TABLE (count_id uuid, count_name text, reference_date date, status text, system_pieces numeric, counted_pieces numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
    SELECT c.id, c.name, c.reference_date, c.status::text, t.system_pieces,
           COALESCE(l.final_pieces, (
               SELECT e.counted_pieces FROM public.inventory_count_entries e
               WHERE e.line_id = l.id ORDER BY e.created_at DESC LIMIT 1))
    FROM public.inventory_count_lines l
    JOIN public.inventory_counts c ON c.id = l.count_id
    LEFT JOIN public.inventory_count_theory t ON t.line_id = l.id
    WHERE l.item_id = p_item_id
      AND c.status IN ('in_revisione', 'chiusa')
      AND (SELECT public.get_my_role()) IN ('admin', 'operativo')
    ORDER BY c.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.inventory_item_discrepancies(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.inventory_item_discrepancies(uuid) TO authenticated;

-- Foto collegate all'articolo (nessuna chiave verso la conta: sopravvivono alla sua eliminazione)
CREATE TABLE IF NOT EXISTS public.inventory_item_photos (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id uuid NOT NULL REFERENCES public.inventory(id) ON DELETE CASCADE,
    photo_path text NOT NULL UNIQUE CHECK (char_length(photo_path) <= 300), -- file nell'archivio privato inventory-count-photos
    source_count_name text,
    source_count_id uuid,
    created_by uuid,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS inventory_item_photos_item_idx ON public.inventory_item_photos (item_id, created_at DESC);

ALTER TABLE public.inventory_item_photos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS inventory_item_photos_select ON public.inventory_item_photos;
CREATE POLICY inventory_item_photos_select ON public.inventory_item_photos FOR SELECT TO authenticated
    USING ((SELECT public.get_my_role()) IN ('admin', 'operativo'));
DROP POLICY IF EXISTS inventory_item_photos_admin_delete ON public.inventory_item_photos;
CREATE POLICY inventory_item_photos_admin_delete ON public.inventory_item_photos FOR DELETE TO authenticated
    USING ((SELECT public.get_my_role()) = 'admin');

CREATE OR REPLACE FUNCTION public.inventory_entry_item_photo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
    IF NEW.photo_path IS NOT NULL THEN
        INSERT INTO public.inventory_item_photos (item_id, photo_path, source_count_name, source_count_id, created_by, created_at)
        SELECT l.item_id, NEW.photo_path, c.name, c.id, NEW.created_by, NEW.created_at
        FROM public.inventory_count_lines l JOIN public.inventory_counts c ON c.id = l.count_id
        WHERE l.id = NEW.line_id
        ON CONFLICT (photo_path) DO NOTHING;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS inventory_entry_item_photo ON public.inventory_count_entries;
CREATE TRIGGER inventory_entry_item_photo AFTER INSERT ON public.inventory_count_entries
    FOR EACH ROW EXECUTE FUNCTION public.inventory_entry_item_photo();

-- Foto gia scattate nelle conte di prova
INSERT INTO public.inventory_item_photos (item_id, photo_path, source_count_name, source_count_id, created_by, created_at)
SELECT l.item_id, e.photo_path, c.name, c.id, e.created_by, e.created_at
FROM public.inventory_count_entries e
JOIN public.inventory_count_lines l ON l.id = e.line_id
JOIN public.inventory_counts c ON c.id = l.count_id
WHERE e.photo_path IS NOT NULL
ON CONFLICT (photo_path) DO NOTHING;
