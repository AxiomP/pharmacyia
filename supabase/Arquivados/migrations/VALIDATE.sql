-- ============================================================
-- VALIDATION QUERIES FOR MIGRATION 003
-- Run these in Supabase SQL Editor after migration completes
-- ============================================================

-- 1. Check conversations table structure
SELECT
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'conversations'
ORDER BY ordinal_position;

-- Expected columns:
-- id, pharmacy_id, customer_id, phone_number, customer_name,
-- last_message, last_message_at, unread_count, created_at, updated_at

-- 2. Check messages table structure
SELECT
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'messages'
ORDER BY ordinal_position;

-- Expected columns:
-- id, pharmacy_id, conversation_id, sender, content, message_type,
-- direction, whatsapp_message_id, sent_at, read_at, created_at

-- 3. Verify whatsapp_instance_name in pharmacies
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'pharmacies'
  AND column_name = 'whatsapp_instance_name';

-- Expected: 1 row returned

-- 4. Check indexes
SELECT
  schemaname,
  tablename,
  indexname
FROM pg_indexes
WHERE tablename IN ('conversations', 'messages')
ORDER BY tablename, indexname;

-- Expected indexes include:
-- idx_conversations_pharmacy_id
-- idx_conversations_phone_number
-- idx_messages_conversation_id
-- idx_messages_whatsapp_id_unique (UNIQUE)

-- 5. Verify triggers exist
SELECT
  trigger_name,
  event_object_table,
  action_statement
FROM information_schema.triggers
WHERE event_object_table IN ('conversations', 'messages')
ORDER BY event_object_table;

-- Expected triggers:
-- update_conversations_timestamp
-- update_conversation_on_message_insert

-- 6. Verify RLS policies
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd
FROM pg_policies
WHERE tablename IN ('conversations', 'messages')
ORDER BY tablename;

-- Expected policies:
-- conversations_isolation_policy
-- messages_isolation_policy
