-- Reso al fornitore come bolla di movimentazione (tipo 'return').
--
-- Prima il reso era solo un'annotazione sulla riga d'acquisto (purchase_items.returned_*).
-- Ora la fonte di verita' e' la bolla di reso (delivery_notes type='return' + righe collegate
-- al lotto d'acquisto) e returned_* diventa un TOTALE CALCOLATO dal database: la giacenza continua
-- a essere mossa dal trigger esistente handle_purchase_item_change (nessuna doppia sottrazione),
-- e fatture/statistiche che leggono returned_* continuano a funzionare.
--
-- Nota: il vecchio reso senza bolla (bolla WURTH 8835769458) NON viene toccato qui: va convertito
-- a parte prima del merge. Finche' non e' convertito, su quella riga non si possono fare nuovi resi.

-- 1) Tipo reso, fornitore, acquisto collegato, motivo e stato
ALTER TABLE public.delivery_notes
  ADD COLUMN IF NOT EXISTS supplier_id uuid REFERENCES public.suppliers(id),
  ADD COLUMN IF NOT EXISTS purchase_id uuid REFERENCES public.purchases(id),
  ADD COLUMN IF NOT EXISTS return_reason text,
  ADD COLUMN IF NOT EXISTS return_status text;

ALTER TABLE public.delivery_notes DROP CONSTRAINT IF EXISTS delivery_notes_type_check;
ALTER TABLE public.delivery_notes ADD CONSTRAINT delivery_notes_type_check
  CHECK (type = ANY (ARRAY['entry'::text, 'exit'::text, 'sale'::text, 'waste'::text, 'transfer'::text, 'return'::text]));

ALTER TABLE public.delivery_notes DROP CONSTRAINT IF EXISTS delivery_notes_return_reason_check;
ALTER TABLE public.delivery_notes ADD CONSTRAINT delivery_notes_return_reason_check
  CHECK (return_reason IS NULL OR return_reason IN ('defective', 'wrong_order', 'excess', 'other'));
ALTER TABLE public.delivery_notes DROP CONSTRAINT IF EXISTS delivery_notes_return_status_check;
ALTER TABLE public.delivery_notes ADD CONSTRAINT delivery_notes_return_status_check
  CHECK (return_status IS NULL OR return_status IN ('to_ship', 'shipped', 'credit_note_received'));
-- Una bolla di reso ha sempre fornitore, acquisto, sede di partenza, indirizzo di destinazione, motivo e stato
ALTER TABLE public.delivery_notes DROP CONSTRAINT IF EXISTS delivery_notes_return_fields_check;
ALTER TABLE public.delivery_notes ADD CONSTRAINT delivery_notes_return_fields_check
  CHECK (type <> 'return' OR (
    supplier_id IS NOT NULL AND purchase_id IS NOT NULL AND from_warehouse_id IS NOT NULL
    AND COALESCE(btrim(delivery_location), '') <> ''
    AND return_reason IS NOT NULL AND return_status IS NOT NULL
  ));

CREATE INDEX IF NOT EXISTS delivery_notes_purchase_id_idx ON public.delivery_notes (purchase_id) WHERE purchase_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS delivery_notes_supplier_id_idx ON public.delivery_notes (supplier_id) WHERE supplier_id IS NOT NULL;

-- 2) Dove si trova il lotto: la bolla di reso toglie dalla sede di partenza
CREATE OR REPLACE VIEW public.purchase_item_warehouse_stock WITH (security_invoker = true) AS
 WITH net AS (
         SELECT dni.purchase_item_id,
            m.warehouse_id,
            sum(m.sign::numeric * dni.quantity) AS quantity
           FROM delivery_note_items dni
             JOIN delivery_notes dn ON dn.id = dni.delivery_note_id
             CROSS JOIN LATERAL ( VALUES (
                        CASE
                            WHEN dn.type = 'transfer'::text OR dn.type = 'entry'::text AND dni.is_fictitious IS NOT TRUE THEN dn.to_warehouse_id
                            ELSE NULL::uuid
                        END,1), (
                        CASE
                            WHEN dn.type = 'transfer'::text OR dn.type = 'return'::text OR (dn.type = ANY (ARRAY['exit'::text, 'sale'::text])) AND dni.is_fictitious IS NOT TRUE THEN dn.from_warehouse_id
                            ELSE NULL::uuid
                        END,'-1'::integer)) m(warehouse_id, sign)
          WHERE dni.purchase_item_id IS NOT NULL AND m.warehouse_id IS NOT NULL
          GROUP BY dni.purchase_item_id, m.warehouse_id
        ), lots AS (
         SELECT a.purchase_item_id,
            a.item_id,
            a.remaining_quantity AS quantity,
            a.remaining_pieces AS pieces,
            COALESCE(pi.warehouse_id, p.warehouse_id, ( SELECT w_1.id
                   FROM warehouses w_1
                  WHERE w_1.is_primary
                 LIMIT 1)) AS base_warehouse_id
           FROM purchase_batch_availability a
             JOIN purchase_items pi ON pi.id = a.purchase_item_id
             JOIN purchases p ON p.id = pi.purchase_id
        ), capped AS (
         SELECT l.purchase_item_id,
            l.item_id,
            n.warehouse_id,
            LEAST(n.quantity, GREATEST(l.quantity - COALESCE(sum(n.quantity) OVER (PARTITION BY l.purchase_item_id ORDER BY n.warehouse_id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0::numeric), 0::numeric)) AS quantity,
            l.quantity AS lot_quantity,
            l.pieces AS lot_pieces
           FROM lots l
             JOIN net n ON n.purchase_item_id = l.purchase_item_id
          WHERE n.warehouse_id <> l.base_warehouse_id AND n.quantity > 0.001 AND l.quantity > 0.001
        ), away AS (
         SELECT c.purchase_item_id,
            c.item_id,
            c.warehouse_id,
            c.quantity,
            c.lot_pieces * c.quantity / c.lot_quantity AS pieces
           FROM capped c
          WHERE c.quantity > 0.001
        ), split AS (
         SELECT away.purchase_item_id,
            away.item_id,
            away.warehouse_id,
            away.quantity,
            away.pieces
           FROM away
        UNION ALL
         SELECT l.purchase_item_id,
            l.item_id,
            l.base_warehouse_id,
            l.quantity - COALESCE(sum(a.quantity), 0::numeric),
            l.pieces - COALESCE(sum(a.pieces), 0::numeric)
           FROM lots l
             LEFT JOIN away a ON a.purchase_item_id = l.purchase_item_id
          GROUP BY l.purchase_item_id, l.item_id, l.base_warehouse_id, l.quantity, l.pieces
        )
 SELECT s.purchase_item_id,
    s.item_id,
    s.warehouse_id,
    w.name AS warehouse_name,
    w.is_primary AS warehouse_is_primary,
    s.quantity,
    s.pieces
   FROM split s
     JOIN warehouses w ON w.id = s.warehouse_id;

GRANT SELECT ON public.purchase_item_warehouse_stock TO authenticated;

-- 3) returned_* sulla riga d'acquisto = totale delle bolle di reso (aggiornato dal database).
-- L'UPDATE fa scattare handle_purchase_item_change, che muove la giacenza generale.
CREATE OR REPLACE FUNCTION public.sync_purchase_item_returns()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_id uuid;
    v_ids uuid[] := ARRAY[]::uuid[];
    v_note_id uuid;
    v_qty numeric;
    v_pcs numeric;
    v_price numeric;
    v_at timestamptz;
    v_by uuid;
BEGIN
    -- Solo le righe delle bolle di reso: il vecchio reso senza bolla non va toccato
    IF TG_OP <> 'INSERT' THEN
        SELECT id INTO v_note_id FROM delivery_notes WHERE id = OLD.delivery_note_id AND type = 'return';
        IF v_note_id IS NOT NULL AND OLD.purchase_item_id IS NOT NULL THEN
            v_ids := v_ids || OLD.purchase_item_id;
        END IF;
    END IF;
    IF TG_OP <> 'DELETE' THEN
        SELECT id INTO v_note_id FROM delivery_notes WHERE id = NEW.delivery_note_id AND type = 'return';
        IF v_note_id IS NOT NULL AND NEW.purchase_item_id IS NOT NULL AND NOT (NEW.purchase_item_id = ANY (v_ids)) THEN
            v_ids := v_ids || NEW.purchase_item_id;
        END IF;
    END IF;

    FOREACH v_id IN ARRAY v_ids LOOP
        SELECT sum(dni.quantity),
               sum(dni.pieces),
               sum(dni.quantity * COALESCE(dni.price, 0)) / NULLIF(sum(dni.quantity), 0),
               max(dn.created_at)
          INTO v_qty, v_pcs, v_price, v_at
          FROM delivery_note_items dni
          JOIN delivery_notes dn ON dn.id = dni.delivery_note_id
         WHERE dni.purchase_item_id = v_id AND dn.type = 'return';

        SELECT dn.created_by INTO v_by
          FROM delivery_note_items dni
          JOIN delivery_notes dn ON dn.id = dni.delivery_note_id
         WHERE dni.purchase_item_id = v_id AND dn.type = 'return'
         ORDER BY dn.created_at DESC
         LIMIT 1;

        IF v_qty IS NULL OR v_qty <= 0 THEN
            UPDATE purchase_items
               SET returned_quantity = NULL, returned_pieces = NULL, returned_price = NULL,
                   returned_at = NULL, returned_by = NULL
             WHERE id = v_id;
        ELSE
            UPDATE purchase_items
               SET returned_quantity = v_qty, returned_pieces = v_pcs, returned_price = v_price,
                   returned_at = v_at, returned_by = v_by
             WHERE id = v_id;
        END IF;
    END LOOP;

    RETURN NULL;
END;
$function$;

DROP TRIGGER IF EXISTS sync_purchase_item_returns_trigger ON public.delivery_note_items;
CREATE TRIGGER sync_purchase_item_returns_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.delivery_note_items
  FOR EACH ROW EXECUTE FUNCTION public.sync_purchase_item_returns();

-- Eliminando una bolla di reso si eliminano prima le righe, mentre la bolla esiste ancora:
-- cosi' il totale sulla riga d'acquisto e la giacenza tornano a posto
CREATE OR REPLACE FUNCTION public.remove_return_note_items()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    IF OLD.type = 'return' THEN
        DELETE FROM delivery_note_items WHERE delivery_note_id = OLD.id;
    END IF;
    RETURN OLD;
END;
$function$;

DROP TRIGGER IF EXISTS a_remove_return_note_items ON public.delivery_notes;
CREATE TRIGGER a_remove_return_note_items
  BEFORE DELETE ON public.delivery_notes
  FOR EACH ROW EXECUTE FUNCTION public.remove_return_note_items();

-- 4) Riga d'acquisto con reso: quantita', pezzi, articolo e commessa non si modificano
CREATE OR REPLACE FUNCTION public.block_purchase_item_edit_with_return()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
    v_number text;
BEGIN
    IF ABS(COALESCE(NEW.quantity, 0) - COALESCE(OLD.quantity, 0)) > 0.0005
       OR ABS(COALESCE(NEW.pieces, 0) - COALESCE(OLD.pieces, 0)) > 0.0005
       OR NEW.item_id IS DISTINCT FROM OLD.item_id
       OR NEW.job_id IS DISTINCT FROM OLD.job_id
       OR NEW.purchase_id IS DISTINCT FROM OLD.purchase_id THEN
        SELECT dn.number INTO v_number
          FROM delivery_note_items dni
          JOIN delivery_notes dn ON dn.id = dni.delivery_note_id
         WHERE dni.purchase_item_id = OLD.id AND dn.type = 'return'
         LIMIT 1;
        IF v_number IS NOT NULL THEN
            RAISE EXCEPTION 'Impossibile modificare questa riga: ha un reso collegato (bolla di reso %). Elimina prima la bolla di reso.', v_number;
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS block_purchase_item_edit_with_return_trigger ON public.purchase_items;
CREATE TRIGGER block_purchase_item_edit_with_return_trigger
  BEFORE UPDATE ON public.purchase_items
  FOR EACH ROW EXECUTE FUNCTION public.block_purchase_item_edit_with_return();

-- 5) Acquisto con reso: niente cestino, niente cambio fornitore
CREATE OR REPLACE FUNCTION public.block_purchase_change_with_return()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
    v_number text;
BEGIN
    IF (NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL)
       OR NEW.supplier_id IS DISTINCT FROM OLD.supplier_id
       OR NEW.order_type IS DISTINCT FROM OLD.order_type THEN
        SELECT dn.number INTO v_number
          FROM delivery_notes dn
         WHERE dn.purchase_id = OLD.id AND dn.type = 'return'
         LIMIT 1;
        IF v_number IS NOT NULL THEN
            RAISE EXCEPTION 'Impossibile modificare o eliminare questo acquisto: ha una bolla di reso collegata (n. %). Elimina prima la bolla di reso.', v_number;
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS block_purchase_change_with_return_trigger ON public.purchases;
CREATE TRIGGER block_purchase_change_with_return_trigger
  BEFORE UPDATE ON public.purchases
  FOR EACH ROW EXECUTE FUNCTION public.block_purchase_change_with_return();

-- 6) Registra una bolla di reso in un'unica operazione sicura (controlli nel database)
-- p_lines: [{"purchase_item_id": "...", "quantity": 3, "pieces": 3, "price": 7.4}, ...]
CREATE OR REPLACE FUNCTION public.create_supplier_return(
    p_purchase_id uuid,
    p_number text,
    p_date date,
    p_from_warehouse_id uuid,
    p_reason text,
    p_notes text,
    p_lines jsonb
) RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_user uuid := auth.uid();
    v_role text;
    v_purchase purchases%ROWTYPE;
    v_supplier_address text;
    v_warehouse warehouses%ROWTYPE;
    v_note_id uuid;
    v_line jsonb;
    v_pi purchase_items%ROWTYPE;
    v_qty numeric;
    v_pcs numeric;
    v_price numeric;
    v_avail_qty numeric;
    v_avail_pcs numeric;
    v_number text := btrim(COALESCE(p_number, ''));
    v_count int := 0;
BEGIN
    SELECT role INTO v_role FROM profiles WHERE id = v_user;
    IF v_user IS NULL OR v_role IS NULL OR v_role NOT IN ('admin', 'operativo') THEN
        RAISE EXCEPTION 'Non hai i permessi per registrare un reso.';
    END IF;

    IF v_number = '' THEN RAISE EXCEPTION 'Indica il numero della bolla di reso.'; END IF;
    IF p_date IS NULL THEN RAISE EXCEPTION 'Indica la data del reso.'; END IF;
    IF p_reason IS NULL OR p_reason NOT IN ('defective', 'wrong_order', 'excess', 'other') THEN
        RAISE EXCEPTION 'Indica il motivo del reso.';
    END IF;
    IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
        RAISE EXCEPTION 'Seleziona almeno un materiale da rendere.';
    END IF;
    IF EXISTS (SELECT 1 FROM delivery_notes WHERE lower(btrim(number)) = lower(v_number)) THEN
        RAISE EXCEPTION 'Esiste già una bolla con il numero %.', v_number;
    END IF;

    SELECT * INTO v_purchase FROM purchases WHERE id = p_purchase_id FOR UPDATE;
    IF NOT FOUND OR v_purchase.deleted_at IS NOT NULL OR v_purchase.order_type <> 'purchase' THEN
        RAISE EXCEPTION 'Bolla d''acquisto non trovata o non valida per un reso.';
    END IF;
    IF v_purchase.supplier_id IS NULL THEN
        RAISE EXCEPTION 'La bolla d''acquisto non ha un fornitore.';
    END IF;
    IF v_purchase.job_id IS NOT NULL THEN
        RAISE EXCEPTION 'Gli acquisti in commessa non si possono rendere da qui.';
    END IF;

    SELECT btrim(COALESCE(address, '')) INTO v_supplier_address FROM suppliers WHERE id = v_purchase.supplier_id;
    IF COALESCE(v_supplier_address, '') = '' THEN
        RAISE EXCEPTION 'Il fornitore non ha un indirizzo: inseriscilo prima di fare il reso.';
    END IF;

    SELECT * INTO v_warehouse FROM warehouses WHERE id = p_from_warehouse_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Sede di partenza non valida.'; END IF;

    INSERT INTO delivery_notes (
        type, number, date, causal, pickup_location, delivery_location,
        from_warehouse_id, supplier_id, purchase_id, return_reason, return_status, notes, created_by
    ) VALUES (
        'return', v_number, p_date, 'Reso al fornitore',
        btrim(COALESCE(v_warehouse.name, '') || ' ' || COALESCE(v_warehouse.address, '')),
        v_supplier_address,
        p_from_warehouse_id, v_purchase.supplier_id, p_purchase_id, p_reason, 'to_ship',
        NULLIF(btrim(COALESCE(p_notes, '')), ''), v_user
    ) RETURNING id INTO v_note_id;

    FOR v_line IN SELECT * FROM jsonb_array_elements(p_lines) LOOP
        v_qty := (v_line->>'quantity')::numeric;
        v_pcs := NULLIF(v_line->>'pieces', '')::numeric;
        IF v_qty IS NULL OR v_qty <= 0 THEN
            RAISE EXCEPTION 'Quantità del reso non valida.';
        END IF;

        -- Blocca la riga d'acquisto: due resi insieme sullo stesso lotto si mettono in fila
        SELECT * INTO v_pi FROM purchase_items
         WHERE id = (v_line->>'purchase_item_id')::uuid AND purchase_id = p_purchase_id
         FOR UPDATE;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Una riga non appartiene alla bolla d''acquisto scelta.';
        END IF;
        IF v_pi.job_id IS NOT NULL THEN
            RAISE EXCEPTION 'Una riga è assegnata a una commessa: non si può rendere da qui.';
        END IF;
        IF v_pi.returned_at IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM delivery_note_items dni JOIN delivery_notes dn ON dn.id = dni.delivery_note_id
             WHERE dni.purchase_item_id = v_pi.id AND dn.type = 'return'
        ) THEN
            RAISE EXCEPTION 'Questa riga ha un reso registrato con il vecchio metodo: va prima convertito in bolla di reso.';
        END IF;

        SELECT COALESCE(sum(quantity), 0), COALESCE(sum(pieces), 0)
          INTO v_avail_qty, v_avail_pcs
          FROM purchase_item_warehouse_stock
         WHERE purchase_item_id = v_pi.id AND warehouse_id = p_from_warehouse_id;

        IF v_qty > v_avail_qty + 0.001 THEN
            RAISE EXCEPTION 'Quantità da rendere (%) superiore a quella disponibile nella sede scelta (%).', v_qty, round(v_avail_qty, 3);
        END IF;
        IF v_pcs IS NOT NULL AND v_pcs > v_avail_pcs + 0.001 THEN
            RAISE EXCEPTION 'Pezzi da rendere (%) superiori a quelli disponibili nella sede scelta (%).', v_pcs, round(v_avail_pcs, 3);
        END IF;

        v_price := COALESCE(NULLIF(v_line->>'price', '')::numeric, v_pi.price, 0);

        INSERT INTO delivery_note_items (
            delivery_note_id, inventory_id, purchase_item_id, quantity, pieces, coefficient, price, is_fictitious
        ) VALUES (
            v_note_id, v_pi.item_id, v_pi.id, v_qty, v_pcs, COALESCE(v_pi.coefficient, 1), v_price, false
        );
        v_count := v_count + 1;
    END LOOP;

    RETURN v_note_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_supplier_return(uuid, text, date, uuid, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_supplier_return(uuid, text, date, uuid, text, text, jsonb) TO authenticated;
