-- Add shortId column as nullable first
ALTER TABLE "Post" ADD COLUMN "shortId" TEXT;

-- Populate existing rows with unique 8-char IDs using substring of md5
UPDATE "Post" SET "shortId" = LOWER(SUBSTRING(MD5(id || RANDOM()::TEXT) FOR 8)) WHERE "shortId" IS NULL;

-- Make it required and unique
ALTER TABLE "Post" ALTER COLUMN "shortId" SET NOT NULL;
CREATE UNIQUE INDEX "Post_shortId_key" ON "Post"("shortId");
