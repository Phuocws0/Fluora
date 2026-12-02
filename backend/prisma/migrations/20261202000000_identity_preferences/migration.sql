-- AlterTable
ALTER TABLE "user_settings" ADD COLUMN     "notifyFriendActivity" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "notifyPromotionalNews" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "notifyWeeklySummaryEmail" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "useChatsForPersonalization" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "includePersonalDetails" BOOLEAN NOT NULL DEFAULT false;
