-- Migration: WhatsApp Conversations and Messages Tables
-- Created: 2025-01-17
-- Description: Tables for storing WhatsApp conversations and messages

-- ============================================================
-- CONVERSATIONS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  phone_number VARCHAR(20) NOT NULL,
  customer_name VARCHAR(255),
  last_message TEXT,
  last_message_at TIMESTAMP WITH TIME ZONE,
  unread_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for conversations
CREATE INDEX idx_conversations_pharmacy_id ON conversations(pharmacy_id);
CREATE INDEX idx_conversations_customer_id ON conversations(customer_id);
CREATE INDEX idx_conversations_phone_number ON conversations(phone_number);
CREATE INDEX idx_conversations_last_message_at ON conversations(last_message_at DESC);

-- Unique constraint: one conversation per pharmacy + phone number
CREATE UNIQUE INDEX idx_conversations_pharmacy_phone ON conversations(pharmacy_id, phone_number);

-- ============================================================
-- MESSAGES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender VARCHAR(50) NOT NULL, -- 'customer' or 'pharmacy'
  content TEXT NOT NULL,
  message_type VARCHAR(20) DEFAULT 'text', -- 'text', 'image', 'audio', 'video', 'document'
  direction VARCHAR(20) NOT NULL, -- 'incoming' or 'outgoing'
  whatsapp_message_id VARCHAR(255), -- ID from WhatsApp for deduplication
  sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  read_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for messages
CREATE INDEX idx_messages_pharmacy_id ON messages(pharmacy_id);
CREATE INDEX idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX idx_messages_sent_at ON messages(sent_at DESC);
CREATE INDEX idx_messages_whatsapp_id ON messages(whatsapp_message_id);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================

-- Enable RLS on conversations
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see conversations from their pharmacy
CREATE POLICY conversations_isolation_policy ON conversations
  FOR ALL
  USING (
    pharmacy_id IN (
      SELECT pharmacy_id FROM users WHERE id = auth.uid()
    )
  );

-- Enable RLS on messages
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see messages from their pharmacy
CREATE POLICY messages_isolation_policy ON messages
  FOR ALL
  USING (
    pharmacy_id IN (
      SELECT pharmacy_id FROM users WHERE id = auth.uid()
    )
  );

-- ============================================================
-- FUNCTIONS
-- ============================================================

-- Function to update conversation's updated_at timestamp
CREATE OR REPLACE FUNCTION update_conversation_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger: Update conversations.updated_at on UPDATE
CREATE TRIGGER update_conversations_timestamp
  BEFORE UPDATE ON conversations
  FOR EACH ROW
  EXECUTE FUNCTION update_conversation_timestamp();

-- Function to auto-update conversation last_message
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

-- Trigger: Update conversation when new message is inserted
CREATE TRIGGER update_conversation_on_message_insert
  AFTER INSERT ON messages
  FOR EACH ROW
  EXECUTE FUNCTION update_conversation_last_message();

-- ============================================================
-- COMMENTS
-- ============================================================

COMMENT ON TABLE conversations IS 'Stores WhatsApp conversations for each pharmacy';
COMMENT ON TABLE messages IS 'Stores individual WhatsApp messages within conversations';
COMMENT ON COLUMN conversations.phone_number IS 'Customer phone number in international format (e.g., 5511999999999)';
COMMENT ON COLUMN conversations.unread_count IS 'Number of unread messages from customer';
COMMENT ON COLUMN messages.whatsapp_message_id IS 'Unique message ID from WhatsApp for deduplication';
COMMENT ON COLUMN messages.direction IS 'incoming (from customer) or outgoing (from pharmacy)';
