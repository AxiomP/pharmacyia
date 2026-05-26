-- Migration: Complete WhatsApp Setup (Conversations, Messages, Instance Mapping)
-- Created: 2026-01-03
-- Description: Robust migration that handles existing tables and missing columns
-- This migration is fully idempotent and safe to run multiple times

-- ============================================================
-- STEP 1: CREATE OR UPDATE CONVERSATIONS TABLE
-- ============================================================

-- Create table if it doesn't exist
CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add columns if they don't exist (handles partial table creation)
DO $$
BEGIN
  -- customer_id column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversations' AND column_name = 'customer_id'
  ) THEN
    ALTER TABLE conversations ADD COLUMN customer_id UUID REFERENCES customers(id) ON DELETE SET NULL;
  END IF;

  -- phone_number column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversations' AND column_name = 'phone_number'
  ) THEN
    ALTER TABLE conversations ADD COLUMN phone_number VARCHAR(20) NOT NULL DEFAULT '';
  END IF;

  -- customer_name column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversations' AND column_name = 'customer_name'
  ) THEN
    ALTER TABLE conversations ADD COLUMN customer_name VARCHAR(255);
  END IF;

  -- last_message column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversations' AND column_name = 'last_message'
  ) THEN
    ALTER TABLE conversations ADD COLUMN last_message TEXT;
  END IF;

  -- last_message_at column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversations' AND column_name = 'last_message_at'
  ) THEN
    ALTER TABLE conversations ADD COLUMN last_message_at TIMESTAMP WITH TIME ZONE;
  END IF;

  -- unread_count column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversations' AND column_name = 'unread_count'
  ) THEN
    ALTER TABLE conversations ADD COLUMN unread_count INTEGER DEFAULT 0;
  END IF;
END $$;

-- Indexes for conversations (only after columns exist)
CREATE INDEX IF NOT EXISTS idx_conversations_pharmacy_id ON conversations(pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_conversations_customer_id ON conversations(customer_id);
CREATE INDEX IF NOT EXISTS idx_conversations_phone_number ON conversations(phone_number);
CREATE INDEX IF NOT EXISTS idx_conversations_last_message_at ON conversations(last_message_at DESC);

-- Unique constraint: one conversation per pharmacy + phone number
CREATE UNIQUE INDEX IF NOT EXISTS idx_conversations_pharmacy_phone ON conversations(pharmacy_id, phone_number);

-- ============================================================
-- STEP 2: CREATE OR UPDATE MESSAGES TABLE
-- ============================================================

-- Create table if it doesn't exist
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add columns if they don't exist
DO $$
BEGIN
  -- conversation_id column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'messages' AND column_name = 'conversation_id'
  ) THEN
    ALTER TABLE messages ADD COLUMN conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE;
  END IF;

  -- sender column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'messages' AND column_name = 'sender'
  ) THEN
    ALTER TABLE messages ADD COLUMN sender VARCHAR(50) NOT NULL DEFAULT '';
  END IF;

  -- content column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'messages' AND column_name = 'content'
  ) THEN
    ALTER TABLE messages ADD COLUMN content TEXT NOT NULL DEFAULT '';
  END IF;

  -- message_type column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'messages' AND column_name = 'message_type'
  ) THEN
    ALTER TABLE messages ADD COLUMN message_type VARCHAR(20) DEFAULT 'text';
  END IF;

  -- direction column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'messages' AND column_name = 'direction'
  ) THEN
    ALTER TABLE messages ADD COLUMN direction VARCHAR(20) NOT NULL DEFAULT 'incoming';
  END IF;

  -- whatsapp_message_id column (THIS WAS MISSING!)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'messages' AND column_name = 'whatsapp_message_id'
  ) THEN
    ALTER TABLE messages ADD COLUMN whatsapp_message_id VARCHAR(255);
  END IF;

  -- sent_at column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'messages' AND column_name = 'sent_at'
  ) THEN
    ALTER TABLE messages ADD COLUMN sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
  END IF;

  -- read_at column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'messages' AND column_name = 'read_at'
  ) THEN
    ALTER TABLE messages ADD COLUMN read_at TIMESTAMP WITH TIME ZONE;
  END IF;
END $$;

-- Indexes for messages (only after columns exist)
CREATE INDEX IF NOT EXISTS idx_messages_pharmacy_id ON messages(pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_sent_at ON messages(sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_whatsapp_id ON messages(whatsapp_message_id);

-- Unique index for deduplication (safe now!)
CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_whatsapp_id_unique
ON messages(whatsapp_message_id)
WHERE whatsapp_message_id IS NOT NULL;

-- ============================================================
-- STEP 3: ADD WHATSAPP INSTANCE NAME TO PHARMACIES
-- ============================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'pharmacies' AND column_name = 'whatsapp_instance_name'
  ) THEN
    ALTER TABLE pharmacies ADD COLUMN whatsapp_instance_name VARCHAR(100) UNIQUE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_pharmacies_instance_name ON pharmacies(whatsapp_instance_name);

-- ============================================================
-- STEP 4: ROW LEVEL SECURITY (RLS)
-- ============================================================

ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conversations_isolation_policy ON conversations;
CREATE POLICY conversations_isolation_policy ON conversations
  FOR ALL
  USING (
    pharmacy_id IN (
      SELECT pharmacy_id FROM users WHERE id = auth.uid()
    )
  );

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS messages_isolation_policy ON messages;
CREATE POLICY messages_isolation_policy ON messages
  FOR ALL
  USING (
    pharmacy_id IN (
      SELECT pharmacy_id FROM users WHERE id = auth.uid()
    )
  );

-- ============================================================
-- STEP 5: FUNCTIONS AND TRIGGERS
-- ============================================================

CREATE OR REPLACE FUNCTION update_conversation_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_conversations_timestamp ON conversations;
CREATE TRIGGER update_conversations_timestamp
  BEFORE UPDATE ON conversations
  FOR EACH ROW
  EXECUTE FUNCTION update_conversation_timestamp();

CREATE OR REPLACE FUNCTION update_conversation_last_message()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE conversations
  SET
    last_message = NEW.content,
    last_message_at = NEW.sent_at,
    unread_count = CASE
      WHEN NEW.direction = 'incoming' THEN unread_count + 1
      ELSE unread_count
    END,
    updated_at = NOW()
  WHERE id = NEW.conversation_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_conversation_on_message_insert ON messages;
CREATE TRIGGER update_conversation_on_message_insert
  AFTER INSERT ON messages
  FOR EACH ROW
  EXECUTE FUNCTION update_conversation_last_message();

-- ============================================================
-- STEP 6: COMMENTS (only if columns exist)
-- ============================================================

DO $$
BEGIN
  -- Only add comments if columns exist
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'conversations' AND column_name = 'phone_number') THEN
    COMMENT ON COLUMN conversations.phone_number IS 'Customer phone number in international format (e.g., 5511999999999)';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'conversations' AND column_name = 'unread_count') THEN
    COMMENT ON COLUMN conversations.unread_count IS 'Number of unread messages from customer';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'messages' AND column_name = 'whatsapp_message_id') THEN
    COMMENT ON COLUMN messages.whatsapp_message_id IS 'Unique message ID from WhatsApp for deduplication';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'messages' AND column_name = 'direction') THEN
    COMMENT ON COLUMN messages.direction IS 'incoming (from customer) or outgoing (from pharmacy)';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'pharmacies' AND column_name = 'whatsapp_instance_name') THEN
    COMMENT ON COLUMN pharmacies.whatsapp_instance_name IS 'Unique Evolution API instance name for this pharmacy (e.g., pharmacy-abc123)';
  END IF;
END $$;

COMMENT ON TABLE conversations IS 'Stores WhatsApp conversations for each pharmacy';
COMMENT ON TABLE messages IS 'Stores individual WhatsApp messages within conversations';
