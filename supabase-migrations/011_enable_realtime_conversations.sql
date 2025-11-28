-- Enable real-time for ticket_conversations table
-- This ensures that Supabase Realtime can listen to changes on this table

-- Set REPLICA IDENTITY to FULL (required for real-time updates)
ALTER TABLE ticket_conversations REPLICA IDENTITY FULL;

-- Add table to the realtime publication
-- This enables real-time subscriptions for INSERT, UPDATE, DELETE events
DO $$
BEGIN
  -- Only add if not already in the publication
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND tablename = 'ticket_conversations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE ticket_conversations;
    RAISE NOTICE 'Added ticket_conversations to supabase_realtime publication';
  ELSE
    RAISE NOTICE 'ticket_conversations is already in supabase_realtime publication';
  END IF;
END $$;

-- Verify the setup
SELECT 
  schemaname,
  tablename,
  pubname as publication
FROM pg_publication_tables
WHERE tablename = 'ticket_conversations'
AND pubname = 'supabase_realtime';

-- Check REPLICA IDENTITY
SELECT 
  tablename,
  CASE 
    WHEN relreplident = 'f' THEN 'FULL'
    WHEN relreplident = 'n' THEN 'NOTHING'
    WHEN relreplident = 'd' THEN 'DEFAULT'
    WHEN relreplident = 'i' THEN 'INDEX'
  END as replica_identity
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
AND c.relname = 'ticket_conversations';




