BEGIN;

-- Existing paid rows have no marker and remain sealed. Use the full transaction
-- ID, not the 32-bit tuple xmin. Include transaction start time across restores.
ALTER TABLE orders ADD COLUMN settlement_tx text;

CREATE FUNCTION settlement_marker() RETURNS text LANGUAGE sql STABLE AS $$
  SELECT pg_current_xact_id()::text || ':' || extract(epoch FROM transaction_timestamp())::text
$$;

CREATE FUNCTION stamp_settlement() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.settlement_tx := CASE WHEN NEW.status = 'PAID' THEN settlement_marker() END;
  RETURN NEW;
END $$;
CREATE TRIGGER stamp_settlement_guard BEFORE INSERT OR UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION stamp_settlement();

-- Lock before inspecting status. A concurrent settlement may not yet be visible
-- to a WHERE status = 'PAID' filter in the statement snapshot.
CREATE FUNCTION protect_paid_children() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  target_id text;
  source_id text;
  parent record;
BEGIN
  IF TG_TABLE_NAME = 'order_item_modifiers' THEN
    SELECT order_id INTO STRICT target_id FROM order_items WHERE id = NEW.order_item_id FOR SHARE;
  ELSIF TG_TABLE_NAME = 'payments' THEN
    target_id := NEW.order_id;
  ELSE
    IF TG_OP = 'UPDATE' THEN
      -- The previous triggers still enforce valid KDS transitions and timestamps.
      IF (to_jsonb(OLD) - ARRAY['status','started_at','done_at','kds_ack_at','updated_at']) =
         (to_jsonb(NEW) - ARRAY['status','started_at','done_at','kds_ack_at','updated_at'])
         AND NEW.status <> 'VOIDED' THEN RETURN NEW; END IF;
    END IF;
    IF TG_OP <> 'INSERT' THEN source_id := OLD.order_id; END IF;
    IF TG_OP <> 'DELETE' THEN target_id := NEW.order_id; END IF;
  END IF;

  FOR parent IN
    SELECT id, status, payment_mode, paid_shift_id, settlement_tx
    FROM orders WHERE id IN (source_id, target_id) ORDER BY id FOR SHARE
  LOOP
    IF TG_TABLE_NAME = 'payments' THEN
      IF parent.status <> 'PAID' OR parent.paid_shift_id IS DISTINCT FROM NEW.shift_id
         OR parent.settlement_tx IS DISTINCT FROM settlement_marker() THEN
        RAISE EXCEPTION 'INV-6: receipt outside settlement';
      END IF;
    ELSIF parent.status = 'PAID' THEN
      -- A new PAY_FIRST order is already PAID when its initial lines are inserted.
      IF TG_OP <> 'INSERT' OR parent.payment_mode <> 'PAY_FIRST'
         OR parent.settlement_tx IS DISTINCT FROM settlement_marker() THEN
        RAISE EXCEPTION 'INV-6: order is already paid';
      END IF;
    END IF;
  END LOOP;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER paid_item_guard BEFORE INSERT OR UPDATE OR DELETE ON order_items
  FOR EACH ROW EXECUTE FUNCTION protect_paid_children();
CREATE TRIGGER paid_modifier_guard BEFORE INSERT ON order_item_modifiers
  FOR EACH ROW EXECUTE FUNCTION protect_paid_children();
CREATE TRIGGER paid_receipt_guard BEFORE INSERT ON payments
  FOR EACH ROW EXECUTE FUNCTION protect_paid_children();

COMMIT;
