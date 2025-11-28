-- Ticket Conversations Schema
-- Stores chat messages between support team members and ticket requesters
-- Used for AI summarization, resolution step generation, and knowledge base article creation

-- Main conversations table - stores individual messages
CREATE TABLE IF NOT EXISTS ticket_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Ticket reference (supports both GLPI and SAP tickets)
  ticket_id BIGINT NOT NULL,
  ticket_type TEXT NOT NULL CHECK (ticket_type IN ('glpi', 'sap')),
  
  -- Message details
  sender_id VARCHAR(255) REFERENCES users(user_id) ON DELETE SET NULL,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('requester', 'team', 'system')),
  sender_name TEXT, -- Cached name for display (in case user is deleted)
  sender_email TEXT, -- Cached email for display
  
  -- Message content
  message TEXT NOT NULL,
  message_type TEXT DEFAULT 'text' CHECK (message_type IN ('text', 'action', 'system')),
  
  -- Metadata
  is_edited BOOLEAN DEFAULT false,
  edited_at TIMESTAMPTZ,
  is_deleted BOOLEAN DEFAULT false,
  deleted_at TIMESTAMPTZ,
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_ticket_conversations_ticket 
  ON ticket_conversations(ticket_id, ticket_type);
CREATE INDEX IF NOT EXISTS idx_ticket_conversations_sender 
  ON ticket_conversations(sender_id) WHERE sender_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ticket_conversations_created_at 
  ON ticket_conversations(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ticket_conversations_sender_type 
  ON ticket_conversations(sender_type);
CREATE INDEX IF NOT EXISTS idx_ticket_conversations_message_type 
  ON ticket_conversations(message_type);

-- Full-text search index for message content
CREATE INDEX IF NOT EXISTS idx_ticket_conversations_fts 
  ON ticket_conversations 
  USING gin(to_tsvector('english', coalesce(message, '')));

-- Table for AI-generated conversation summaries and resolution steps
CREATE TABLE IF NOT EXISTS ticket_resolution_summaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Ticket reference
  ticket_id BIGINT NOT NULL,
  ticket_type TEXT NOT NULL CHECK (ticket_type IN ('glpi', 'sap')),
  
  -- Conversation reference (optional - links to the conversation used)
  conversation_id UUID REFERENCES ticket_conversations(id) ON DELETE SET NULL,
  
  -- AI-generated content
  conversation_summary TEXT NOT NULL, -- AI summary of the entire conversation
  resolution_steps JSONB NOT NULL, -- Array of resolution steps: [{"step": 1, "description": "...", "action_taken": "..."}, ...]
  root_cause TEXT, -- Identified root cause from conversation
  key_findings TEXT[], -- Array of key findings or insights
  
  -- Resolution metadata
  resolved_by VARCHAR(255) REFERENCES users(user_id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- AI model information (for tracking/auditing)
  ai_model TEXT, -- e.g., 'gpt-4', 'claude-3', etc.
  ai_prompt_version TEXT, -- Version of prompt used
  ai_confidence_score DECIMAL(3,2), -- Confidence score 0.00-1.00
  
  -- Status
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'rejected', 'published')),
  reviewed_by VARCHAR(255) REFERENCES users(user_id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Ensure one summary per ticket
  CONSTRAINT unique_ticket_resolution UNIQUE (ticket_id, ticket_type)
);

-- Indexes for resolution summaries
CREATE INDEX IF NOT EXISTS idx_ticket_resolution_summaries_ticket 
  ON ticket_resolution_summaries(ticket_id, ticket_type);
CREATE INDEX IF NOT EXISTS idx_ticket_resolution_summaries_resolved_by 
  ON ticket_resolution_summaries(resolved_by) WHERE resolved_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ticket_resolution_summaries_status 
  ON ticket_resolution_summaries(status);
CREATE INDEX IF NOT EXISTS idx_ticket_resolution_summaries_created_at 
  ON ticket_resolution_summaries(created_at DESC);

-- GIN index for JSONB resolution_steps (for querying steps)
CREATE INDEX IF NOT EXISTS idx_ticket_resolution_summaries_steps 
  ON ticket_resolution_summaries USING gin(resolution_steps);

-- Table linking resolution summaries to knowledge base articles
CREATE TABLE IF NOT EXISTS kb_articles_from_resolutions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Knowledge base article reference
  kb_article_id UUID NOT NULL REFERENCES knowledge_base_articles(id) ON DELETE CASCADE,
  
  -- Resolution summary reference
  resolution_summary_id UUID NOT NULL REFERENCES ticket_resolution_summaries(id) ON DELETE CASCADE,
  
  -- Ticket reference (denormalized for easier queries)
  ticket_id BIGINT NOT NULL,
  ticket_type TEXT NOT NULL CHECK (ticket_type IN ('glpi', 'sap')),
  
  -- Metadata
  created_by VARCHAR(255) REFERENCES users(user_id) ON DELETE SET NULL,
  auto_generated BOOLEAN DEFAULT false, -- Whether article was auto-generated by AI
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Ensure one KB article per resolution (but a resolution can have multiple KB articles)
  CONSTRAINT unique_resolution_kb_article UNIQUE (resolution_summary_id, kb_article_id)
);

-- Indexes for KB article links
CREATE INDEX IF NOT EXISTS idx_kb_articles_from_resolutions_kb_article 
  ON kb_articles_from_resolutions(kb_article_id);
CREATE INDEX IF NOT EXISTS idx_kb_articles_from_resolutions_resolution 
  ON kb_articles_from_resolutions(resolution_summary_id);
CREATE INDEX IF NOT EXISTS idx_kb_articles_from_resolutions_ticket 
  ON kb_articles_from_resolutions(ticket_id, ticket_type);

-- Suggested actions extracted from conversations (for real-time display)
CREATE TABLE IF NOT EXISTS ticket_suggested_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Ticket reference
  ticket_id BIGINT NOT NULL,
  ticket_type TEXT NOT NULL CHECK (ticket_type IN ('glpi', 'sap')),
  
  -- Action details
  action_text TEXT NOT NULL,
  action_order INTEGER, -- Order in which actions should be displayed
  source_message_id UUID REFERENCES ticket_conversations(id) ON DELETE CASCADE,
  
  -- Status
  is_completed BOOLEAN DEFAULT false,
  completed_at TIMESTAMPTZ,
  completed_by VARCHAR(255) REFERENCES users(user_id) ON DELETE SET NULL,
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for suggested actions
CREATE INDEX IF NOT EXISTS idx_ticket_suggested_actions_ticket 
  ON ticket_suggested_actions(ticket_id, ticket_type);
CREATE INDEX IF NOT EXISTS idx_ticket_suggested_actions_source_message 
  ON ticket_suggested_actions(source_message_id) WHERE source_message_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ticket_suggested_actions_completed 
  ON ticket_suggested_actions(is_completed) WHERE is_completed = false;

-- Functions and Triggers

-- Function to update updated_at timestamp for conversations
CREATE OR REPLACE FUNCTION update_ticket_conversations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for conversations updated_at
CREATE TRIGGER trigger_update_ticket_conversations_updated_at
  BEFORE UPDATE ON ticket_conversations
  FOR EACH ROW
  EXECUTE FUNCTION update_ticket_conversations_updated_at();

-- Function to update updated_at timestamp for resolution summaries
CREATE OR REPLACE FUNCTION update_ticket_resolution_summaries_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for resolution summaries updated_at
CREATE TRIGGER trigger_update_ticket_resolution_summaries_updated_at
  BEFORE UPDATE ON ticket_resolution_summaries
  FOR EACH ROW
  EXECUTE FUNCTION update_ticket_resolution_summaries_updated_at();

-- Function to update updated_at timestamp for suggested actions
CREATE OR REPLACE FUNCTION update_ticket_suggested_actions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for suggested actions updated_at
CREATE TRIGGER trigger_update_ticket_suggested_actions_updated_at
  BEFORE UPDATE ON ticket_suggested_actions
  FOR EACH ROW
  EXECUTE FUNCTION update_ticket_suggested_actions_updated_at();

-- Function to automatically cache sender info when message is created
CREATE OR REPLACE FUNCTION cache_conversation_sender_info()
RETURNS TRIGGER AS $$
BEGIN
  -- If sender_id is provided, cache the user's name and email
  IF NEW.sender_id IS NOT NULL AND (NEW.sender_name IS NULL OR NEW.sender_email IS NULL) THEN
    SELECT full_name, email INTO NEW.sender_name, NEW.sender_email
    FROM users
    WHERE user_id = NEW.sender_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to cache sender info
CREATE TRIGGER trigger_cache_conversation_sender_info
  BEFORE INSERT ON ticket_conversations
  FOR EACH ROW
  EXECUTE FUNCTION cache_conversation_sender_info();

-- RLS Policies (Row Level Security)
-- Note: This system uses client-side authentication (localStorage) and service role keys
-- Service role keys bypass RLS, so application-level security should enforce access control
-- If you want to disable RLS entirely, remove the ALTER TABLE statements below

-- Enable RLS on all tables
ALTER TABLE ticket_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_resolution_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE kb_articles_from_resolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_suggested_actions ENABLE ROW LEVEL SECURITY;

-- Policy: Allow service role and authenticated users to view conversations
-- Note: Application-level security should enforce ticket access control
-- since this system uses client-side authentication (localStorage)
CREATE POLICY "Allow viewing ticket conversations"
  ON ticket_conversations
  FOR SELECT
  USING (true); -- RLS bypassed for service role, app-level security applies

-- Policy: Allow inserting messages
-- Note: Application-level security should verify ticket assignment
CREATE POLICY "Allow inserting ticket conversations"
  ON ticket_conversations
  FOR INSERT
  WITH CHECK (true);

-- Policy: Allow viewing resolution summaries
CREATE POLICY "Allow viewing resolution summaries"
  ON ticket_resolution_summaries
  FOR SELECT
  USING (true);

-- Policy: Allow creating resolution summaries
CREATE POLICY "Allow creating resolution summaries"
  ON ticket_resolution_summaries
  FOR INSERT
  WITH CHECK (true);

-- Policy: Allow viewing KB article links
CREATE POLICY "Allow viewing KB article links"
  ON kb_articles_from_resolutions
  FOR SELECT
  USING (true);

-- Policy: Allow viewing suggested actions
CREATE POLICY "Allow viewing suggested actions"
  ON ticket_suggested_actions
  FOR SELECT
  USING (true);

-- Comments for documentation
COMMENT ON TABLE ticket_conversations IS 'Stores chat messages between support team and ticket requesters';
COMMENT ON TABLE ticket_resolution_summaries IS 'AI-generated summaries and resolution steps from ticket conversations';
COMMENT ON TABLE kb_articles_from_resolutions IS 'Links knowledge base articles created from ticket resolution summaries';
COMMENT ON TABLE ticket_suggested_actions IS 'Real-time suggested actions extracted from conversation messages';

COMMENT ON COLUMN ticket_conversations.ticket_type IS 'Type of ticket: glpi (ticket_details) or sap (solman_tickets)';
COMMENT ON COLUMN ticket_conversations.sender_type IS 'Type of sender: requester, team (support member), or system';
COMMENT ON COLUMN ticket_resolution_summaries.resolution_steps IS 'JSONB array of resolution steps: [{"step": 1, "description": "...", "action_taken": "..."}]';
COMMENT ON COLUMN ticket_resolution_summaries.ai_confidence_score IS 'AI confidence score for the generated summary (0.00-1.00)';

-- Enable real-time for ticket_conversations table
ALTER TABLE ticket_conversations REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE ticket_conversations;

