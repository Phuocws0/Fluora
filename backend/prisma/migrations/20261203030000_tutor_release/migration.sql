ALTER TABLE "tutor_conversations" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "tutor_messages" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "tutor_messages" ADD COLUMN "provenance" JSONB;
ALTER TABLE "tutor_notes" ADD COLUMN "sourceMessageVersion" INTEGER;
CREATE TABLE "tutor_send_intents" (
  "id" UUID NOT NULL,
  "conversationId" UUID NOT NULL,
  "clientMutationId" UUID NOT NULL,
  "requestHash" TEXT NOT NULL,
  "messageId" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "tutor_send_intents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "tutor_send_intents_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "tutor_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "tutor_send_intents_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "tutor_messages"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "tutor_send_intents_messageId_key" ON "tutor_send_intents"("messageId");
CREATE UNIQUE INDEX "tutor_send_intents_conversationId_clientMutationId_key" ON "tutor_send_intents"("conversationId", "clientMutationId");
