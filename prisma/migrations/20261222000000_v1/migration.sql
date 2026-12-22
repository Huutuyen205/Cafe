BEGIN;
-- CreateEnum
CREATE TYPE "CategoryStatus" AS ENUM ('ACTIVE', 'HIDDEN');

-- CreateEnum
CREATE TYPE "MenuItemStatus" AS ENUM ('AVAILABLE', 'OUT_OF_STOCK', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SizeStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "ModifierStatus" AS ENUM ('AVAILABLE', 'OUT_OF_STOCK');

-- CreateEnum
CREATE TYPE "ShiftStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "ServiceType" AS ENUM ('DINE_IN', 'TAKEAWAY');

-- CreateEnum
CREATE TYPE "PaymentMode" AS ENUM ('PAY_FIRST', 'PAY_LATER');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('SUBMITTED', 'PAID', 'VOIDED', 'MERGED');

-- CreateEnum
CREATE TYPE "DiscountType" AS ENUM ('PERCENT', 'AMOUNT');

-- CreateEnum
CREATE TYPE "ItemStatus" AS ENUM ('QUEUED', 'IN_PROGRESS', 'DONE', 'VOIDED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'VIETQR', 'CARD');

-- CreateTable
CREATE TABLE "login_attempt_lockouts" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "failed_count" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "login_attempt_lockouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "areas" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tables" (
    "id" TEXT NOT NULL,
    "area_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "status" "CategoryStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_items" (
    "id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "base_price" INTEGER NOT NULL,
    "status" "MenuItemStatus" NOT NULL DEFAULT 'AVAILABLE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "menu_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "size_options" (
    "id" TEXT NOT NULL,
    "menu_item_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "extra_price" INTEGER NOT NULL,
    "status" "SizeStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "size_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modifiers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "status" "ModifierStatus" NOT NULL DEFAULT 'AVAILABLE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "modifiers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shifts" (
    "id" TEXT NOT NULL,
    "status" "ShiftStatus" NOT NULL DEFAULT 'OPEN',
    "opened_by" TEXT NOT NULL,
    "opened_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "opening_cash" INTEGER NOT NULL,
    "closed_by" TEXT,
    "closed_at" TIMESTAMP(3),
    "counted_cash" INTEGER,
    "expected_cash" INTEGER,
    "variance" INTEGER,
    "explanation" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shifts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "shift_id" TEXT NOT NULL,
    "table_id" TEXT,
    "table_name" TEXT,
    "service_type" "ServiceType" NOT NULL,
    "payment_mode" "PaymentMode" NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'SUBMITTED',
    "created_by" TEXT NOT NULL,
    "created_by_name" TEXT NOT NULL,
    "draft_started_at" TIMESTAMP(3) NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paid_at" TIMESTAMP(3),
    "paid_by" TEXT,
    "paid_by_name" TEXT,
    "paid_shift_id" TEXT,
    "subtotal" INTEGER NOT NULL,
    "discount_type" "DiscountType",
    "discount_value" INTEGER,
    "discount_amount" INTEGER NOT NULL DEFAULT 0,
    "discount_reason" TEXT,
    "discount_approved_by" TEXT,
    "total" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "voided_at" TIMESTAMP(3),
    "voided_by" TEXT,
    "void_approved_by" TEXT,
    "void_reason" TEXT,
    "merged_into_order_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "batch_no" INTEGER NOT NULL,
    "menu_item_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "base_price" INTEGER NOT NULL,
    "size_option_id" TEXT,
    "size_name" TEXT,
    "extra_price" INTEGER NOT NULL DEFAULT 0,
    "unit_price" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "note" TEXT,
    "line_total" INTEGER NOT NULL,
    "status" "ItemStatus" NOT NULL DEFAULT 'QUEUED',
    "sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kds_ack_at" TIMESTAMP(3),
    "started_at" TIMESTAMP(3),
    "done_at" TIMESTAMP(3),
    "voided_at" TIMESTAMP(3),
    "voided_by" TEXT,
    "void_approved_by" TEXT,
    "void_reason" TEXT,
    "origin_item_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_item_modifiers" (
    "id" TEXT NOT NULL,
    "order_item_id" TEXT NOT NULL,
    "modifier_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" INTEGER NOT NULL,

    CONSTRAINT "order_item_modifiers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "shift_id" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "amount" INTEGER NOT NULL,
    "received_amount" INTEGER,
    "change_amount" INTEGER NOT NULL DEFAULT 0,
    "reference" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shift_handover_snapshots" (
    "id" TEXT NOT NULL,
    "shift_id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "order_code" TEXT NOT NULL,
    "table_id" TEXT NOT NULL,
    "table_name" TEXT NOT NULL,
    "total" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shift_handover_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_keys" (
    "id" TEXT NOT NULL,
    "key" UUID NOT NULL,
    "user_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "request_hash" TEXT NOT NULL,
    "response" JSONB,
    "http_status" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_code_reservations" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "order_id" TEXT,
    "business_date" DATE NOT NULL,
    "serial_no" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_code_reservations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "login_attempt_lockouts_username_key" ON "login_attempt_lockouts"("username");

-- CreateIndex
CREATE INDEX "login_attempt_lockouts_locked_until_idx" ON "login_attempt_lockouts"("locked_until");

-- CreateIndex
CREATE INDEX "areas_active_sort_order_id_idx" ON "areas"("active", "sort_order", "id");

-- CreateIndex
CREATE INDEX "tables_area_id_active_sort_order_id_idx" ON "tables"("area_id", "active", "sort_order", "id");

-- CreateIndex
CREATE INDEX "categories_status_sort_order_id_idx" ON "categories"("status", "sort_order", "id");

-- CreateIndex
CREATE UNIQUE INDEX "menu_items_code_key" ON "menu_items"("code");

-- CreateIndex
CREATE INDEX "menu_items_category_id_status_name_idx" ON "menu_items"("category_id", "status", "name");

-- CreateIndex
CREATE INDEX "size_options_menu_item_id_status_idx" ON "size_options"("menu_item_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "size_options_menu_item_id_id_key" ON "size_options"("menu_item_id", "id");

-- CreateIndex
CREATE INDEX "modifiers_status_name_idx" ON "modifiers"("status", "name");

-- CreateIndex
CREATE INDEX "shifts_opened_at_id_idx" ON "shifts"("opened_at", "id");

-- CreateIndex
CREATE INDEX "shifts_closed_at_id_idx" ON "shifts"("closed_at", "id");

-- CreateIndex
CREATE INDEX "shifts_opened_by_idx" ON "shifts"("opened_by");

-- CreateIndex
CREATE INDEX "shifts_closed_by_idx" ON "shifts"("closed_by");

-- CreateIndex
CREATE UNIQUE INDEX "orders_code_key" ON "orders"("code");

-- CreateIndex
CREATE INDEX "orders_status_submitted_at_id_idx" ON "orders"("status", "submitted_at", "id");

-- CreateIndex
CREATE INDEX "orders_paid_shift_id_paid_at_idx" ON "orders"("paid_shift_id", "paid_at");

-- CreateIndex
CREATE INDEX "orders_shift_id_idx" ON "orders"("shift_id");

-- CreateIndex
CREATE INDEX "orders_table_id_idx" ON "orders"("table_id");

-- CreateIndex
CREATE INDEX "orders_created_by_idx" ON "orders"("created_by");

-- CreateIndex
CREATE INDEX "orders_paid_by_idx" ON "orders"("paid_by");

-- CreateIndex
CREATE INDEX "orders_discount_approved_by_idx" ON "orders"("discount_approved_by");

-- CreateIndex
CREATE INDEX "orders_voided_by_idx" ON "orders"("voided_by");

-- CreateIndex
CREATE INDEX "orders_void_approved_by_idx" ON "orders"("void_approved_by");

-- CreateIndex
CREATE INDEX "orders_merged_into_order_id_idx" ON "orders"("merged_into_order_id");

-- CreateIndex
CREATE INDEX "order_items_order_id_batch_no_id_idx" ON "order_items"("order_id", "batch_no", "id");

-- CreateIndex
CREATE INDEX "order_items_menu_item_id_idx" ON "order_items"("menu_item_id");

-- CreateIndex
CREATE INDEX "order_items_size_option_id_idx" ON "order_items"("size_option_id");

-- CreateIndex
CREATE INDEX "order_items_voided_by_idx" ON "order_items"("voided_by");

-- CreateIndex
CREATE INDEX "order_items_void_approved_by_idx" ON "order_items"("void_approved_by");

-- CreateIndex
CREATE INDEX "order_items_origin_item_id_idx" ON "order_items"("origin_item_id");

-- CreateIndex
CREATE INDEX "order_item_modifiers_modifier_id_idx" ON "order_item_modifiers"("modifier_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_item_modifiers_order_item_id_modifier_id_key" ON "order_item_modifiers"("order_item_id", "modifier_id");

-- CreateIndex
CREATE INDEX "payments_shift_id_method_created_at_idx" ON "payments"("shift_id", "method", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "payments_order_id_method_key" ON "payments"("order_id", "method");

-- CreateIndex
CREATE INDEX "shift_handover_snapshots_order_id_idx" ON "shift_handover_snapshots"("order_id");

-- CreateIndex
CREATE INDEX "shift_handover_snapshots_table_id_idx" ON "shift_handover_snapshots"("table_id");

-- CreateIndex
CREATE UNIQUE INDEX "shift_handover_snapshots_shift_id_order_id_key" ON "shift_handover_snapshots"("shift_id", "order_id");

-- CreateIndex
CREATE UNIQUE INDEX "shift_handover_snapshots_shift_id_table_id_key" ON "shift_handover_snapshots"("shift_id", "table_id");

-- CreateIndex
CREATE INDEX "idempotency_keys_user_id_action_created_at_idx" ON "idempotency_keys"("user_id", "action", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_keys_key_key" ON "idempotency_keys"("key");

-- CreateIndex
CREATE UNIQUE INDEX "order_code_reservations_code_key" ON "order_code_reservations"("code");

-- CreateIndex
CREATE INDEX "order_code_reservations_user_id_created_at_idx" ON "order_code_reservations"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "order_code_reservations_order_id_idx" ON "order_code_reservations"("order_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_code_reservations_business_date_serial_no_key" ON "order_code_reservations"("business_date", "serial_no");

-- CreateIndex
CREATE INDEX "audit_logs_target_type_target_id_created_at_idx" ON "audit_logs"("target_type", "target_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_id_idx" ON "audit_logs"("created_at", "id");

-- AddForeignKey
ALTER TABLE "tables" ADD CONSTRAINT "tables_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "size_options" ADD CONSTRAINT "size_options_menu_item_id_fkey" FOREIGN KEY ("menu_item_id") REFERENCES "menu_items"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_opened_by_fkey" FOREIGN KEY ("opened_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_closed_by_fkey" FOREIGN KEY ("closed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "shifts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "tables"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_paid_by_fkey" FOREIGN KEY ("paid_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_paid_shift_id_fkey" FOREIGN KEY ("paid_shift_id") REFERENCES "shifts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_discount_approved_by_fkey" FOREIGN KEY ("discount_approved_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_voided_by_fkey" FOREIGN KEY ("voided_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_void_approved_by_fkey" FOREIGN KEY ("void_approved_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_merged_into_order_id_fkey" FOREIGN KEY ("merged_into_order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_menu_item_id_fkey" FOREIGN KEY ("menu_item_id") REFERENCES "menu_items"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_menu_item_id_size_option_id_fkey" FOREIGN KEY ("menu_item_id", "size_option_id") REFERENCES "size_options"("menu_item_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_voided_by_fkey" FOREIGN KEY ("voided_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_void_approved_by_fkey" FOREIGN KEY ("void_approved_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_origin_item_id_fkey" FOREIGN KEY ("origin_item_id") REFERENCES "order_items"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_item_modifiers" ADD CONSTRAINT "order_item_modifiers_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_item_modifiers" ADD CONSTRAINT "order_item_modifiers_modifier_id_fkey" FOREIGN KEY ("modifier_id") REFERENCES "modifiers"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "shifts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "shift_handover_snapshots" ADD CONSTRAINT "shift_handover_snapshots_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "shifts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "shift_handover_snapshots" ADD CONSTRAINT "shift_handover_snapshots_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "shift_handover_snapshots" ADD CONSTRAINT "shift_handover_snapshots_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "tables"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "idempotency_keys" ADD CONSTRAINT "idempotency_keys_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_code_reservations" ADD CONSTRAINT "order_code_reservations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_code_reservations" ADD CONSTRAINT "order_code_reservations_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Partial and expression indexes are maintained in SQL.
CREATE UNIQUE INDEX shifts_one_open ON shifts(status) WHERE status='OPEN';
CREATE INDEX shifts_pending ON shifts(closed_at) WHERE status='CLOSED' AND explanation IS NULL AND abs(variance)>10000;
CREATE UNIQUE INDEX occupied_table ON orders(table_id) WHERE status='SUBMITTED' AND payment_mode='PAY_LATER';
CREATE INDEX orders_paid ON orders(paid_at,id) WHERE status='PAID';
CREATE INDEX orders_void ON orders(voided_at,id) WHERE status='VOIDED';
CREATE INDEX queue_fifo ON order_items(sent_at,id) WHERE status IN ('QUEUED','IN_PROGRESS');
CREATE INDEX queue_void ON order_items(voided_at,id) WHERE status='VOIDED';
CREATE UNIQUE INDEX reservation_used ON order_code_reservations(order_id) WHERE order_id IS NOT NULL;
CREATE UNIQUE INDEX areas_name ON areas(lower(trim(name)));
CREATE UNIQUE INDEX tables_name ON tables(area_id,lower(trim(name)));
CREATE UNIQUE INDEX categories_name ON categories(lower(trim(name)));
CREATE UNIQUE INDEX size_options_name ON size_options(menu_item_id,lower(trim(name)));
CREATE UNIQUE INDEX modifiers_name ON modifiers(lower(trim(name)));
ALTER TABLE areas ADD CHECK (trim(name)<>'');
ALTER TABLE tables ADD CHECK (trim(name)<>'');
ALTER TABLE categories ADD CHECK (trim(name)<>'');
ALTER TABLE menu_items ADD CHECK (trim(name)<>'');
ALTER TABLE size_options ADD CHECK (trim(name)<>'');
ALTER TABLE modifiers ADD CHECK (trim(name)<>'');
ALTER TABLE order_items ADD CHECK (trim(name)<>'');
ALTER TABLE order_item_modifiers ADD CHECK (trim(name)<>'');
ALTER TABLE areas ADD CHECK (sort_order>=0);
ALTER TABLE tables ADD CHECK (sort_order>=0);
ALTER TABLE categories ADD CHECK (sort_order>=0);
ALTER TABLE menu_items ADD CHECK (base_price>=0 AND code=upper(trim(code)) AND code<>'');
ALTER TABLE size_options ADD CHECK (extra_price>=0);
ALTER TABLE modifiers ADD CHECK (price>=0);
ALTER TABLE order_item_modifiers ADD CHECK (price>=0);
ALTER TABLE shift_handover_snapshots ADD CHECK (total>=0);
ALTER TABLE users ADD CHECK (approval_pin_hash IS NULL OR role IN ('OWNER','MANAGER'));
ALTER TABLE login_attempt_lockouts ADD CHECK (failed_count BETWEEN 0 AND 5 AND (locked_until IS NOT NULL)=(failed_count=5));
ALTER TABLE pin_attempt_lockouts ADD CHECK (failed_count BETWEEN 0 AND 5 AND (locked_until IS NOT NULL)=(failed_count=5));
ALTER TABLE idempotency_keys ADD CHECK ((response IS NULL)=(http_status IS NULL) AND http_status BETWEEN 200 AND 299);
ALTER TABLE order_code_reservations ADD CHECK (serial_no BETWEEN 1 AND 9999 AND code =
    'ORD-' || to_char(business_date,'YYYYMMDD') || '-' || lpad(serial_no::text,4,'0'));
ALTER TABLE shifts ADD CHECK (opening_cash>=0 AND counted_cash>=0 AND expected_cash>=0),
  ADD CHECK ((status='OPEN' AND num_nonnulls(closed_at,closed_by,counted_cash,expected_cash,variance,explanation)=0)
    OR (status='CLOSED' AND num_nonnulls(closed_at,closed_by,counted_cash,expected_cash,variance)=5
      AND closed_at>=opened_at AND variance=counted_cash-expected_cash
      AND (explanation IS NULL OR (abs(variance)>10000 AND length(trim(explanation)) BETWEEN 3 AND 500))));
ALTER TABLE orders
  ADD CHECK (code ~ '^ORD-[0-9]{8}-[0-9]{4}$' AND version>=1),
  ADD CHECK ((service_type='DINE_IN' AND table_id IS NOT NULL AND table_name IS NOT NULL AND trim(table_name)<>'')
    OR (service_type='TAKEAWAY' AND payment_mode='PAY_FIRST' AND table_id IS NULL AND table_name IS NULL)),
  ADD CHECK (payment_mode='PAY_LATER' OR status='PAID'),
  ADD CHECK ((status='PAID' AND num_nonnulls(paid_at,paid_by,paid_shift_id,paid_by_name)=4 AND paid_at>=submitted_at)
    OR (status<>'PAID' AND num_nonnulls(paid_at,paid_by,paid_shift_id,paid_by_name)=0)),
  ADD CHECK ((status='MERGED')=(merged_into_order_id IS NOT NULL) AND merged_into_order_id IS DISTINCT FROM id),
  ADD CHECK (subtotal>=0 AND discount_amount BETWEEN 0 AND subtotal AND total=subtotal-discount_amount),
  ADD CHECK ((num_nonnulls(discount_type,discount_value,discount_reason,discount_approved_by)=0 AND discount_amount=0)
    OR (num_nonnulls(discount_type,discount_value,discount_reason,discount_approved_by)=4
      AND length(trim(discount_reason)) BETWEEN 3 AND 200 AND
      ((discount_type='AMOUNT' AND discount_value BETWEEN 1 AND subtotal AND discount_amount=discount_value)
      OR (discount_type='PERCENT' AND discount_value BETWEEN 1 AND 100 AND
        discount_amount=least(subtotal,((subtotal::bigint*discount_value+50000)/100000)*1000))))),
  ADD CHECK ((status='VOIDED' AND num_nonnulls(voided_at,voided_by,void_approved_by,void_reason)=4
    AND length(trim(void_reason)) BETWEEN 3 AND 200)
    OR (status<>'VOIDED' AND num_nonnulls(voided_at,voided_by,void_approved_by,void_reason)=0));
ALTER TABLE order_items
  ADD CHECK (quantity BETWEEN 1 AND 50 AND batch_no>=1 AND length(note)<=150),
  ADD CHECK (base_price>=0 AND extra_price>=0 AND unit_price=base_price::bigint+extra_price
    AND line_total>=unit_price::bigint*quantity),
  ADD CHECK ((size_option_id IS NULL AND size_name IS NULL AND extra_price=0)
    OR (size_option_id IS NOT NULL AND size_name IS NOT NULL)),
  ADD CHECK (started_at>=sent_at AND kds_ack_at>=sent_at AND (done_at IS NULL OR (started_at IS NOT NULL AND done_at>=started_at))),
  ADD CHECK (status='VOIDED' OR (status='QUEUED' AND started_at IS NULL)
    OR (status='IN_PROGRESS' AND started_at IS NOT NULL AND done_at IS NULL)
    OR (status='DONE' AND done_at IS NOT NULL)),
  ADD CHECK ((status='VOIDED' AND num_nonnulls(voided_at,voided_by,void_approved_by,void_reason)=4
    AND length(trim(void_reason)) BETWEEN 3 AND 200)
    OR (status<>'VOIDED' AND num_nonnulls(voided_at,voided_by,void_approved_by,void_reason)=0));
ALTER TABLE payments ADD CHECK (amount>0 AND change_amount>=0 AND
  ((method='CASH' AND received_amount IS NOT NULL AND received_amount>=amount AND change_amount=received_amount-amount)
    OR (method<>'CASH' AND received_amount IS NULL AND change_amount=0))
  AND (method<>'CARD' OR (reference IS NOT NULL AND trim(reference)<>'')));

-- INV-6. Keep the foundation audit guard unchanged.
CREATE FUNCTION protect_ledger() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME='orders' THEN
    IF OLD.status<>'PAID' THEN
      IF TG_OP='DELETE' THEN RETURN OLD; END IF;
      RETURN NEW;
    END IF;
  ELSIF TG_TABLE_NAME='shifts' THEN
    IF OLD.status<>'CLOSED' THEN
      IF TG_OP='DELETE' THEN RETURN OLD; END IF;
      RETURN NEW;
    END IF;
    IF TG_OP='UPDATE' AND OLD.explanation IS NULL AND NEW.explanation IS NOT NULL
       AND (to_jsonb(OLD)-'explanation')=(to_jsonb(NEW)-'explanation') THEN RETURN NEW; END IF;
  END IF;
  RAISE EXCEPTION 'INV-6: immutable ledger row in %', TG_TABLE_NAME;
END $$;
CREATE TRIGGER orders_guard BEFORE UPDATE OR DELETE ON orders FOR EACH ROW EXECUTE FUNCTION protect_ledger();
CREATE TRIGGER shifts_guard BEFORE UPDATE OR DELETE ON shifts FOR EACH ROW EXECUTE FUNCTION protect_ledger();
CREATE TRIGGER payments_guard BEFORE UPDATE OR DELETE ON payments FOR EACH ROW EXECUTE FUNCTION protect_ledger();
CREATE TRIGGER shift_handover_snapshots_guard BEFORE UPDATE OR DELETE ON shift_handover_snapshots FOR EACH ROW EXECUTE FUNCTION protect_ledger();

CREATE FUNCTION protect_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='UPDATE' THEN
    IF ROW(OLD.name,OLD.base_price,OLD.menu_item_id,OLD.size_option_id,OLD.size_name,OLD.extra_price,OLD.unit_price)
       IS DISTINCT FROM ROW(NEW.name,NEW.base_price,NEW.menu_item_id,NEW.size_option_id,NEW.size_name,NEW.extra_price,NEW.unit_price)
    THEN RAISE EXCEPTION 'INV-2: immutable price snapshot'; END IF;
    IF (to_jsonb(OLD)-ARRAY['status','started_at','done_at','kds_ack_at','updated_at']) =
       (to_jsonb(NEW)-ARRAY['status','started_at','done_at','kds_ack_at','updated_at'])
       AND NEW.status<>'VOIDED' THEN RETURN NEW; END IF;
  END IF;
  IF EXISTS (SELECT FROM orders WHERE id=OLD.order_id AND status='PAID' FOR SHARE)
    THEN RAISE EXCEPTION 'INV-6: paid item'; END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER item_guard BEFORE UPDATE OR DELETE ON order_items FOR EACH ROW EXECUTE FUNCTION protect_snapshot();
CREATE TRIGGER topping_guard BEFORE UPDATE OR DELETE ON order_item_modifiers FOR EACH ROW EXECUTE FUNCTION protect_ledger();

DO $$
DECLARE t text; r text;
BEGIN
  FOREACH t IN ARRAY ARRAY['users','sessions','pin_attempt_lockouts','audit_logs','login_attempt_lockouts',
    'areas','tables','categories','menu_items','size_options','modifiers','orders','order_items',
    'order_item_modifiers','shifts','shift_handover_snapshots','payments','order_code_reservations','idempotency_keys']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON TABLE %I FROM PUBLIC', t);
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
      EXECUTE format('REVOKE ALL ON TABLE %I FROM %I', t, r);
    END LOOP;
  END LOOP;
END $$;
COMMIT;

