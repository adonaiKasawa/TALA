CREATE TABLE "Story" (
  "id" TEXT PRIMARY KEY,
  "profileId" TEXT NOT NULL REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "caption" VARCHAR(220) NOT NULL DEFAULT '',
  "mime" VARCHAR(16) NOT NULL CHECK ("mime" IN ('image/jpeg', 'video/mp4')),
  "size" INTEGER NOT NULL CHECK ("size" BETWEEN 1 AND 6291456),
  "media" BYTEA NOT NULL CHECK (octet_length("media") = "size"),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "Story_profileId_expiresAt_idx" ON "Story" ("profileId", "expiresAt");
CREATE INDEX "Story_expiresAt_idx" ON "Story" ("expiresAt");

CREATE TABLE "StoryHighlight" (
  "id" TEXT PRIMARY KEY,
  "profileId" TEXT NOT NULL REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "title" VARCHAR(40) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "StoryHighlight_profileId_createdAt_idx" ON "StoryHighlight" ("profileId", "createdAt");

CREATE TABLE "StoryHighlightItem" (
  "highlightId" TEXT NOT NULL REFERENCES "StoryHighlight"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "storyId" TEXT NOT NULL REFERENCES "Story"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "position" INTEGER NOT NULL CHECK ("position" BETWEEN 0 AND 19),
  PRIMARY KEY ("highlightId", "storyId")
);
CREATE UNIQUE INDEX "StoryHighlightItem_highlightId_position_key" ON "StoryHighlightItem" ("highlightId", "position");
CREATE INDEX "StoryHighlightItem_storyId_idx" ON "StoryHighlightItem" ("storyId");
