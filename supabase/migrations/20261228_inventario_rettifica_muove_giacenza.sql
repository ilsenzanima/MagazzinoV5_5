-- Conta inventario, passo 9: la rettifica MUOVE la giacenza (non e' piu sempre fittizia).
--
-- Cambia solo il controllo sulle righe di bolla con "Sistemo la discrepanza": prima il database forzava la riga a
-- fittizia; ora la lascia com'e (normale uscita/vendita/entrata: scarica o carica davvero la giacenza e porta la
-- discrepanza a zero). Se chi fa la bolla spunta anche "Fittizio" la riga resta fittizia, a sua scelta.
-- Restano i controlli su ruolo, tipo di bolla, direzione (eccesso -> uscita/vendita, difetto -> entrata) e quantita massima.
--
-- Undo: rieseguire la funzione delivery_item_discrepancy_check del file 20261227 (quella con NEW.is_fictitious := true).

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

