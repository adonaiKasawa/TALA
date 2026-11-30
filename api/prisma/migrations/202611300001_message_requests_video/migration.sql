-- Existing conversations remain accepted. New requests are explicit at creation.
ALTER TABLE "DirectThread" ADD COLUMN "status" VARCHAR(12) NOT NULL DEFAULT 'accepted';
ALTER TABLE "DirectThread" ADD COLUMN "requestFromId" TEXT;
ALTER TABLE "DirectThread" ADD CONSTRAINT "DirectThread_status_check"
  CHECK ("status" IN ('accepted', 'pending', 'declined'));
ALTER TABLE "DirectThread" ADD CONSTRAINT "DirectThread_request_participant_check"
  CHECK ("status" = 'accepted' OR ("requestFromId" IS NOT NULL AND "requestFromId" IN ("leftId", "rightId")));
-- Store the reference only; every response rechecks current video permissions.
ALTER TABLE "DirectMessage" ADD COLUMN "videoId" TEXT;
