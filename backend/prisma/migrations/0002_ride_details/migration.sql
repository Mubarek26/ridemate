-- Add booked vehicle coordination fields on trips and payment method tag on trip_members
ALTER TABLE "trips"
  ADD COLUMN "ride_app" TEXT,
  ADD COLUMN "car_model" TEXT,
  ADD COLUMN "car_color" TEXT,
  ADD COLUMN "plate_number" TEXT;

ALTER TABLE "trip_members"
  ADD COLUMN "payment_method" TEXT;
