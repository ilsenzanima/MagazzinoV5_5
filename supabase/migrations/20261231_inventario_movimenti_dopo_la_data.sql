-- Conta inventario: i movimenti fatti DOPO la fotografia e PRIMA del momento della conta rientrano nel teorico.
--
-- Esempio: 100 pezzi alla data di riferimento, durante la conta escono 50 per un cantiere (o ne rientrano), poi si
-- contano 50. Prima la differenza risultava -50 (eccesso a sistema); ora il teorico atteso e' 100 - 50 = 50 e la differenza e' 0.
--
-- Regole:
--   - "Momento della conta" di una riga = ora dell'ultimo inserimento di conta di quell'articolo (se l'admin ha scelto
--     un valore senza inserimenti: ora dell'ultima modifica della riga). Senza conta: nessun movimento viene sommato.
--   - Contano i movimenti NON presenti nella fotografia: bolle di uscita/vendita (meno) e di entrata/rientro (piu), e
--     acquisti consegnati, con data documento dopo la data di riferimento OPPURE registrati dopo la fotografia
--     (la fotografia e' scattata alla creazione della riga), purche' registrati entro il momento della conta.
--   - Resi al fornitore (returned_pieces/returned_at) tolgono pezzi dal momento del reso.
--   - La data di registrazione e' quella della riga (created_at di riga di bolla o di acquisto), non del documento.
--   - Restano fuori: righe fittizie, righe di rettifica inventario (adjusts_inventory_discrepancy), movimenti registrati
--     dopo il momento della conta (restano un avviso).
--   - Teorico atteso = fotografia + movimenti considerati. La fotografia (inventory_count_theory) non viene modificata.
--
-- Undo: ripristinare _inventory_discrepancy_rows con la definizione di 20261227_inventario_rettifiche.sql, poi
--       DROP FUNCTION public.inventory_count_movements(uuid); DROP FUNCTION public._inventory_moved(uuid, uuid);

-- 1. Pezzi mossi per articolo di una conta (interna): contati nel teorico e non ancora considerati
CREATE OR REPLACE FUNCTION public._inventory_moved(p_count_id uuid, p_item_id uuid DEFAULT NULL)
RETURNS TABLE (item_id uuid, moved_counted numeric, moved_not_counted numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
    WITH c AS (
        SELECT id, reference_date AS d FROM public.inventory_counts WHERE id = p_count_id
    ),
    ln AS (
        SELECT l.item_id, l.created_at AS snap_at,
               CASE WHEN l.final_pieces IS NOT NULL
                         OR EXISTS (SELECT 1 FROM public.inventory_count_entries e WHERE e.line_id = l.id)
                    THEN COALESCE((SELECT max(e.created_at) FROM public.inventory_count_entries e WHERE e.line_id = l.id), l.updated_at)
               END AS counted_at
        FROM public.inventory_count_lines l
        WHERE l.count_id = p_count_id AND (p_item_id IS NULL OR l.item_id = p_item_id)
    ),
    mov AS (
        SELECT dni.inventory_id AS item_id, dn.date AS doc_date, dni.created_at AS registered_at,
               CASE WHEN dn.type IN ('exit', 'sale') THEN -COALESCE(dni.pieces, 0) ELSE COALESCE(dni.pieces, 0) END AS pieces
        FROM public.delivery_note_items dni
        JOIN public.delivery_notes dn ON dn.id = dni.delivery_note_id
        WHERE dn.type IN ('exit', 'sale', 'entry')
          AND dni.is_fictitious IS NOT TRUE
          AND NOT dni.adjusts_inventory_discrepancy
          AND dni.inventory_id IS NOT NULL
          AND (p_item_id IS NULL OR dni.inventory_id = p_item_id)
        UNION ALL
        SELECT pi.item_id, p.delivery_note_date, pi.created_at, COALESCE(pi.pieces, 0)
        FROM public.purchase_items pi
        JOIN public.purchases p ON p.id = pi.purchase_id
        WHERE p.deleted_at IS NULL AND p.order_type = 'purchase' AND COALESCE(pi.job_id, p.job_id) IS NULL
          AND (p_item_id IS NULL OR pi.item_id = p_item_id)
        UNION ALL
        -- resi al fornitore: tolgono pezzi dal momento del reso (senza data del reso la fotografia li conta gia)
        SELECT pi.item_id, pi.returned_at::date, pi.returned_at, -COALESCE(pi.returned_pieces, 0)
        FROM public.purchase_items pi
        JOIN public.purchases p ON p.id = pi.purchase_id
        WHERE p.deleted_at IS NULL AND p.order_type = 'purchase' AND COALESCE(pi.job_id, p.job_id) IS NULL
          AND pi.returned_pieces IS NOT NULL AND pi.returned_at IS NOT NULL
          AND (p_item_id IS NULL OR pi.item_id = p_item_id)
    )
    SELECT ln.item_id,
           COALESCE(SUM(m.pieces) FILTER (WHERE ln.counted_at IS NOT NULL AND m.registered_at <= ln.counted_at), 0),
           COALESCE(SUM(m.pieces) FILTER (WHERE ln.counted_at IS NULL OR m.registered_at > ln.counted_at), 0)
    FROM ln
    JOIN mov m ON m.item_id = ln.item_id
    CROSS JOIN c
    WHERE (m.doc_date > c.d OR m.registered_at > ln.snap_at)
    GROUP BY ln.item_id
$$;
REVOKE ALL ON FUNCTION public._inventory_moved(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- 2. Per la schermata di revisione (solo admin)
CREATE OR REPLACE FUNCTION public.inventory_count_movements(p_count_id uuid)
RETURNS TABLE (item_id uuid, moved_counted numeric, moved_not_counted numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
    SELECT m.item_id, m.moved_counted, m.moved_not_counted
    FROM public._inventory_moved(p_count_id, NULL) m
    WHERE (SELECT public.get_my_role()) = 'admin'
      AND (m.moved_counted <> 0 OR m.moved_not_counted <> 0)
    ORDER BY m.item_id
$$;
REVOKE ALL ON FUNCTION public.inventory_count_movements(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.inventory_count_movements(uuid) TO authenticated;

-- 3. Scheda articolo e rettifiche: il «sistema» di ogni conta e' il teorico atteso (fotografia + movimenti considerati)
CREATE OR REPLACE FUNCTION public._inventory_discrepancy_rows(p_item_id uuid, p_exclude_row uuid DEFAULT NULL)
RETURNS TABLE (kind text, ref_id uuid, label text, event_at timestamptz, ref_date date, status text,
               system_pieces numeric, counted_pieces numeric, diff_pieces numeric, doc_type text, doc_number text, created_by uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
    WITH counts AS (
        SELECT c.id, c.name, c.reference_date, c.status::text AS status, c.created_at,
               t.system_pieces + COALESCE(mv.moved_counted, 0) AS system_pieces,
               COALESCE(l.final_pieces, (
                   SELECT e.counted_pieces FROM public.inventory_count_entries e
                   WHERE e.line_id = l.id ORDER BY e.created_at DESC LIMIT 1)) AS counted
        FROM public.inventory_count_lines l
        JOIN public.inventory_counts c ON c.id = l.count_id
        LEFT JOIN public.inventory_count_theory t ON t.line_id = l.id
        LEFT JOIN LATERAL (
            SELECT m.moved_counted FROM public._inventory_moved(c.id, p_item_id) m WHERE m.item_id = p_item_id
        ) mv ON true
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
