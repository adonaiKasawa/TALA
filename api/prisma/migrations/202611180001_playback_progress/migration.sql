CREATE TABLE "PlaybackProgress" (
  "profileId" TEXT NOT NULL,
  "videoId" TEXT NOT NULL,
  "positionMs" INTEGER NOT NULL DEFAULT 0,
  "completed" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PlaybackProgress_pkey" PRIMARY KEY ("profileId", "videoId"),
  CONSTRAINT "PlaybackProgress_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "PlaybackProgress_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "Video"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "PlaybackProgress_updatedAt_idx" ON "PlaybackProgress"("updatedAt");
