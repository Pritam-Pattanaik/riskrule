ALTER TABLE "org_payments"
  ADD COLUMN "quoted_subscription_id" UUID,
  ADD COLUMN "quoted_period_end" TIMESTAMP(3),
  ADD COLUMN "review_reason" TEXT;
