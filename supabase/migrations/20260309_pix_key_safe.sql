-- Migration: Add pix_key and pix_qrcode_url columns to pharmacies table (safe/idempotent)
-- Uses IF NOT EXISTS to avoid errors on databases that already have these columns

ALTER TABLE pharmacies ADD COLUMN IF NOT EXISTS pix_key VARCHAR(255);
ALTER TABLE pharmacies ADD COLUMN IF NOT EXISTS pix_qrcode_url TEXT;
