ALTER TABLE "review_outcomes" ADD COLUMN "clientMutationId" UUID, ADD COLUMN "nextReviewAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "review_outcomes_itemId_clientMutationId_key" ON "review_outcomes"("itemId", "clientMutationId");
CREATE TABLE "vocabulary_import_intents" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "setId" UUID NOT NULL,
  "clientMutationId" UUID NOT NULL,
  "requestHash" TEXT NOT NULL,
  "cardIds" UUID[] NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "vocabulary_import_intents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "vocabulary_import_intents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "vocabulary_import_intents_setId_fkey" FOREIGN KEY ("setId") REFERENCES "vocabulary_sets"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "vocabulary_import_intents_userId_clientMutationId_key" ON "vocabulary_import_intents"("userId", "clientMutationId");
