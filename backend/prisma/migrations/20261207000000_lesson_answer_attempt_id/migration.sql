ALTER TABLE "user_answers"
ADD COLUMN "clientMutationId" UUID,
ADD COLUMN "responseSnapshot" JSONB;

CREATE UNIQUE INDEX "user_answers_userId_clientMutationId_key"
ON "user_answers"("userId", "clientMutationId");
