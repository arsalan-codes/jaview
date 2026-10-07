-- CreateTable
CREATE TABLE "SavedBuilding" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "pinId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'building',
    "name" TEXT NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "height" DOUBLE PRECISION NOT NULL,
    "base" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "geometry" JSONB,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedBuilding_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SavedBuilding_userId_updatedAt_idx" ON "SavedBuilding"("userId", "updatedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "SavedBuilding_userId_pinId_key" ON "SavedBuilding"("userId", "pinId");

-- AddForeignKey
ALTER TABLE "SavedBuilding" ADD CONSTRAINT "SavedBuilding_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
