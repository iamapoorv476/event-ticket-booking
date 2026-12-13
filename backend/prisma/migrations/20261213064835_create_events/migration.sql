-- CreateTable
CREATE TABLE "events" (
    "id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "venue" VARCHAR(200) NOT NULL,
    "category" VARCHAR(100) NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ticket_price_paise" INTEGER NOT NULL,
    "seats_available" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "events_code_key" ON "events"("code");

-- CreateIndex
CREATE INDEX "events_starts_at_idx" ON "events"("starts_at");


ALTER TABLE "events"
  ADD CONSTRAINT "events_ticket_price_paise_non_negative" CHECK ("ticket_price_paise" >= 0);

ALTER TABLE "events"
  ADD CONSTRAINT "events_seats_available_non_negative" CHECK ("seats_available" >= 0);
