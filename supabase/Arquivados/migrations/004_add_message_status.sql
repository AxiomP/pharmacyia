-- Migration: Add status column to messages table
-- Purpose: Track message delivery status (pending, sent, delivered, read, failed)

-- Add status column to messages table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'messages' AND column_name = 'status'
  ) THEN
    ALTER TABLE messages ADD COLUMN status VARCHAR(20) DEFAULT 'pending';
  END IF;
END $$;

-- Create index for queries by status
CREATE INDEX IF NOT EXISTS idx_messages_status ON messages(status);

-- Add comment documenting the column purpose
COMMENT ON COLUMN messages.status IS 'Message delivery status: pending, sent, delivered, read, failed';
