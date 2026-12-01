-- CreateTable
CREATE TABLE "BillingOperation" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "kind" VARCHAR(20) NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'created',
    "ownerKey" VARCHAR(64) NOT NULL,
    "beneficiaryKey" VARCHAR(64),
    "ownerProfileId" TEXT,
    "beneficiaryProfileId" TEXT,
    "videoId" TEXT,
    "destinationId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "requestHash" VARCHAR(64) NOT NULL,
    "activeKey" TEXT,
    "policyVersion" TEXT NOT NULL DEFAULT 'tala-usd-v1',
    "amountMinor" BIGINT NOT NULL,
    "netMinor" BIGINT NOT NULL,
    "commissionMinor" BIGINT NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'USD',
    "phoneCipher" TEXT,
    "maskedPhone" TEXT NOT NULL,
    "remoteId" TEXT,
    "candidateId" TEXT,
    "customerAmountMinor" BIGINT,
    "attemptedAt" TIMESTAMP(3),
    "settledAt" TIMESTAMP(3),
    "availableAt" TIMESTAMP(3),
    "executeAfter" TIMESTAMP(3),
    "approvedBy" TEXT,
    "approverProfileId" TEXT,
    "approvedUntil" TIMESTAMP(3),
    "contextHash" VARCHAR(64),
    "nextCheckAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issue" VARCHAR(60),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BillingOperation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingDestination" (
    "id" TEXT NOT NULL,
    "ownerKey" VARCHAR(64) NOT NULL,
    "phoneCipher" TEXT NOT NULL,
    "maskedPhone" TEXT NOT NULL,
    "state" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "reviewedBy" TEXT,
    "evidenceRef" VARCHAR(200),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BillingDestination_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingVideoOffer" (
    "videoId" TEXT NOT NULL,
    "creatorKey" VARCHAR(64) NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'USD',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "exclusive" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BillingVideoOffer_pkey" PRIMARY KEY ("videoId")
);

-- CreateTable
CREATE TABLE "BillingGrant" (
    "id" TEXT NOT NULL,
    "operationId" TEXT NOT NULL,
    "ownerKey" VARCHAR(64) NOT NULL,
    "kind" VARCHAR(20) NOT NULL,
    "videoId" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "BillingGrant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingJournal" (
    "id" TEXT NOT NULL,
    "externalKey" TEXT NOT NULL,
    "operationId" TEXT NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'USD',
    "sealed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingJournal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingEntry" (
    "id" TEXT NOT NULL,
    "journalId" TEXT NOT NULL,
    "account" VARCHAR(100) NOT NULL,
    "amountMinor" BIGINT NOT NULL,

    CONSTRAINT "BillingEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingCase" (
    "id" TEXT NOT NULL,
    "operationId" TEXT NOT NULL,
    "openedBy" VARCHAR(64) NOT NULL,
    "reason" VARCHAR(2000) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'open',
    "resolution" VARCHAR(2000),
    "reviewedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingAudit" (
    "id" TEXT NOT NULL,
    "actorKey" VARCHAR(64) NOT NULL,
    "action" VARCHAR(80) NOT NULL,
    "target" VARCHAR(100) NOT NULL,
    "detail" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BillingOperation_reference_key" ON "BillingOperation"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "BillingOperation_activeKey_key" ON "BillingOperation"("activeKey");

-- CreateIndex
CREATE UNIQUE INDEX "BillingOperation_remoteId_key" ON "BillingOperation"("remoteId");

-- CreateIndex
CREATE INDEX "BillingOperation_status_nextCheckAt_idx" ON "BillingOperation"("status", "nextCheckAt");

-- CreateIndex
CREATE INDEX "BillingOperation_ownerKey_createdAt_id_idx" ON "BillingOperation"("ownerKey", "createdAt", "id");

-- CreateIndex
CREATE INDEX "BillingOperation_beneficiaryKey_status_availableAt_idx" ON "BillingOperation"("beneficiaryKey", "status", "availableAt");

-- CreateIndex
CREATE UNIQUE INDEX "BillingOperation_ownerKey_idempotencyKey_key" ON "BillingOperation"("ownerKey", "idempotencyKey");

-- CreateIndex
CREATE INDEX "BillingDestination_ownerKey_state_idx" ON "BillingDestination"("ownerKey", "state");

-- CreateIndex
CREATE UNIQUE INDEX "BillingGrant_operationId_key" ON "BillingGrant"("operationId");

-- CreateIndex
CREATE INDEX "BillingGrant_ownerKey_kind_videoId_revokedAt_idx" ON "BillingGrant"("ownerKey", "kind", "videoId", "revokedAt");

-- CreateIndex
CREATE UNIQUE INDEX "BillingJournal_externalKey_key" ON "BillingJournal"("externalKey");

-- CreateIndex
CREATE INDEX "BillingEntry_account_journalId_idx" ON "BillingEntry"("account", "journalId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingCase_operationId_key" ON "BillingCase"("operationId");

-- CreateIndex
CREATE INDEX "BillingAudit_target_createdAt_idx" ON "BillingAudit"("target", "createdAt");

-- AddForeignKey
ALTER TABLE "BillingGrant" ADD CONSTRAINT "BillingGrant_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "BillingOperation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillingJournal" ADD CONSTRAINT "BillingJournal_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "BillingOperation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillingEntry" ADD CONSTRAINT "BillingEntry_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "BillingJournal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillingCase" ADD CONSTRAINT "BillingCase_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "BillingOperation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Monetary invariants also apply to writes outside the application.
ALTER TABLE "BillingOperation" ADD CONSTRAINT billing_money CHECK (
 "currency" = 'USD' AND "amountMinor" > 0 AND "netMinor" >= 0 AND "commissionMinor" >= 0
 AND "netMinor" + "commissionMinor" = "amountMinor"
 AND "kind" IN ('tip','video','subscription','withdrawal')
 AND "status" IN ('created','requested','dispatching','pending','unknown','review','paid','failed','cancelled','refund_pending','refunded')
 AND ("kind" <> 'withdrawal' OR "amountMinor" >= 20000));
ALTER TABLE "BillingVideoOffer" ADD CONSTRAINT billing_offer_money CHECK ("currency" = 'USD' AND "amountMinor" > 0);
ALTER TABLE "BillingJournal" ADD CONSTRAINT billing_journal_currency CHECK ("currency" = 'USD');
CREATE FUNCTION billing_journal_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Immutable financial journal'; END IF;
 IF OLD."sealed" OR NOT NEW."sealed" OR (to_jsonb(NEW) - 'sealed') <> (to_jsonb(OLD) - 'sealed') THEN
  RAISE EXCEPTION 'Immutable financial journal';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER billing_journal_immutable BEFORE UPDATE OR DELETE ON "BillingJournal" FOR EACH ROW EXECUTE FUNCTION billing_journal_guard();
CREATE FUNCTION billing_entry_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE closed boolean;
BEGIN
 IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'Immutable financial entry'; END IF;
 SELECT "sealed" INTO closed FROM "BillingJournal" WHERE id = NEW."journalId" FOR UPDATE;
 IF closed IS DISTINCT FROM false THEN RAISE EXCEPTION 'Journal closed'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER billing_entry_immutable BEFORE INSERT OR UPDATE OR DELETE ON "BillingEntry" FOR EACH ROW EXECUTE FUNCTION billing_entry_guard();
CREATE FUNCTION billing_journal_balanced() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE closed boolean; total numeric; count_entries bigint;
BEGIN
 SELECT "sealed" INTO closed FROM "BillingJournal" WHERE id = NEW.id;
 SELECT COALESCE(SUM("amountMinor"),0), COUNT(*) INTO total,count_entries FROM "BillingEntry" WHERE "journalId" = NEW.id;
 IF closed IS DISTINCT FROM true OR total <> 0 OR count_entries < 2 THEN RAISE EXCEPTION 'Unbalanced or unsealed journal'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER billing_balance AFTER INSERT OR UPDATE ON "BillingJournal" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION billing_journal_balanced();
CREATE FUNCTION billing_audit_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Immutable financial audit'; END $$;
CREATE TRIGGER billing_audit_immutable BEFORE UPDATE OR DELETE ON "BillingAudit" FOR EACH ROW EXECUTE FUNCTION billing_audit_guard();
ALTER TABLE "BillingOperation" ADD COLUMN "lastHintAt" TIMESTAMP(3);
CREATE FUNCTION billing_operation_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (NEW.id,NEW.reference,NEW.kind,NEW."ownerKey",NEW."beneficiaryKey",NEW."videoId",NEW."destinationId",NEW."idempotencyKey",NEW."requestHash",NEW."policyVersion",NEW."amountMinor",NEW."netMinor",NEW."commissionMinor",NEW.currency,NEW."contextHash",NEW."createdAt") IS DISTINCT FROM
    (OLD.id,OLD.reference,OLD.kind,OLD."ownerKey",OLD."beneficiaryKey",OLD."videoId",OLD."destinationId",OLD."idempotencyKey",OLD."requestHash",OLD."policyVersion",OLD."amountMinor",OLD."netMinor",OLD."commissionMinor",OLD.currency,OLD."contextHash",OLD."createdAt") THEN RAISE EXCEPTION 'Immutable financial snapshot'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER billing_snapshot_immutable BEFORE UPDATE ON "BillingOperation" FOR EACH ROW EXECUTE FUNCTION billing_operation_snapshot();
CREATE TRIGGER billing_operation_no_delete BEFORE DELETE ON "BillingOperation" FOR EACH ROW EXECUTE FUNCTION billing_audit_guard();
