ALTER TABLE "Collection" ADD COLUMN IF NOT EXISTS "isDefault" BOOLEAN NOT NULL DEFAULT false;

-- One default save collection per owner.
CREATE UNIQUE INDEX IF NOT EXISTS "Collection_owner_default_idx"
ON "Collection" ("ownerId") WHERE "isDefault" = true;
