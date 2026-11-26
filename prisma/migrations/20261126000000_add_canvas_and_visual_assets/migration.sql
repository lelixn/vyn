-- CreateTable
CREATE TABLE "CanvasBoard" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "doc" JSONB NOT NULL,
    "thumbnailUrl" TEXT,
    "visibility" "Visibility" NOT NULL DEFAULT 'PRIVATE',
    "shareToken" TEXT NOT NULL,
    "template" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CanvasBoard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VisualAsset" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "thumbnailUrl" TEXT NOT NULL,
    "previewUrl" TEXT NOT NULL,
    "fullUrl" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "creator" TEXT,
    "creatorUrl" TEXT,
    "license" TEXT,
    "licenseUrl" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "orientation" TEXT,
    "color" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "attribution" TEXT,
    "metadata" JSONB,
    "search_vector" tsvector,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VisualAsset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CanvasBoard_shareToken_key" ON "CanvasBoard"("shareToken");
CREATE INDEX "CanvasBoard_userId_updatedAt_idx" ON "CanvasBoard"("userId", "updatedAt");
CREATE INDEX "CanvasBoard_visibility_updatedAt_idx" ON "CanvasBoard"("visibility", "updatedAt");

CREATE UNIQUE INDEX "VisualAsset_source_externalId_key" ON "VisualAsset"("source", "externalId");
CREATE INDEX "VisualAsset_source_fetchedAt_idx" ON "VisualAsset"("source", "fetchedAt");
CREATE INDEX "VisualAsset_color_idx" ON "VisualAsset"("color");
CREATE INDEX "VisualAsset_orientation_idx" ON "VisualAsset"("orientation");
CREATE INDEX "VisualAsset_width_height_idx" ON "VisualAsset"("width", "height");
CREATE INDEX "VisualAsset_fetchedAt_idx" ON "VisualAsset"("fetchedAt");

-- Full-text search index. A trigger keeps the vector current because
-- array_to_string() is not IMMUTABLE and cannot live in a generated column.
CREATE OR REPLACE FUNCTION forma_sync_visual_asset_search() RETURNS TRIGGER AS $$
BEGIN
  NEW."search_vector" :=
    setweight(to_tsvector('english', coalesce(NEW."title", '')), 'A') ||
    setweight(to_tsvector('english', coalesce(NEW."description", '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(array_to_string(NEW."tags", ' '), '')), 'C');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "VisualAsset_search_vector_trigger"
BEFORE INSERT OR UPDATE OF "title", "description", "tags" ON "VisualAsset"
FOR EACH ROW EXECUTE FUNCTION forma_sync_visual_asset_search();

CREATE INDEX "VisualAsset_search_vector_idx" ON "VisualAsset" USING GIN ("search_vector");

-- AddForeignKey
ALTER TABLE "CanvasBoard" ADD CONSTRAINT "CanvasBoard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
