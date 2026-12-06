-- AlterEnum
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'support';

-- AlterTable
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "transfersFrozen" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "transfersFrozenReason" TEXT,
ADD COLUMN IF NOT EXISTS "withdrawalsFrozen" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "withdrawalsFrozenReason" TEXT;
