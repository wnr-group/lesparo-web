-- WhatsApp order updates. Adds a consent flag (false for every existing order) and a send log. No data is changed.
ALTER TABLE "retail_orders" ADD COLUMN "whatsapp_opt_in" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "whatsapp_logs" (
    "id" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'sending',
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "provider_id" TEXT,
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sent_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whatsapp_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "whatsapp_logs_idempotency_key_key" ON "whatsapp_logs"("idempotency_key");
CREATE INDEX "whatsapp_logs_status_updated_at_idx" ON "whatsapp_logs"("status", "updated_at");
CREATE INDEX "whatsapp_logs_order_id_idx" ON "whatsapp_logs"("order_id");

-- Same as the other server-only tables: only the server's own connection reads or writes it.
ALTER TABLE "whatsapp_logs" ENABLE ROW LEVEL SECURITY;
