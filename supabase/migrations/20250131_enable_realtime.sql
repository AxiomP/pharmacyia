-- Enable Supabase Realtime for WhatsApp tables
-- This allows the frontend to receive live updates without polling

-- Check if tables are already in the realtime publication
-- If not, add them

-- Add conversations table to realtime
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
    AND tablename = 'conversations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE conversations;
    RAISE NOTICE 'Added conversations table to supabase_realtime publication';
  ELSE
    RAISE NOTICE 'conversations table already in supabase_realtime publication';
  END IF;
END $$;

-- Add messages table to realtime
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
    AND tablename = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE messages;
    RAISE NOTICE 'Added messages table to supabase_realtime publication';
  ELSE
    RAISE NOTICE 'messages table already in supabase_realtime publication';
  END IF;
END $$;

-- Verify the tables are in the publication
SELECT tablename FROM pg_publication_tables WHERE pubname = 'supabase_realtime';
