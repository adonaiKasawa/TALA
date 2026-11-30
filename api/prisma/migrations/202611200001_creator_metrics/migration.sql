CREATE TABLE "CreatorVideoDay" (
  "creatorId" TEXT NOT NULL,
  "videoId" TEXT NOT NULL,
  "day" DATE NOT NULL,
  "views" INTEGER NOT NULL DEFAULT 0,
  "watchedMs" BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT "CreatorVideoDay_pkey" PRIMARY KEY ("videoId", "day"),
  CONSTRAINT "CreatorVideoDay_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "CreatorVideoDay_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "Video"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "CreatorVideoDay_creatorId_day_idx" ON "CreatorVideoDay"("creatorId", "day");
CREATE TABLE "CreatorAcquisition" (
  "id" TEXT NOT NULL,
  "creatorId" TEXT NOT NULL,
  "followerId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CreatorAcquisition_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CreatorAcquisition_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "CreatorAcquisition_followerId_fkey" FOREIGN KEY ("followerId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "CreatorAcquisition_creatorId_createdAt_followerId_idx" ON "CreatorAcquisition"("creatorId", "createdAt", "followerId");
CREATE TABLE "CreatorAnalyticsState" (
  "id" TEXT NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CreatorAnalyticsState_pkey" PRIMARY KEY ("id")
);
INSERT INTO "CreatorAnalyticsState" ("id") VALUES ('default');
