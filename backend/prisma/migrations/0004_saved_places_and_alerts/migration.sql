CREATE TABLE "saved_places" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "icon" TEXT NOT NULL DEFAULT 'pin',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_places_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "saved_places_user_id_created_at_idx" ON "saved_places"("user_id", "created_at");

ALTER TABLE "saved_places"
ADD CONSTRAINT "saved_places_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "commute_alerts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "pickup_label" TEXT NOT NULL,
    "pickup_lat" DOUBLE PRECISION NOT NULL,
    "pickup_lng" DOUBLE PRECISION NOT NULL,
    "dest_label" TEXT NOT NULL,
    "dest_lat" DOUBLE PRECISION NOT NULL,
    "dest_lng" DOUBLE PRECISION NOT NULL,
    "pickup_radius_m" INTEGER NOT NULL DEFAULT 1500,
    "dest_radius_m" INTEGER NOT NULL DEFAULT 2000,
    "women_only" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_triggered_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "commute_alerts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "commute_alerts_user_id_created_at_idx" ON "commute_alerts"("user_id", "created_at");
CREATE INDEX "commute_alerts_is_active_idx" ON "commute_alerts"("is_active");
CREATE INDEX "commute_alerts_pickup_earth_idx" ON "commute_alerts" USING GIST (ll_to_earth("pickup_lat", "pickup_lng"));
CREATE INDEX "commute_alerts_dest_earth_idx" ON "commute_alerts" USING GIST (ll_to_earth("dest_lat", "dest_lng"));

ALTER TABLE "commute_alerts"
ADD CONSTRAINT "commute_alerts_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
