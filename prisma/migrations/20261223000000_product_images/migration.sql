ALTER TABLE "menu_items" ADD COLUMN "image_key" TEXT
  CHECK ("image_key" ~ '^[0-9a-f]{32}[.]webp$');
CREATE UNIQUE INDEX "menu_items_image_key_key" ON "menu_items"("image_key");
