-- AlterTable
ALTER TABLE "group_plan_tasks" ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "whiteboard_notes" ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "reward_redemptions" ADD COLUMN     "clientMutationId" UUID;

-- CreateTable
CREATE TABLE "league_states" (
    "userId" UUID NOT NULL,
    "tierKey" TEXT NOT NULL,

    CONSTRAINT "league_states_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "league_cohorts" (
    "id" UUID NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "tierKey" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "settledAt" TIMESTAMP(3),

    CONSTRAINT "league_cohorts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "league_memberships" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "cohortId" UUID NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "rank" INTEGER,
    "weeklyXp" INTEGER,
    "promotedTo" TEXT,
    "settledAt" TIMESTAMP(3),

    CONSTRAINT "league_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotional_campaigns" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dispatchedAt" TIMESTAMP(3),

    CONSTRAINT "promotional_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "weekly_summary_deliveries" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "attemptedAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "errorCode" TEXT,

    CONSTRAINT "weekly_summary_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "league_cohorts_settledAt_periodStart_idx" ON "league_cohorts"("settledAt", "periodStart");

-- CreateIndex
CREATE UNIQUE INDEX "league_cohorts_periodStart_tierKey_sequence_key" ON "league_cohorts"("periodStart", "tierKey", "sequence");

-- CreateIndex
CREATE INDEX "league_memberships_cohortId_idx" ON "league_memberships"("cohortId");

-- CreateIndex
CREATE UNIQUE INDEX "league_memberships_userId_periodStart_key" ON "league_memberships"("userId", "periodStart");

-- CreateIndex
CREATE UNIQUE INDEX "promotional_campaigns_slug_key" ON "promotional_campaigns"("slug");

-- CreateIndex
CREATE INDEX "weekly_summary_deliveries_status_attemptedAt_idx" ON "weekly_summary_deliveries"("status", "attemptedAt");

-- CreateIndex
CREATE UNIQUE INDEX "weekly_summary_deliveries_userId_periodStart_key" ON "weekly_summary_deliveries"("userId", "periodStart");

-- CreateIndex
CREATE UNIQUE INDEX "reward_redemptions_userId_clientMutationId_key" ON "reward_redemptions"("userId", "clientMutationId");

-- AddForeignKey
ALTER TABLE "league_states" ADD CONSTRAINT "league_states_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "league_memberships" ADD CONSTRAINT "league_memberships_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "league_memberships" ADD CONSTRAINT "league_memberships_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "league_cohorts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_summary_deliveries" ADD CONSTRAINT "weekly_summary_deliveries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Preserve existing learners' current tier on adoption. No XP or wallet rows are rewritten.
INSERT INTO "league_states" ("userId", "tierKey")
SELECT u.id, CASE WHEN COALESCE(SUM(c."xpEarned"),0)>=52 THEN 'forest'
 WHEN COALESCE(SUM(c."xpEarned"),0)>=45 THEN 'grove'
 WHEN COALESCE(SUM(c."xpEarned"),0)>=30 THEN 'bloom'
 WHEN COALESCE(SUM(c."xpEarned"),0)>=15 THEN 'sprout' ELSE 'seedling' END
FROM "User" u LEFT JOIN lesson_completions c ON c."userId"=u.id GROUP BY u.id;
ALTER TABLE "group_plan_tasks" ADD CONSTRAINT "task_version_order_check" CHECK (version>=1 AND "order">=0);
ALTER TABLE "whiteboard_notes" ADD CONSTRAINT "note_version_position_check" CHECK (version>=1 AND x BETWEEN 0 AND 4000 AND y BETWEEN 0 AND 4000);
ALTER TABLE "league_cohorts" ADD CONSTRAINT "cohort_sequence_check" CHECK (sequence>=1);
