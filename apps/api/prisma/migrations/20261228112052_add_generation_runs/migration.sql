/*
  Warnings:

  - A unique constraint covering the columns `[generationRunId]` on the table `Post` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "GenerationStatus" AS ENUM ('RUNNING', 'COMPLETED', 'FAILED');

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "generationRunId" TEXT,
ADD COLUMN     "reviewPassed" BOOLEAN,
ADD COLUMN     "reviewResult" JSONB;

-- CreateTable
CREATE TABLE "GenerationRun" (
    "id" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "status" "GenerationStatus" NOT NULL DEFAULT 'RUNNING',
    "selectedAngle" TEXT,
    "researchSummary" TEXT,
    "researchSources" JSONB,
    "reviewResult" JSONB,
    "revisions" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "GenerationRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GenerationRun_topicId_startedAt_idx" ON "GenerationRun"("topicId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Post_generationRunId_key" ON "Post"("generationRunId");

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_generationRunId_fkey" FOREIGN KEY ("generationRunId") REFERENCES "GenerationRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GenerationRun" ADD CONSTRAINT "GenerationRun_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
