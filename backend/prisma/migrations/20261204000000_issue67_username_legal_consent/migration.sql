-- Backfill stable unique handles for existing accounts before making username required.
ALTER TABLE "User" ADD COLUMN "username" TEXT;
UPDATE "User"
SET "username" = 'learner_' || left(
  regexp_replace(lower(coalesce(nullif("displayName", ''), split_part("email", '@', 1))), '[^a-z0-9_.-]+', '_', 'g'),
  9
) || '_' || replace("id"::text, '-', '');
ALTER TABLE "User" ALTER COLUMN "username" SET NOT NULL;
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

ALTER TABLE "User"
  ADD COLUMN "termsAcceptedVersion" TEXT,
  ADD COLUMN "termsAcceptedAt" TIMESTAMP(3),
  ADD COLUMN "privacyAcceptedVersion" TEXT,
  ADD COLUMN "privacyAcceptedAt" TIMESTAMP(3),
  ADD COLUMN "profileSetupCompleted" BOOLEAN NOT NULL DEFAULT true;
