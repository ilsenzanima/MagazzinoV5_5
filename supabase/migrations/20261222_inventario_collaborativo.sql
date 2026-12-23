-- Inventario collaborativo, passo 1 di 5: dati, accessi e calcolo della giacenza a una data.
-- Piano: piani/piano-inventario-collaborativo.md (decisioni di Alex del 21/12/2026).
--
-- Come funziona:
--   - L'admin avvia una conta con start_inventory_count(nome, data): il sistema salva una "fotografia"
--     delle giacenze a quella data (tabella inventory_count_theory, visibile SOLO all'admin: la conta e' alla cieca).
--   - Tutti gli utenti collegati (anche "user") vedono l'elenco articoli e inseriscono quantita contate
--     (inventory_count_entries). Ogni inserimento segna chi e quando; piu conte sullo stesso articolo si sommano
--     nello storico, non si sovrascrivono.
--   - Una sola conta aperta alla volta.
--   - Nessuna rettifica del magazzino in questo passo: l'inventario non tocca lotti ne movimenti.
--
-- Undo: DROP TABLE public.inventory_count_entries, public.inventory_count_theory,
--       public.inventory_count_lines, public.inventory_counts CASCADE;
--       DROP FUNCTION public.start_inventory_count(text, date, text);
--       DROP FUNCTION public.inventory_stock_at_date(date);
--       DROP FUNCTION public.inventory_entry_prepare(); DROP FUNCTION public.inventory_entry_mark_line();
--       DELETE FROM storage.buckets WHERE id = 'inventory-count-photos';
--       (le policy su storage.objects con nome inventory_count_photos_* vanno eliminate a mano)

-- ============================================================================
-- 1. Giacenza di ogni articolo a una data (sostituisce nell'inventario get_stock_at_date)
-- ============================================================================
-- Stesse regole della vista purchase_lot_status (quella che mostra le giacenze di oggi), ma con data:
--   - acquisti non cancellati, solo di tipo 'purchase', consegnati entro la data, non diretti in cantiere;
--   - meno uscite/vendite e piu rientri con data documento <= data (i movimenti fittizi non contano);
--   - meno i resi al fornitore gia fatti entro la data (se la data del reso manca, sono contati);
--   - scarti ('waste') e trasferimenti non cambiano la giacenza totale (gli scarti non toccano i lotti).
-- Controllo: con la data di oggi il risultato e' uguale alla vista per tutti gli articoli
-- (prova in piani/inventario-collaborativo-prova.sql).
CREATE OR REPLACE FUNCTION public.inventory_stock_at_date(p_date date)
RETURNS TABLE (item_id uuid, pieces numeric, quantity numeric, value numeric)
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
    WITH lots AS (
        SELECT pi.id AS purchase_item_id, pi.item_id, pi.price,
               pi.quantity - CASE WHEN pi.returned_quantity IS NOT NULL
                                   AND (pi.returned_at IS NULL OR pi.returned_at::date <= p_date)
                              THEN pi.returned_quantity ELSE 0 END AS cap_quantity,
               pi.pieces - CASE WHEN pi.returned_pieces IS NOT NULL
                                 AND (pi.returned_at IS NULL OR pi.returned_at::date <= p_date)
                            THEN pi.returned_pieces ELSE 0 END AS cap_pieces
        FROM public.purchase_items pi
        JOIN public.purchases p ON p.id = pi.purchase_id
        WHERE p.deleted_at IS NULL
          AND p.order_type = 'purchase'
          AND COALESCE(pi.job_id, p.job_id) IS NULL
          AND p.delivery_note_date <= p_date
    ),
    mov AS (
        SELECT dni.purchase_item_id,
               SUM(CASE WHEN dn.type IN ('exit', 'sale') THEN -dni.quantity ELSE dni.quantity END) AS quantity,
               SUM(CASE WHEN dn.type IN ('exit', 'sale') THEN -dni.pieces ELSE dni.pieces END) AS pieces
        FROM public.delivery_note_items dni
        JOIN public.delivery_notes dn ON dn.id = dni.delivery_note_id
        WHERE dni.purchase_item_id IS NOT NULL
          AND dn.type IN ('exit', 'sale', 'entry')
          AND dn.date <= p_date
          AND dni.is_fictitious IS NOT TRUE
        GROUP BY dni.purchase_item_id
    ),
    per_lot AS (
        SELECT l.item_id, l.price,
               GREATEST(LEAST(l.cap_quantity + COALESCE(m.quantity, 0), l.cap_quantity), 0) AS quantity,
               GREATEST(LEAST(l.cap_pieces + COALESCE(m.pieces, 0), l.cap_pieces), 0) AS pieces
        FROM lots l
        LEFT JOIN mov m ON m.purchase_item_id = l.purchase_item_id
    )
    SELECT per_lot.item_id,
           SUM(per_lot.pieces),
           SUM(per_lot.quantity),
           SUM(per_lot.quantity * COALESCE(per_lot.price, 0))
    FROM per_lot
    GROUP BY per_lot.item_id
$$;

GRANT EXECUTE ON FUNCTION public.inventory_stock_at_date(date) TO authenticated;

-- ============================================================================
-- 2. Tabelle
-- ============================================================================
-- La conta (una sessione di inventario)
CREATE TABLE IF NOT EXISTS public.inventory_counts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL CHECK (char_length(btrim(name)) > 0 AND char_length(name) <= 200),
    reference_date date NOT NULL,
    status text NOT NULL DEFAULT 'in_corso' CHECK (status IN ('in_corso', 'in_revisione', 'chiusa', 'annullata')),
    notes text CHECK (notes IS NULL OR char_length(notes) <= 2000),
    created_by uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    closed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    closed_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.inventory_counts IS 'Sessioni di inventario (conta collaborativa). La giacenza teorica sta in inventory_count_theory, visibile solo all''admin.';

-- Una sola conta aperta (in corso o in revisione) alla volta
CREATE UNIQUE INDEX IF NOT EXISTS inventory_counts_one_open_idx
    ON public.inventory_counts ((true)) WHERE status IN ('in_corso', 'in_revisione');
CREATE INDEX IF NOT EXISTS inventory_counts_created_by_idx ON public.inventory_counts (created_by);
CREATE INDEX IF NOT EXISTS inventory_counts_closed_by_idx ON public.inventory_counts (closed_by);

DROP TRIGGER IF EXISTS inventory_counts_updated_at ON public.inventory_counts;
CREATE TRIGGER inventory_counts_updated_at BEFORE UPDATE ON public.inventory_counts
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Una riga per articolo da contare (senza giacenza teorica: la leggono tutti)
CREATE TABLE IF NOT EXISTS public.inventory_count_lines (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    count_id uuid NOT NULL REFERENCES public.inventory_counts(id) ON DELETE CASCADE,
    item_id uuid NOT NULL REFERENCES public.inventory(id) ON DELETE CASCADE,
    usage_count integer NOT NULL DEFAULT 0,          -- uscite/vendite negli ultimi 12 mesi: ordina l'elenco dai piu usati
    sort_rank integer NOT NULL DEFAULT 0,            -- posizione nell'elenco (1 = piu usato)
    has_stock_elsewhere boolean NOT NULL DEFAULT false, -- merce presente anche in sedi diverse dal magazzino principale
    status text NOT NULL DEFAULT 'da_contare' CHECK (status IN ('da_contare', 'contato', 'riconteggio', 'confermato')),
    final_pieces numeric,                            -- quantita decisa dall'admin in revisione
    note text CHECK (note IS NULL OR char_length(note) <= 1000),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (count_id, item_id)
);

CREATE INDEX IF NOT EXISTS inventory_count_lines_count_rank_idx ON public.inventory_count_lines (count_id, sort_rank);
CREATE INDEX IF NOT EXISTS inventory_count_lines_item_idx ON public.inventory_count_lines (item_id);

DROP TRIGGER IF EXISTS inventory_count_lines_updated_at ON public.inventory_count_lines;
CREATE TRIGGER inventory_count_lines_updated_at BEFORE UPDATE ON public.inventory_count_lines
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- La fotografia della giacenza alla data: SOLO admin (conta alla cieca)
CREATE TABLE IF NOT EXISTS public.inventory_count_theory (
    line_id uuid PRIMARY KEY REFERENCES public.inventory_count_lines(id) ON DELETE CASCADE,
    system_pieces numeric NOT NULL DEFAULT 0,
    system_quantity numeric NOT NULL DEFAULT 0,
    system_value numeric NOT NULL DEFAULT 0,         -- valore in euro (quantita x prezzo dei lotti)
    other_warehouses_pieces numeric NOT NULL DEFAULT 0 -- giacenza ATTUALE nelle sedi non principali (solo informativa)
);

-- Le singole conte (storico: chi, quando, quanto)
CREATE TABLE IF NOT EXISTS public.inventory_count_entries (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    line_id uuid NOT NULL REFERENCES public.inventory_count_lines(id) ON DELETE CASCADE,
    count_id uuid NOT NULL REFERENCES public.inventory_counts(id) ON DELETE CASCADE, -- riempito dal database
    counted_pieces numeric NOT NULL CHECK (counted_pieces >= 0),  -- totale contato, in pezzi
    packs numeric CHECK (packs IS NULL OR packs >= 0),            -- pacchi (facoltativo)
    pack_size numeric CHECK (pack_size IS NULL OR pack_size > 0), -- pezzi per pacco (facoltativo)
    loose_pieces numeric CHECK (loose_pieces IS NULL OR loose_pieces >= 0), -- pezzi sfusi (facoltativo)
    is_estimate boolean NOT NULL DEFAULT false,                   -- pulsante "Stima" (es. pacco aperto)
    note text CHECK (note IS NULL OR char_length(note) <= 1000),
    photo_path text CHECK (photo_path IS NULL OR char_length(photo_path) <= 300), -- foto articolo (archivio privato)
    created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS inventory_count_entries_line_idx ON public.inventory_count_entries (line_id, created_at DESC);
CREATE INDEX IF NOT EXISTS inventory_count_entries_count_idx ON public.inventory_count_entries (count_id);
CREATE INDEX IF NOT EXISTS inventory_count_entries_created_by_idx ON public.inventory_count_entries (created_by);

-- Prima dell'inserimento: il database riempie count_id dalla riga (non si puo falsificare)
CREATE OR REPLACE FUNCTION public.inventory_entry_prepare()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
    SELECT l.count_id INTO NEW.count_id FROM public.inventory_count_lines l WHERE l.id = NEW.line_id;
    IF NEW.count_id IS NULL THEN
        RAISE EXCEPTION 'Riga di inventario non trovata';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS inventory_entry_prepare ON public.inventory_count_entries;
CREATE TRIGGER inventory_entry_prepare BEFORE INSERT ON public.inventory_count_entries
    FOR EACH ROW EXECUTE FUNCTION public.inventory_entry_prepare();

-- Dopo l'inserimento: la riga passa a "contato" (anche se l'utente non ha il permesso di modificarla)
CREATE OR REPLACE FUNCTION public.inventory_entry_mark_line()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
    UPDATE public.inventory_count_lines
    SET status = 'contato'
    WHERE id = NEW.line_id AND status IN ('da_contare', 'riconteggio');
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS inventory_entry_mark_line ON public.inventory_count_entries;
CREATE TRIGGER inventory_entry_mark_line AFTER INSERT ON public.inventory_count_entries
    FOR EACH ROW EXECUTE FUNCTION public.inventory_entry_mark_line();

-- ============================================================================
-- 3. Accessi (RLS)
-- ============================================================================
ALTER TABLE public.inventory_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_count_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_count_theory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_count_entries ENABLE ROW LEVEL SECURITY;

-- Le conte e l'elenco: li vedono tutti gli utenti collegati; li gestisce solo l'admin
DROP POLICY IF EXISTS inventory_counts_select ON public.inventory_counts;
CREATE POLICY inventory_counts_select ON public.inventory_counts FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS inventory_counts_admin_write ON public.inventory_counts;
CREATE POLICY inventory_counts_admin_write ON public.inventory_counts FOR ALL TO authenticated
    USING ((SELECT public.get_my_role()) = 'admin')
    WITH CHECK ((SELECT public.get_my_role()) = 'admin');

DROP POLICY IF EXISTS inventory_count_lines_select ON public.inventory_count_lines;
CREATE POLICY inventory_count_lines_select ON public.inventory_count_lines FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS inventory_count_lines_admin_write ON public.inventory_count_lines;
CREATE POLICY inventory_count_lines_admin_write ON public.inventory_count_lines FOR ALL TO authenticated
    USING ((SELECT public.get_my_role()) = 'admin')
    WITH CHECK ((SELECT public.get_my_role()) = 'admin');

-- La fotografia: solo admin (nessuna policy per gli altri = nessun accesso)
DROP POLICY IF EXISTS inventory_count_theory_admin ON public.inventory_count_theory;
CREATE POLICY inventory_count_theory_admin ON public.inventory_count_theory FOR ALL TO authenticated
    USING ((SELECT public.get_my_role()) = 'admin')
    WITH CHECK ((SELECT public.get_my_role()) = 'admin');

-- Le conte: le vedono tutti; si inserisce a proprio nome solo finche la conta e "in corso"
DROP POLICY IF EXISTS inventory_count_entries_select ON public.inventory_count_entries;
CREATE POLICY inventory_count_entries_select ON public.inventory_count_entries FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS inventory_count_entries_insert ON public.inventory_count_entries;
CREATE POLICY inventory_count_entries_insert ON public.inventory_count_entries FOR INSERT TO authenticated
    WITH CHECK (
        created_by = (SELECT auth.uid())
        AND EXISTS (
            SELECT 1 FROM public.inventory_count_lines l
            JOIN public.inventory_counts c ON c.id = l.count_id
            WHERE l.id = line_id AND c.status = 'in_corso'
        )
    );

-- Correggere o togliere una conta: l'autore (finche la conta e in corso) o l'admin
DROP POLICY IF EXISTS inventory_count_entries_update ON public.inventory_count_entries;
CREATE POLICY inventory_count_entries_update ON public.inventory_count_entries FOR UPDATE TO authenticated
    USING (
        (SELECT public.get_my_role()) = 'admin'
        OR (created_by = (SELECT auth.uid())
            AND EXISTS (SELECT 1 FROM public.inventory_counts c WHERE c.id = count_id AND c.status = 'in_corso'))
    )
    WITH CHECK (
        (SELECT public.get_my_role()) = 'admin'
        OR created_by = (SELECT auth.uid())
    );

DROP POLICY IF EXISTS inventory_count_entries_delete ON public.inventory_count_entries;
CREATE POLICY inventory_count_entries_delete ON public.inventory_count_entries FOR DELETE TO authenticated
    USING (
        (SELECT public.get_my_role()) = 'admin'
        OR (created_by = (SELECT auth.uid())
            AND EXISTS (SELECT 1 FROM public.inventory_counts c WHERE c.id = count_id AND c.status = 'in_corso'))
    );

REVOKE ALL ON public.inventory_counts, public.inventory_count_lines,
              public.inventory_count_theory, public.inventory_count_entries FROM anon;

-- ============================================================================
-- 4. Avvio della conta (solo admin): fotografa le giacenze e prepara l'elenco
-- ============================================================================
-- Articoli inclusi: non cancellati, con giacenza alla data oppure usciti almeno una volta nei 12 mesi
-- prima della data (cosi si trova anche merce a zero a sistema ma presente a scaffale).
-- Nessuna esclusione per categoria: l'elenco e' ordinato dai piu usati; l'attrezzatura si filtra a schermo.
CREATE OR REPLACE FUNCTION public.start_inventory_count(p_name text, p_reference_date date, p_notes text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_count_id uuid;
BEGIN
    IF (SELECT public.get_my_role()) IS DISTINCT FROM 'admin' THEN
        RAISE EXCEPTION 'Solo l''admin puo avviare un inventario';
    END IF;
    IF p_reference_date IS NULL THEN
        RAISE EXCEPTION 'Serve la data di riferimento';
    END IF;
    IF EXISTS (SELECT 1 FROM public.inventory_counts WHERE status IN ('in_corso', 'in_revisione')) THEN
        RAISE EXCEPTION 'C''e gia un inventario aperto: chiudilo o annullalo prima di avviarne un altro';
    END IF;

    INSERT INTO public.inventory_counts (name, reference_date, notes)
    VALUES (btrim(p_name), p_reference_date, p_notes)
    RETURNING id INTO v_count_id;

    CREATE TEMP TABLE _inv_snap ON COMMIT DROP AS
    WITH snap AS (
        SELECT * FROM public.inventory_stock_at_date(p_reference_date)
    ),
    usage AS (
        SELECT dni.inventory_id AS item_id, count(*)::integer AS usage_count
        FROM public.delivery_note_items dni
        JOIN public.delivery_notes dn ON dn.id = dni.delivery_note_id
        WHERE dn.type IN ('exit', 'sale')
          AND dn.date <= p_reference_date
          AND dn.date > p_reference_date - 365
          AND dni.inventory_id IS NOT NULL
        GROUP BY dni.inventory_id
    ),
    elsewhere AS (
        SELECT s.item_id, SUM(s.pieces) AS pieces
        FROM public.purchase_item_warehouse_stock s
        WHERE s.warehouse_is_primary IS NOT TRUE AND s.pieces > 0.001
        GROUP BY s.item_id
    )
    SELECT i.id AS item_id,
           COALESCE(u.usage_count, 0) AS usage_count,
           COALESCE(snap.pieces, 0) AS pieces,
           COALESCE(snap.quantity, 0) AS quantity,
           COALESCE(snap.value, 0) AS value,
           COALESCE(e.pieces, 0) AS other_pieces,
           ROW_NUMBER() OVER (ORDER BY COALESCE(u.usage_count, 0) DESC, i.code, i.id) AS rank
    FROM public.inventory i
    LEFT JOIN snap ON snap.item_id = i.id
    LEFT JOIN usage u ON u.item_id = i.id
    LEFT JOIN elsewhere e ON e.item_id = i.id
    WHERE i.deleted_at IS NULL
      AND (COALESCE(snap.pieces, 0) > 0.001 OR COALESCE(u.usage_count, 0) > 0);

    CREATE TEMP TABLE _inv_lines ON COMMIT DROP AS
    SELECT gen_random_uuid() AS line_id, s.* FROM _inv_snap s;

    INSERT INTO public.inventory_count_lines (id, count_id, item_id, usage_count, sort_rank, has_stock_elsewhere)
    SELECT line_id, v_count_id, item_id, usage_count, rank::integer, other_pieces > 0.001
    FROM _inv_lines;

    INSERT INTO public.inventory_count_theory (line_id, system_pieces, system_quantity, system_value, other_warehouses_pieces)
    SELECT line_id, pieces, quantity, value, other_pieces FROM _inv_lines;

    RETURN v_count_id;
END;
$$;

REVOKE ALL ON FUNCTION public.start_inventory_count(text, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_inventory_count(text, date, text) TO authenticated;

-- ============================================================================
-- 5. Foto dell'articolo scattate durante la conta (archivio PRIVATO, solo immagini, 5 MB)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('inventory-count-photos', 'inventory-count-photos', false, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = 5242880, allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];

-- Ognuno carica nella propria cartella (primo pezzo del percorso = suo id); le vede chi conta e l'admin/operativo
DROP POLICY IF EXISTS inventory_count_photos_insert ON storage.objects;
CREATE POLICY inventory_count_photos_insert ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'inventory-count-photos' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS inventory_count_photos_select ON storage.objects;
CREATE POLICY inventory_count_photos_select ON storage.objects FOR SELECT TO authenticated
    USING (bucket_id = 'inventory-count-photos'
           AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text
                OR (SELECT public.get_my_role()) IN ('admin', 'operativo')));

DROP POLICY IF EXISTS inventory_count_photos_delete ON storage.objects;
CREATE POLICY inventory_count_photos_delete ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'inventory-count-photos'
           AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR (SELECT public.get_my_role()) = 'admin'));
