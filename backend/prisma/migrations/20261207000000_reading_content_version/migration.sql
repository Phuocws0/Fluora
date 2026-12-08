ALTER TABLE "reading_progress" ADD COLUMN "contentVersion" INTEGER;

UPDATE "reading_progress" AS progress
SET "contentVersion" = story."contentVersion"
FROM "stories" AS story
WHERE story.id = progress."storyId";
