-- Inventario collaborativo, passo 4 di 5: revisione delle discrepanze e chiusura.
-- Richiede 20261222 gia eseguito. Si puo rieseguire senza problemi.
--
-- Cosa aggiunge:
--   1. Regole sul cambio di stato di una conta: in_corso <-> in_revisione, poi chiusa; annullare e possibile finche
--      non e chiusa. Una conta chiusa o annullata non si riapre piu. Chiusura e annullamento segnano chi e quando.
--      In revisione nessuno puo piu inserire conte (lo impone gia la regola sulle conte, che vuole "in_corso").
--   2. inventory_count_movements_after(conta): per ogni articolo, i pezzi mossi DOPO la data di riferimento
--      (uscite/vendite in meno, rientri e acquisti in piu) e quelli registrati in ritardo (data <= riferimento ma
--      inseriti dopo l'avvio della conta). Serve all'admin per capire se una differenza dipende da questi movimenti.
--      Solo admin. Dato indicativo: non tocca nulla.
--
-- Undo: DROP FUNCTION public.inventory_count_movements_after(uuid);
--       DROP TRIGGER inventory_counts_track_status ON public.inventory_counts; DROP FUNCTION public.inventory_counts_track_status();

CREATE OR REPLACE FUNCTION public.inventory_counts_track_status()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        IF OLD.status IN ('chiusa', 'annullata') THEN
            RAISE EXCEPTION 'Un inventario chiuso o annullato non si puo riaprire';
        END IF;
        IF NEW.status = 'chiusa' AND OLD.status <> 'in_revisione' THEN
            RAISE EXCEPTION 'Prima di chiudere l''inventario va portato in revisione';
        END IF;
        IF NEW.status IN ('chiusa', 'annullata') THEN
            NEW.closed_by := auth.uid();
            NEW.closed_at := now();
        END IF;
    ELSE
        NEW.closed_by := OLD.closed_by;
        NEW.closed_at := OLD.closed_at;
    END IF;
    -- Data e nome non cambiano dopo l'avvio: la fotografia delle giacenze e legata a quella data
    NEW.reference_date := OLD.reference_date;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS inventory_counts_track_status ON public.inventory_counts;
CREATE TRIGGER inventory_counts_track_status BEFORE UPDATE ON public.inventory_counts
    FOR EACH ROW EXECUTE FUNCTION public.inventory_counts_track_status();

CREATE OR REPLACE FUNCTION public.inventory_count_movements_after(p_count_id uuid)
RETURNS TABLE (item_id uuid, moved_after numeric, moved_late numeric)
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
    WITH c AS (
        SELECT reference_date AS d, created_at AS ca FROM public.inventory_counts WHERE id = p_count_id
    ),
    mov AS (
        SELECT dni.inventory_id AS item_id, dn.date AS doc_date, dn.created_at AS registered_at,
               CASE WHEN dn.type IN ('exit', 'sale') THEN -dni.pieces ELSE dni.pieces END AS pieces
        FROM public.delivery_note_items dni
        JOIN public.delivery_notes dn ON dn.id = dni.delivery_note_id
        WHERE dn.type IN ('exit', 'sale', 'entry')
          AND dni.is_fictitious IS NOT TRUE
          AND dni.inventory_id IS NOT NULL
        UNION ALL
        SELECT pi.item_id, p.delivery_note_date, p.created_at, pi.pieces
        FROM public.purchase_items pi
        JOIN public.purchases p ON p.id = pi.purchase_id
        WHERE p.deleted_at IS NULL AND p.order_type = 'purchase' AND COALESCE(pi.job_id, p.job_id) IS NULL
    )
    SELECT m.item_id,
           COALESCE(SUM(m.pieces) FILTER (WHERE m.doc_date > c.d), 0),
           COALESCE(SUM(m.pieces) FILTER (WHERE m.doc_date <= c.d AND m.registered_at > c.ca), 0)
    FROM mov m CROSS JOIN c
    WHERE (SELECT public.get_my_role()) = 'admin'
      AND (m.doc_date > c.d OR m.registered_at > c.ca)
      AND m.item_id IN (SELECT l.item_id FROM public.inventory_count_lines l WHERE l.count_id = p_count_id)
    GROUP BY m.item_id
$$;

GRANT EXECUTE ON FUNCTION public.inventory_count_movements_after(uuid) TO authenticated;
