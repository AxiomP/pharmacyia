-- Customer Health Profiles for CRM
-- Stores health conditions detected from WhatsApp conversations or manual input

CREATE TABLE IF NOT EXISTS customer_health_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  condition_type TEXT NOT NULL,
  condition_details JSONB DEFAULT '{}',
  detected_from TEXT NOT NULL DEFAULT 'manual',
  source_conversation_id UUID REFERENCES conversations(id),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(pharmacy_id, customer_id, condition_type)
);

ALTER TABLE customer_health_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pharmacy_health_profiles_select" ON customer_health_profiles
  FOR SELECT USING (
    pharmacy_id IN (SELECT pharmacy_id FROM users WHERE id = auth.uid())
  );

CREATE POLICY "pharmacy_health_profiles_insert" ON customer_health_profiles
  FOR INSERT WITH CHECK (
    pharmacy_id IN (SELECT pharmacy_id FROM users WHERE id = auth.uid())
  );

CREATE POLICY "pharmacy_health_profiles_update" ON customer_health_profiles
  FOR UPDATE USING (
    pharmacy_id IN (SELECT pharmacy_id FROM users WHERE id = auth.uid())
  );

CREATE POLICY "pharmacy_health_profiles_delete" ON customer_health_profiles
  FOR DELETE USING (
    pharmacy_id IN (SELECT pharmacy_id FROM users WHERE id = auth.uid())
  );

CREATE INDEX idx_health_profiles_customer ON customer_health_profiles(customer_id);
CREATE INDEX idx_health_profiles_pharmacy ON customer_health_profiles(pharmacy_id);
CREATE INDEX idx_health_profiles_condition ON customer_health_profiles(condition_type);
