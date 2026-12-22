BEGIN;

-- BR-16. The existing item_guard still checks paid rows and void permissions.
CREATE FUNCTION protect_kds_progress() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT (NEW.status = OLD.status
          OR (OLD.status = 'QUEUED' AND NEW.status = 'IN_PROGRESS')
          OR (OLD.status = 'IN_PROGRESS' AND NEW.status = 'DONE')
          OR NEW.status = 'VOIDED')
     OR (OLD.kds_ack_at IS NOT NULL AND NEW.kds_ack_at IS DISTINCT FROM OLD.kds_ack_at)
     OR (OLD.started_at IS NOT NULL AND NEW.started_at IS DISTINCT FROM OLD.started_at)
     OR (OLD.done_at IS NOT NULL AND NEW.done_at IS DISTINCT FROM OLD.done_at)
     OR (NEW.status = 'VOIDED' AND
         ROW(NEW.started_at,NEW.done_at) IS DISTINCT FROM ROW(OLD.started_at,OLD.done_at))
  THEN RAISE EXCEPTION 'INV-6: invalid KDS progress'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER kds_progress_guard BEFORE UPDATE ON order_items
  FOR EACH ROW EXECUTE FUNCTION protect_kds_progress();

-- Leave the migration owner able to record this and future migrations.
ALTER TABLE public._prisma_migrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public._prisma_migrations FROM PUBLIC;
DO $$
DECLARE r text;
BEGIN
  FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
    EXECUTE format('REVOKE ALL ON TABLE public._prisma_migrations FROM %I', r);
  END LOOP;
END $$;
COMMIT;
