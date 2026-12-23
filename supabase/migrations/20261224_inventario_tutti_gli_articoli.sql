-- Inventario collaborativo: nella conta entrano TUTTI gli articoli, anche quelli mai movimentati.
-- Richiede 20261222 e 20261223 gia eseguiti. Si puo rieseguire senza problemi.
--
--   1. inventory_count_lines.is_priority: vero per gli articoli "da contare per primi" (giacenza a sistema alla data
--      oppure usati negli ultimi 12 mesi); falso per tutti gli altri. La scheda «Da contare (piu usati)» mostra
--      i primi, «Da contare (tutti)» mostra tutti. Le conte gia avviate restano com'erano (is_priority = vero).
--   2. start_inventory_count: ora crea una riga per ogni articolo non cancellato.
--   3. ensure_inventory_count_line(conta, articolo): restituisce la riga di un articolo nella conta in corso e,
--      se manca (conta avviata prima di questa modifica), la crea con la giacenza di quella data.
--      Serve alla scheda articolo («Discrepanze inventario») e alle conte avviate in precedenza.
--
-- Undo: ALTER TABLE public.inventory_count_lines DROP COLUMN is_priority;
--       DROP FUNCTION public.ensure_inventory_count_line(uuid, uuid);
--       poi rieseguire la definizione di start_inventory_count di 20261222.

ALTER TABLE public.inventory_count_lines ADD COLUMN IF NOT EXISTS is_priority boolean NOT NULL DEFAULT true;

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
           (COALESCE(snap.pieces, 0) > 0.001 OR COALESCE(u.usage_count, 0) > 0) AS is_priority,
           -- prima i da contare per primi (piu usati), poi gli altri; a parita il codice
           ROW_NUMBER() OVER (
               ORDER BY (COALESCE(snap.pieces, 0) > 0.001 OR COALESCE(u.usage_count, 0) > 0) DESC,
                        COALESCE(u.usage_count, 0) DESC, i.code, i.id
           ) AS rank
    FROM public.inventory i
    LEFT JOIN snap ON snap.item_id = i.id
    LEFT JOIN usage u ON u.item_id = i.id
    LEFT JOIN elsewhere e ON e.item_id = i.id
    WHERE i.deleted_at IS NULL;

    CREATE TEMP TABLE _inv_lines ON COMMIT DROP AS
    SELECT gen_random_uuid() AS line_id, s.* FROM _inv_snap s;

    INSERT INTO public.inventory_count_lines (id, count_id, item_id, usage_count, sort_rank, has_stock_elsewhere, is_priority)
    SELECT line_id, v_count_id, item_id, usage_count, rank::integer, other_pieces > 0.001, is_priority
    FROM _inv_lines;

    INSERT INTO public.inventory_count_theory (line_id, system_pieces, system_quantity, system_value, other_warehouses_pieces)
    SELECT line_id, pieces, quantity, value, other_pieces FROM _inv_lines;

    RETURN v_count_id;
END;
$$;

REVOKE ALL ON FUNCTION public.start_inventory_count(text, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_inventory_count(text, date, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.ensure_inventory_count_line(p_count_id uuid, p_item_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_line_id uuid;
    v_ref date;
    v_status text;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Non sei collegato';
    END IF;
    SELECT reference_date, status INTO v_ref, v_status FROM public.inventory_counts WHERE id = p_count_id;
    IF v_ref IS NULL THEN
        RAISE EXCEPTION 'Inventario non trovato';
    END IF;

    SELECT id INTO v_line_id FROM public.inventory_count_lines WHERE count_id = p_count_id AND item_id = p_item_id;
    IF v_line_id IS NOT NULL THEN
        RETURN v_line_id;
    END IF;

    IF v_status <> 'in_corso' THEN
        RAISE EXCEPTION 'L''inventario non e in corso';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.inventory WHERE id = p_item_id AND deleted_at IS NULL) THEN
        RAISE EXCEPTION 'Articolo non trovato';
    END IF;

    INSERT INTO public.inventory_count_lines (count_id, item_id, usage_count, sort_rank, has_stock_elsewhere, is_priority)
    VALUES (
        p_count_id, p_item_id, 0,
        COALESCE((SELECT max(sort_rank) FROM public.inventory_count_lines WHERE count_id = p_count_id), 0) + 1,
        EXISTS (SELECT 1 FROM public.purchase_item_warehouse_stock s
                WHERE s.item_id = p_item_id AND s.warehouse_is_primary IS NOT TRUE AND s.pieces > 0.001),
        false
    )
    RETURNING id INTO v_line_id;

    INSERT INTO public.inventory_count_theory (line_id, system_pieces, system_quantity, system_value, other_warehouses_pieces)
    SELECT v_line_id,
           COALESCE((SELECT pieces FROM public.inventory_stock_at_date(v_ref) WHERE item_id = p_item_id), 0),
           COALESCE((SELECT quantity FROM public.inventory_stock_at_date(v_ref) WHERE item_id = p_item_id), 0),
           COALESCE((SELECT value FROM public.inventory_stock_at_date(v_ref) WHERE item_id = p_item_id), 0),
           COALESCE((SELECT SUM(s.pieces) FROM public.purchase_item_warehouse_stock s
                     WHERE s.item_id = p_item_id AND s.warehouse_is_primary IS NOT TRUE AND s.pieces > 0.001), 0);

    RETURN v_line_id;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_inventory_count_line(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_inventory_count_line(uuid, uuid) TO authenticated;
