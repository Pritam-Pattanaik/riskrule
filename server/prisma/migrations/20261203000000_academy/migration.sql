-- AlterTable
ALTER TABLE "users" ADD COLUMN     "is_synthetic_email" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "must_change_password" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "trades" ADD COLUMN     "organization_id" UUID;

-- AlterTable
ALTER TABLE "screenshots" ADD COLUMN     "mime_type" TEXT,
ADD COLUMN     "r2_key" TEXT,
ADD COLUMN     "size_bytes" INTEGER;

-- CreateTable
CREATE TABLE "organizations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "org_code" TEXT NOT NULL,
    "owner_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'TRIAL',
    "plan_type" TEXT NOT NULL DEFAULT 'ORG_TRIAL',
    "seat_limit" INTEGER NOT NULL DEFAULT 5,
    "staff_limit" INTEGER NOT NULL DEFAULT 2,
    "storage_limit_bytes" BIGINT NOT NULL DEFAULT 1073741824,
    "storage_used_bytes" BIGINT NOT NULL DEFAULT 0,
    "ai_credits_limit" INTEGER NOT NULL DEFAULT 500,
    "ai_credits_used" INTEGER NOT NULL DEFAULT 0,
    "staff_hide_pnl" BOOLEAN NOT NULL DEFAULT true,
    "leaderboard_enabled" BOOLEAN NOT NULL DEFAULT false,
    "logo_r2_key" TEXT,
    "razorpay_customer_id" TEXT,
    "trial_ends_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_members" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'STUDENT',
    "org_login_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batches" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batch_teachers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "batch_id" UUID NOT NULL,
    "member_id" UUID NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batch_teachers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batch_students" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "batch_id" UUID NOT NULL,
    "member_id" UUID NOT NULL,
    "enrolled_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batch_students_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batch_rule_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "batch_id" UUID NOT NULL,
    "window_start" TEXT,
    "window_end" TEXT,
    "max_trades_per_day" INTEGER,
    "max_daily_loss" DECIMAL(65,30),
    "max_loss_per_trade" DECIMAL(65,30),
    "allowed_instruments" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "allowed_markets" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "custom_rules" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "floor_locked" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batch_rule_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mentor_reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "trade_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "grade" TEXT,
    "feedback" TEXT NOT NULL,
    "confirmed_mistakes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "attachment_r2_key" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mentor_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_assets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "batch_id" UUID,
    "uploaded_by_id" UUID NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "r2_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "org_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_subscriptions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "razorpay_subscription_id" TEXT NOT NULL,
    "razorpay_plan_id" TEXT NOT NULL,
    "plan_type" TEXT NOT NULL,
    "billing_cycle" TEXT NOT NULL,
    "seat_count" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'created',
    "current_period_start" TIMESTAMP(3),
    "current_period_end" TIMESTAMP(3),
    "cancelled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "org_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "paid_by_user_id" UUID NOT NULL,
    "razorpay_payment_id" TEXT,
    "razorpay_order_id" TEXT,
    "razorpay_signature" TEXT,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "plan_type" TEXT NOT NULL,
    "billing_cycle" TEXT NOT NULL,
    "seat_count" INTEGER NOT NULL,
    "payment_kind" TEXT NOT NULL DEFAULT 'PLAN',
    "status" TEXT NOT NULL DEFAULT 'created',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "org_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organizations_org_code_key" ON "organizations"("org_code");

-- CreateIndex
CREATE INDEX "organizations_owner_id_idx" ON "organizations"("owner_id");

-- CreateIndex
CREATE INDEX "organizations_status_idx" ON "organizations"("status");

-- CreateIndex
CREATE INDEX "organization_members_organization_id_role_status_idx" ON "organization_members"("organization_id", "role", "status");

-- CreateIndex
CREATE INDEX "organization_members_user_id_idx" ON "organization_members"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "organization_members_organization_id_org_login_id_key" ON "organization_members"("organization_id", "org_login_id");

-- CreateIndex
CREATE UNIQUE INDEX "organization_members_organization_id_user_id_key" ON "organization_members"("organization_id", "user_id");

-- CreateIndex
CREATE INDEX "batches_organization_id_is_active_idx" ON "batches"("organization_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "batches_organization_id_name_key" ON "batches"("organization_id", "name");

-- CreateIndex
CREATE INDEX "batch_teachers_member_id_idx" ON "batch_teachers"("member_id");

-- CreateIndex
CREATE UNIQUE INDEX "batch_teachers_batch_id_member_id_key" ON "batch_teachers"("batch_id", "member_id");

-- CreateIndex
CREATE INDEX "batch_students_member_id_idx" ON "batch_students"("member_id");

-- CreateIndex
CREATE UNIQUE INDEX "batch_students_batch_id_member_id_key" ON "batch_students"("batch_id", "member_id");

-- CreateIndex
CREATE UNIQUE INDEX "batch_rule_templates_batch_id_key" ON "batch_rule_templates"("batch_id");

-- CreateIndex
CREATE INDEX "mentor_reviews_organization_id_student_id_idx" ON "mentor_reviews"("organization_id", "student_id");

-- CreateIndex
CREATE INDEX "mentor_reviews_trade_id_idx" ON "mentor_reviews"("trade_id");

-- CreateIndex
CREATE UNIQUE INDEX "org_assets_r2_key_key" ON "org_assets"("r2_key");

-- CreateIndex
CREATE INDEX "org_assets_organization_id_category_status_idx" ON "org_assets"("organization_id", "category", "status");

-- CreateIndex
CREATE INDEX "org_assets_batch_id_idx" ON "org_assets"("batch_id");

-- CreateIndex
CREATE UNIQUE INDEX "org_subscriptions_razorpay_subscription_id_key" ON "org_subscriptions"("razorpay_subscription_id");

-- CreateIndex
CREATE INDEX "org_subscriptions_organization_id_idx" ON "org_subscriptions"("organization_id");

-- CreateIndex
CREATE INDEX "org_subscriptions_status_idx" ON "org_subscriptions"("status");

-- CreateIndex
CREATE UNIQUE INDEX "org_payments_razorpay_payment_id_key" ON "org_payments"("razorpay_payment_id");

-- CreateIndex
CREATE INDEX "org_payments_organization_id_idx" ON "org_payments"("organization_id");

-- CreateIndex
CREATE INDEX "trades_organization_id_date_idx" ON "trades"("organization_id", "date");

-- CreateIndex
CREATE INDEX "trades_organization_id_user_id_date_idx" ON "trades"("organization_id", "user_id", "date");

-- AddForeignKey
ALTER TABLE "trades" ADD CONSTRAINT "trades_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_teachers" ADD CONSTRAINT "batch_teachers_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_teachers" ADD CONSTRAINT "batch_teachers_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "organization_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_students" ADD CONSTRAINT "batch_students_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_students" ADD CONSTRAINT "batch_students_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "organization_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_rule_templates" ADD CONSTRAINT "batch_rule_templates_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_reviews" ADD CONSTRAINT "mentor_reviews_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_reviews" ADD CONSTRAINT "mentor_reviews_trade_id_fkey" FOREIGN KEY ("trade_id") REFERENCES "trades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_reviews" ADD CONSTRAINT "mentor_reviews_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_reviews" ADD CONSTRAINT "mentor_reviews_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_assets" ADD CONSTRAINT "org_assets_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_assets" ADD CONSTRAINT "org_assets_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_assets" ADD CONSTRAINT "org_assets_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_subscriptions" ADD CONSTRAINT "org_subscriptions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_payments" ADD CONSTRAINT "org_payments_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
