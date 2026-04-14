/*
  Warnings:

  - The `status` column on the `applications` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `status` column on the `jobs` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `filteredBy` column on the `match_analyses` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Changed the type of `channel` on the `applications` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `type` on the `artifacts` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('PENDING', 'REJECTED', 'MATCHED', 'APPLIED', 'INTERVIEW', 'OFFER', 'REJECTED_POST_APPLY');

-- CreateEnum
CREATE TYPE "ApplicationChannel" AS ENUM ('WEBSITE', 'EMAIL', 'LINKEDIN', 'OTHER');

-- CreateEnum
CREATE TYPE "ArtifactType" AS ENUM ('COVER_LETTER', 'COLD_EMAIL', 'LINKEDIN_MESSAGE', 'CUSTOM');

-- CreateEnum
CREATE TYPE "FilterReason" AS ENUM ('KEYWORD', 'AI', 'MANUAL');

-- AlterTable
ALTER TABLE "applications" 
ALTER COLUMN "status" DROP DEFAULT,
ALTER COLUMN "channel" TYPE "ApplicationChannel" USING ("channel"::"text"::"ApplicationChannel"),
ALTER COLUMN "status" TYPE "JobStatus" USING ("status"::"text"::"JobStatus"),
ALTER COLUMN "status" SET DEFAULT 'APPLIED';

-- AlterTable
ALTER TABLE "artifacts" 
ALTER COLUMN "type" TYPE "ArtifactType" USING ("type"::"text"::"ArtifactType");

-- AlterTable
ALTER TABLE "jobs" 
ALTER COLUMN "status" DROP DEFAULT,
ALTER COLUMN "status" TYPE "JobStatus" USING ("status"::"text"::"JobStatus"),
ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE "match_analyses" 
ALTER COLUMN "filteredBy" TYPE "FilterReason" USING ("filteredBy"::"text"::"FilterReason");

-- CreateIndex
CREATE INDEX "artifacts_jobId_type_idx" ON "artifacts"("jobId", "type");

-- CreateIndex
CREATE INDEX "jobs_userId_status_idx" ON "jobs"("userId", "status");
