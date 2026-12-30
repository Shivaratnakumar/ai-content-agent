/*
  Warnings:

  - A unique constraint covering the columns `[idempotencyKey]` on the table `GenerationRun` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "GenerationRun" ADD COLUMN     "idempotencyKey" TEXT,
ADD COLUMN     "jobId" TEXT,
ADD COLUMN     "scheduledDate" TEXT,
ADD COLUMN     "triggerType" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "GenerationRun_idempotencyKey_key" ON "GenerationRun"("idempotencyKey");
