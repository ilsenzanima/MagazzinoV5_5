-- Conta inventario, passo 8: rettifica delle discrepanze con una riga di bolla "fittizia".
--
-- Idea: chi fa una bolla (uscita, vendita, entrata) puo spuntare "Sistemo la discrepanza" su un articolo che ha una
-- discrepanza. La riga e' FITTIZIA (non muove la giacenza ne i lotti) e scala la discrepanza dell'articolo.
--   - Eccesso a sistema (contati < sistema) si compensa solo con USCITA/VENDITA; difetto a sistema solo con ENTRATA.
--   - Quantita massima = discrepanza residua (in pezzi). Controlli fatti qui, nel database, non solo nel sito.
--   - Una rettifica vale per le conte create PRIMA della rettifica (si attribuisce all'ultima conta precedente).
--   - Se la riga/bolla viene eliminata la discrepanza torna com'era (la discrepanza si ricalcola sempre dalle righe).
--   - Una conta NON si puo eliminare se per un suo articolo esiste una rettifica fatta dopo la creazione della conta.
--
-- Contenuto:
--   1. colonna delivery_note_items.adjusts_inventory_discrepancy
--   2. _inventory_discrepancy_rows(articolo, riga da escludere): conte attive + rettifiche (interna, senza controllo ruolo)
--   3. inventory_item_discrepancy_state(articolo): per la scheda articolo (admin e operativi)
--   4. inventory_items_discrepancy_residual(articoli[]): residuo per piu articoli (form bolla)
--   5. trigger sulle righe di bolla: forza fittizia, direzione e quantita massima
--   6. trigger sull'eliminazione delle conte: blocca se ci sono rettifiche
--
-- Undo: DROP TRIGGER inventory_counts_block_delete ON public.inventory_counts;
--       DROP FUNCTION public.inventory_counts_block_delete();
--       DROP TRIGGER delivery_item_discrepancy_check ON public.delivery_note_items;
--       DROP FUNCTION public.delivery_item_discrepancy_check();
--       DROP FUNCTION public.inventory_items_discrepancy_residual(uuid[]);
--       DROP FUNCTION public.inventory_item_discrepancy_state(uuid);
--       DROP FUNCTION public._inventory_discrepancy_rows(uuid, uuid);
--       ALTER TABLE public.delivery_note_items DROP COLUMN adjusts_inventory_discrepancy;

ALTER TABLE public.delivery_note_items
    ADD COLUMN IF NOT EXISTS adjusts_inventory_discrepancy boolean NOT NULL DEFAULT false;

-- Righe che compongono la discrepanza di un articolo: una per ogni conta attiva (in revisione o chiusa) e una per ogni
-- rettifica fatta dopo la creazione di almeno una conta attiva. diff_pieces = contati - sistema (conta);
-- per le rettifiche: uscita/vendita = +pezzi (toglie eccesso), entrata = -pezzi (toglie difetto).
CREATE OR REPLACE FUNCTION public._inventory_discrepancy_rows(p_item_id uuid, p_exclude_row uuid DEFAULT NULL)
RETURNS TABLE (kind text, ref_id uuid, label text, event_at timestamptz, ref_date date, status text,
               system_pieces numeric, counted_pieces numeric, diff_pieces numeric, doc_type text, doc_number text, created_by uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
    WITH counts AS (
        SELECT c.id, c.name, c.reference_date, c.status::text AS status, c.created_at, t.system_pieces,
               COALESCE(l.final_pieces, (
                   SELECT e.counted_pieces FROM public.inventory_count_entries e
                   WHERE e.line_id = l.id ORDER BY e.created_at DESC LIMIT 1)) AS counted
        FROM public.inventory_count_lines l
        JOIN public.inventory_counts c ON c.id = l.count_id
        LEFT JOIN public.inventory_count_theory t ON t.line_id = l.id
        WHERE l.item_id = p_item_id AND c.status IN ('in_revisione', 'chiusa')
    ),
    adj AS (
        SELECT dni.id, dn.type, dn.number, dni.pieces, dni.created_at, dn.created_by
        FROM public.delivery_note_items dni
        JOIN public.delivery_notes dn ON dn.id = dni.delivery_note_id
        WHERE dni.inventory_id = p_item_id AND dni.adjusts_inventory_discrepancy
          AND dn.type IN ('exit', 'sale', 'entry')
          AND (p_exclude_row IS NULL OR dni.id <> p_exclude_row)
          AND EXISTS (SELECT 1 FROM counts k WHERE k.created_at < dni.created_at)
    )
    SELECT 'count'::text, k.id, k.name, k.created_at, k.reference_date, k.status, k.system_pieces, k.counted,
           CASE WHEN k.system_pieces IS NULL OR k.counted IS NULL THEN 0 ELSE k.counted - k.system_pieces END,
           NULL::text, NULL::text, NULL::uuid
    FROM counts k
    UNION ALL
    SELECT 'adjustment'::text, a.id, 'Rettifica inventario', a.created_at, a.created_at::date, NULL::text, NULL::numeric, NULL::numeric,
           CASE WHEN a.type = 'entry' THEN -COALESCE(a.pieces, 0) ELSE COALESCE(a.pieces, 0) END,
           a.type, a.number, a.created_by
    FROM adj a
    ORDER BY 4 DESC;
$$;
REVOKE ALL ON FUNCTION public._inventory_discrepancy_rows(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- Scheda articolo: tutte le righe (admin e operativi)
CREATE OR REPLACE FUNCTION public.inventory_item_discrepancy_state(p_item_id uuid)
RETURNS TABLE (kind text, ref_id uuid, label text, event_at timestamptz, ref_date date, status text,
               system_pieces numeric, counted_pieces numeric, diff_pieces numeric, doc_type text, doc_number text, created_by uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
    SELECT * FROM public._inventory_discrepancy_rows(p_item_id, NULL)
    WHERE (SELECT public.get_my_role()) IN ('admin', 'operativo');
$$;
REVOKE ALL ON FUNCTION public.inventory_item_discrepancy_state(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.inventory_item_discrepancy_state(uuid) TO authenticated;

-- Form bolla: discrepanza residua per piu articoli (solo quelli con residuo diverso da zero)
CREATE OR REPLACE FUNCTION public.inventory_items_discrepancy_residual(p_item_ids uuid[])
RETURNS TABLE (item_id uuid, residual_diff numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
    SELECT i, s FROM (
        SELECT i, (SELECT COALESCE(SUM(r.diff_pieces), 0) FROM public._inventory_discrepancy_rows(i, NULL) r) AS s
        FROM unnest(p_item_ids) AS i
    ) x
    WHERE s <> 0 AND (SELECT public.get_my_role()) IN ('admin', 'operativo');
$$;
REVOKE ALL ON FUNCTION public.inventory_items_discrepancy_residual(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.inventory_items_discrepancy_residual(uuid[]) TO authenticated;

-- Controlli sulla riga di bolla che rettifica
CREATE OR REPLACE FUNCTION public.delivery_item_discrepancy_check()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_type text;
    v_residual numeric;
BEGIN
    IF NOT NEW.adjusts_inventory_discrepancy THEN
        RETURN NEW;
    END IF;
    IF (SELECT public.get_my_role()) NOT IN ('admin', 'operativo') THEN
        RAISE EXCEPTION 'Solo admin e operativi possono rettificare una discrepanza';
    END IF;
    SELECT type INTO v_type FROM public.delivery_notes WHERE id = NEW.delivery_note_id;
    IF v_type NOT IN ('exit', 'sale', 'entry') THEN
        RAISE EXCEPTION 'La rettifica di una discrepanza si fa solo in uscite, vendite o entrate';
    END IF;
    IF NEW.inventory_id IS NULL OR COALESCE(NEW.pieces, 0) <= 0 THEN
        RAISE EXCEPTION 'Indica i pezzi da rettificare';
    END IF;
    NEW.is_fictitious := true; -- non muove la giacenza
    SELECT COALESCE(SUM(r.diff_pieces), 0) INTO v_residual
    FROM public._inventory_discrepancy_rows(NEW.inventory_id, NEW.id) r;
    IF v_type IN ('exit', 'sale') THEN
        IF v_residual >= 0 THEN
            RAISE EXCEPTION 'Questo articolo non ha un eccesso a sistema da rettificare con un''uscita';
        END IF;
        IF NEW.pieces > -v_residual THEN
            RAISE EXCEPTION 'Puoi rettificare al massimo % pezzi (eccesso a sistema residuo)', -v_residual;
        END IF;
    ELSE
        IF v_residual <= 0 THEN
            RAISE EXCEPTION 'Questo articolo non ha un difetto a sistema da rettificare con un''entrata';
        END IF;
        IF NEW.pieces > v_residual THEN
            RAISE EXCEPTION 'Puoi rettificare al massimo % pezzi (difetto a sistema residuo)', v_residual;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS delivery_item_discrepancy_check ON public.delivery_note_items;
CREATE TRIGGER delivery_item_discrepancy_check BEFORE INSERT OR UPDATE ON public.delivery_note_items
    FOR EACH ROW EXECUTE FUNCTION public.delivery_item_discrepancy_check();

-- Una conta con rettifiche non si elimina (la rettifica vale per le conte create prima della rettifica)
CREATE OR REPLACE FUNCTION public.inventory_counts_block_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_n integer;
BEGIN
    SELECT COUNT(DISTINCT dni.inventory_id) INTO v_n
    FROM public.inventory_count_lines l
    JOIN public.delivery_note_items dni ON dni.inventory_id = l.item_id
    WHERE l.count_id = OLD.id AND dni.adjusts_inventory_discrepancy AND dni.created_at > OLD.created_at;
    IF v_n > 0 THEN
        RAISE EXCEPTION 'Non puoi eliminare questo inventario: % articoli hanno movimentazioni che rettificano la discrepanza (rettifiche). Eliminando la conta i conti si sballerebbero.', v_n;
    END IF;
    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS inventory_counts_block_delete ON public.inventory_counts;
CREATE TRIGGER inventory_counts_block_delete BEFORE DELETE ON public.inventory_counts
    FOR EACH ROW EXECUTE FUNCTION public.inventory_counts_block_delete();
