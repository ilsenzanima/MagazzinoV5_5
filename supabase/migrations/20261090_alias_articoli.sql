-- Alias (nomi alternativi) degli articoli, passo 2 di 5 del lavoro su ricerca e doppioni.
-- Ogni articolo può avere altri nomi (es. «viti nere», «fosfatate da cartongesso») che si cercano insieme al nome,
-- con le stesse regole della ricerca tollerante (ordine libero, errori di battitura, jolly *).
-- Si modificano con le regole già esistenti sugli articoli (solo admin e operativo). Si può rieseguire senza problemi.
-- Richiede 20261089_ricerca_articoli_tollerante.sql già eseguito.

ALTER TABLE public.inventory ADD COLUMN IF NOT EXISTS aliases text[] NOT NULL DEFAULT '{}';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'inventory_aliases_max_30') THEN
    ALTER TABLE public.inventory ADD CONSTRAINT inventory_aliases_max_30 CHECK (cardinality(aliases) <= 30);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.get_inventory_search(
  p_search text,
  p_status text DEFAULT NULL::text,
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0,
  p_brand text DEFAULT NULL::text,
  p_type text DEFAULT NULL::text,
  p_warehouse_id uuid DEFAULT NULL::uuid,
  p_sort text DEFAULT 'name'::text,
  p_dir text DEFAULT 'asc'::text,
  p_equipment boolean DEFAULT NULL::boolean
)
RETURNS TABLE(id uuid, code text, name text, brand text, category text, quantity numeric, min_stock numeric, image_url text, description text, price numeric, location text, unit text, coefficient numeric, pieces numeric, supplier_code text, real_quantity numeric, model text, created_at timestamp with time zone, updated_at timestamp with time zone, next_check_date date, available_count numeric, purchased_quantity numeric, total_count bigint)
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_words text[];
  v_sort text := COALESCE(NULLIF(p_sort, ''), 'name');
  v_dir text := CASE WHEN lower(COALESCE(p_dir, 'asc')) = 'desc' THEN 'desc' ELSE 'asc' END;
BEGIN
  -- parole minuscole e senza accenti (massimo 8, per non appesantire la ricerca)
  v_words := string_to_array(public.search_norm(TRIM(COALESCE(p_search, ''))), ' ');
  v_words := array_remove(v_words, '');
  v_words := v_words[1:8];

  RETURN QUERY
  WITH fi AS (
    SELECT DISTINCT
      i.id, i.code, i.name, i.brand, i.category,
      CASE WHEN p_warehouse_id IS NOT NULL THEN COALESCE(wq.quantity, 0) ELSE i.quantity END AS quantity,
      i.min_stock,
      i.image_url, i.description, i.price, i.location, i.unit, i.coefficient,
      CASE WHEN p_warehouse_id IS NOT NULL THEN COALESCE(wq.pieces, 0) ELSE i.pieces END AS pieces,
      i.supplier_code, i.real_quantity, i.model, i.created_at, i.updated_at, i.next_check_date, i.available_count,
      (SELECT COALESCE(SUM(pi.quantity), 0) FROM purchase_items pi WHERE pi.item_id = i.id) AS purchased_quantity
    FROM inventory i
    LEFT JOIN inventory_supplier_codes isc ON isc.inventory_id = i.id
    LEFT JOIN public.inventory_stock_by_warehouse wq
      ON wq.item_id = i.id AND p_warehouse_id IS NOT NULL AND wq.warehouse_id = p_warehouse_id
    WHERE
    i.deleted_at IS NULL
    AND (p_warehouse_id IS NULL OR COALESCE(wq.quantity, 0) > 0.001 OR COALESCE(wq.pieces, 0) > 0.001)
    AND (array_length(v_words, 1) IS NULL OR (
      SELECT bool_and(
        public.inv_word_match(w, public.search_norm(i.name)) OR
        public.inv_word_match(w, public.search_norm(i.code)) OR
        public.inv_word_match(w, public.search_norm(i.brand)) OR
        public.inv_word_match(w, public.search_norm(i.category)) OR
        public.inv_word_match(w, public.search_norm(i.model)) OR
        public.inv_word_match(w, public.search_norm(i.supplier_code)) OR
        public.inv_word_match(w, public.search_norm(isc.code)) OR
        EXISTS (SELECT 1 FROM unnest(i.aliases) AS al WHERE public.inv_word_match(w, public.search_norm(al)))
      ) FROM unnest(v_words) AS w
    ))
    AND (p_status IS NULL OR p_status = 'all' OR
         (p_status = 'out_of_stock' AND (CASE WHEN p_warehouse_id IS NOT NULL THEN COALESCE(wq.quantity, 0) ELSE i.quantity END) <= 0) OR
         (p_status = 'low_stock' AND (CASE WHEN p_warehouse_id IS NOT NULL THEN COALESCE(wq.quantity, 0) ELSE i.quantity END) <= i.min_stock AND (CASE WHEN p_warehouse_id IS NOT NULL THEN COALESCE(wq.quantity, 0) ELSE i.quantity END) > 0))
    AND (p_brand IS NULL OR i.brand = p_brand)
    AND (p_type IS NULL OR i.category = p_type)
    AND (p_equipment IS NULL
         OR (p_equipment AND LOWER(COALESCE(i.category, '')) = 'attrezzatura')
         OR (NOT p_equipment AND LOWER(COALESCE(i.category, '')) <> 'attrezzatura'))
  ),
  ranked AS (
    -- rk = 0 se ogni parola è contenuta davvero (o corrisponde al jolly), 1 se serve la somiglianza
    SELECT fi.*,
      CASE WHEN array_length(v_words, 1) IS NULL THEN 0 ELSE
        CASE WHEN (
          SELECT bool_and(
            public.inv_word_match(w, public.search_norm(fi.name), false) OR
            public.inv_word_match(w, public.search_norm(fi.code), false) OR
            public.inv_word_match(w, public.search_norm(fi.brand), false) OR
            public.inv_word_match(w, public.search_norm(fi.category), false) OR
            public.inv_word_match(w, public.search_norm(fi.model), false) OR
            public.inv_word_match(w, public.search_norm(fi.supplier_code), false) OR
            EXISTS (SELECT 1 FROM inventory_supplier_codes c WHERE c.inventory_id = fi.id AND public.inv_word_match(w, public.search_norm(c.code), false)) OR
            EXISTS (SELECT 1 FROM inventory inv2, unnest(inv2.aliases) AS al WHERE inv2.id = fi.id AND public.inv_word_match(w, public.search_norm(al), false))
          ) FROM unnest(v_words) AS w
        ) THEN 0 ELSE 1 END
      END AS rk
    FROM fi
  )
  SELECT r.id, r.code, r.name, r.brand, r.category, r.quantity, r.min_stock, r.image_url, r.description, r.price, r.location, r.unit, r.coefficient, r.pieces, r.supplier_code, r.real_quantity, r.model, r.created_at, r.updated_at, r.next_check_date, r.available_count, r.purchased_quantity,
         (SELECT COUNT(*) FROM ranked)::bigint
  FROM ranked r
  ORDER BY
    -- con una ricerca scritta e ordine predefinito, prima chi contiene davvero le parole
    CASE WHEN v_sort = 'name' AND v_dir = 'asc' THEN r.rk END ASC NULLS LAST,
    CASE WHEN v_dir = 'asc' THEN (CASE v_sort WHEN 'code' THEN r.code WHEN 'name' THEN r.name WHEN 'model' THEN r.model WHEN 'brand' THEN r.brand WHEN 'type' THEN r.category WHEN 'location' THEN r.location END) END ASC NULLS LAST,
    CASE WHEN v_dir = 'desc' THEN (CASE v_sort WHEN 'code' THEN r.code WHEN 'name' THEN r.name WHEN 'model' THEN r.model WHEN 'brand' THEN r.brand WHEN 'type' THEN r.category WHEN 'location' THEN r.location END) END DESC NULLS LAST,
    CASE WHEN v_dir = 'asc' THEN (CASE v_sort WHEN 'quantity' THEN r.quantity WHEN 'min_stock' THEN r.min_stock WHEN 'available_count' THEN r.available_count WHEN 'purchased' THEN r.purchased_quantity END) END ASC NULLS LAST,
    CASE WHEN v_dir = 'desc' THEN (CASE v_sort WHEN 'quantity' THEN r.quantity WHEN 'min_stock' THEN r.min_stock WHEN 'available_count' THEN r.available_count WHEN 'purchased' THEN r.purchased_quantity END) END DESC NULLS LAST,
    CASE WHEN v_dir = 'asc' AND v_sort = 'next_check_date' THEN r.next_check_date END ASC NULLS LAST,
    CASE WHEN v_dir = 'desc' AND v_sort = 'next_check_date' THEN r.next_check_date END DESC NULLS LAST,
    r.name ASC, r.id
  LIMIT p_limit OFFSET p_offset;
END;
$function$;
