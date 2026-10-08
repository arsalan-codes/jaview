-- CreateTable
CREATE TABLE "ModelAsset" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "mimeType" TEXT NOT NULL,
    "checksum" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'uploading',
    "error" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "boundingBox" JSONB,
    "triangleCount" INTEGER,
    "textureCount" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModelAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModelPlacement" (
    "id" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "anchorType" TEXT NOT NULL DEFAULT 'bbox-center',
    "anchorPoint" JSONB NOT NULL,
    "unitCorrection" TEXT NOT NULL DEFAULT 'meter',
    "scale" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "headingDegrees" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "frontAxis" TEXT NOT NULL DEFAULT 'auto',
    "elevationOffset" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "eastOffset" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "northOffset" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "transformVersion" INTEGER NOT NULL DEFAULT 1,
    "version" INTEGER NOT NULL DEFAULT 1,
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModelPlacement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ModelAsset_ownerId_createdAt_idx" ON "ModelAsset"("ownerId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "ModelPlacement_assetId_idx" ON "ModelPlacement"("assetId");

-- CreateIndex
CREATE UNIQUE INDEX "ModelAsset_key_key" ON "ModelAsset"("key");

-- CreateIndex
CREATE UNIQUE INDEX "ModelPlacement_propertyId_key" ON "ModelPlacement"("propertyId");

-- AddForeignKey
ALTER TABLE "ModelAsset" ADD CONSTRAINT "ModelAsset_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModelPlacement" ADD CONSTRAINT "ModelPlacement_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModelPlacement" ADD CONSTRAINT "ModelPlacement_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "ModelAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "Property" ADD COLUMN     "modelAssetId" TEXT,
ADD COLUMN     "locationConfirmed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "placementConfirmed" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "Property_modelAssetId_key" ON "Property"("modelAssetId");

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_modelAssetId_fkey" FOREIGN KEY ("modelAssetId") REFERENCES "ModelAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
