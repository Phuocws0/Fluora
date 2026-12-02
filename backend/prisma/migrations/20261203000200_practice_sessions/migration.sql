ALTER TABLE "stories" ADD COLUMN "assessment" JSONB, ADD COLUMN "contentVersion" INTEGER NOT NULL DEFAULT 1;

CREATE TABLE "writing_drafts" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "writing_drafts_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "writing_versions" (
  "id" UUID NOT NULL,
  "draftId" UUID NOT NULL,
  "version" INTEGER NOT NULL,
  "text" TEXT NOT NULL,
  "review" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "writing_versions_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "practice_sessions" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "toolId" TEXT NOT NULL,
  "contentVersion" INTEGER NOT NULL,
  "input" JSONB NOT NULL,
  "result" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "practice_sessions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "writing_drafts_userId_updatedAt_idx" ON "writing_drafts"("userId", "updatedAt");
CREATE UNIQUE INDEX "writing_versions_draftId_version_key" ON "writing_versions"("draftId", "version");
CREATE INDEX "practice_sessions_userId_createdAt_idx" ON "practice_sessions"("userId", "createdAt");
ALTER TABLE "writing_drafts" ADD CONSTRAINT "writing_drafts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "writing_versions" ADD CONSTRAINT "writing_versions_draftId_fkey" FOREIGN KEY ("draftId") REFERENCES "writing_drafts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
