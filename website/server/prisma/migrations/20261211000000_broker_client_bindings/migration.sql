-- CreateTable
CREATE TABLE "broker_client_bindings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "broker" TEXT NOT NULL,
    "normalized_client_id" TEXT NOT NULL,
    "user_id" UUID,
    "owner_email_hash" TEXT NOT NULL,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "broker_client_bindings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "broker_client_bindings_broker_normalized_client_id_key" ON "broker_client_bindings"("broker", "normalized_client_id");

-- CreateIndex
CREATE UNIQUE INDEX "broker_client_bindings_user_id_broker_key" ON "broker_client_bindings"("user_id", "broker");

-- CreateIndex
CREATE INDEX "broker_client_bindings_owner_email_hash_broker_idx" ON "broker_client_bindings"("owner_email_hash", "broker");

-- AddForeignKey
ALTER TABLE "broker_client_bindings" ADD CONSTRAINT "broker_client_bindings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill existing real Client-ID broker connections cleanly (prioritizing most recently synced connection)
INSERT INTO "broker_client_bindings" (
    "broker",
    "normalized_client_id",
    "user_id",
    "owner_email_hash",
    "is_verified"
)
SELECT DISTINCT ON (LOWER(BTRIM(bc."broker")), UPPER(REGEXP_REPLACE(BTRIM(bc."client_id"), '\s+', '', 'g')))
    LOWER(BTRIM(bc."broker")) AS "broker",
    UPPER(REGEXP_REPLACE(BTRIM(bc."client_id"), '\s+', '', 'g')) AS "normalized_client_id",
    bc."user_id",
    encode(sha256(convert_to(LOWER(BTRIM(u."email")), 'UTF8')), 'hex') AS "owner_email_hash",
    (bc."last_synced_at" IS NOT NULL OR LOWER(BTRIM(bc."broker")) = 'angelone') AS "is_verified"
FROM "broker_connections" bc
JOIN "users" u ON u."id" = bc."user_id"
WHERE LOWER(BTRIM(bc."broker")) IN ('dhan', 'angelone', 'zerodha', 'groww', '5paisa')
  AND NULLIF(REGEXP_REPLACE(BTRIM(COALESCE(bc."client_id", '')), '\s+', '', 'g'), '') IS NOT NULL
ORDER BY
    LOWER(BTRIM(bc."broker")),
    UPPER(REGEXP_REPLACE(BTRIM(bc."client_id"), '\s+', '', 'g')),
    bc."last_synced_at" DESC NULLS LAST,
    bc."created_at" DESC NULLS LAST
ON CONFLICT DO NOTHING;

