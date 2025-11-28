# Ticket Conversations Schema Documentation

## Overview

This schema stores chat conversations between support team members and ticket requesters, enabling:
- Real-time chat functionality
- AI-powered conversation summarization
- Resolution step generation
- Knowledge base article creation from resolved tickets

## Database Tables

### 1. `ticket_conversations`

Stores individual chat messages between team members and requesters.

**Key Fields:**
- `id` (UUID) - Primary key
- `ticket_id` (BIGINT) - Reference to ticket (GLPI or SAP)
- `ticket_type` (TEXT) - Either 'glpi' or 'sap'
- `sender_id` (INTEGER) - User ID of sender (FK to users table)
- `sender_type` (TEXT) - 'requester', 'team', or 'system'
- `sender_name` (TEXT) - Cached sender name for display
- `sender_email` (TEXT) - Cached sender email for display
- `message` (TEXT) - Message content
- `message_type` (TEXT) - 'text', 'action', or 'system'
- `created_at` (TIMESTAMPTZ) - Message timestamp

**Indexes:**
- Fast queries by ticket: `(ticket_id, ticket_type)`
- Fast queries by sender: `sender_id`
- Chronological ordering: `created_at DESC`
- Full-text search on message content

**Use Cases:**
- Display conversation history in ticket details
- Real-time message synchronization
- Extract suggested actions from messages

---

### 2. `ticket_resolution_summaries`

Stores AI-generated summaries and resolution steps from conversations.

**Key Fields:**
- `id` (UUID) - Primary key
- `ticket_id` (BIGINT) - Reference to ticket
- `ticket_type` (TEXT) - 'glpi' or 'sap'
- `conversation_id` (UUID) - Optional link to conversation
- `conversation_summary` (TEXT) - AI summary of entire conversation
- `resolution_steps` (JSONB) - Array of resolution steps:
  ```json
  [
    {
      "step": 1,
      "description": "Identified the root cause...",
      "action_taken": "Restarted the service",
      "result": "Issue resolved"
    },
    ...
  ]
  ```
- `root_cause` (TEXT) - Identified root cause
- `key_findings` (TEXT[]) - Array of key insights
- `resolved_by` (INTEGER) - User who resolved (FK to users)
- `resolved_at` (TIMESTAMPTZ) - Resolution timestamp
- `ai_model` (TEXT) - AI model used (e.g., 'gpt-4')
- `ai_confidence_score` (DECIMAL) - Confidence score 0.00-1.00
- `status` (TEXT) - 'draft', 'approved', 'rejected', or 'published'

**Constraints:**
- One resolution summary per ticket: `UNIQUE (ticket_id, ticket_type)`

**Use Cases:**
- Display resolution steps to users
- Generate knowledge base articles
- Track AI model performance
- Review and approve resolutions

---

### 3. `kb_articles_from_resolutions`

Links knowledge base articles created from ticket resolutions.

**Key Fields:**
- `id` (UUID) - Primary key
- `kb_article_id` (UUID) - FK to knowledge_base_articles
- `resolution_summary_id` (UUID) - FK to ticket_resolution_summaries
- `ticket_id` (BIGINT) - Denormalized ticket reference
- `ticket_type` (TEXT) - 'glpi' or 'sap'
- `created_by` (INTEGER) - User who created KB article
- `auto_generated` (BOOLEAN) - Whether AI auto-generated the article

**Use Cases:**
- Track which KB articles came from which tickets
- Link back to original resolution
- Identify auto-generated vs manually created articles

---

### 4. `ticket_suggested_actions`

Stores suggested actions extracted from conversation messages (for real-time display).

**Key Fields:**
- `id` (UUID) - Primary key
- `ticket_id` (BIGINT) - Reference to ticket
- `ticket_type` (TEXT) - 'glpi' or 'sap'
- `action_text` (TEXT) - The suggested action
- `action_order` (INTEGER) - Display order
- `source_message_id` (UUID) - FK to ticket_conversations (where action was extracted)
- `is_completed` (BOOLEAN) - Whether action was completed
- `completed_at` (TIMESTAMPTZ) - Completion timestamp
- `completed_by` (INTEGER) - User who completed action

**Use Cases:**
- Real-time suggested actions display in UI
- Track action completion
- Extract actions from messages automatically

---

## Data Flow

### 1. Sending a Message

```
User sends message
  ↓
Insert into ticket_conversations
  ↓
Trigger: Cache sender info (name, email)
  ↓
Update UI with new message
```

### 2. Resolving a Ticket

```
Support member clicks "Resolve"
  ↓
AI summarizes conversation
  ↓
AI generates resolution steps
  ↓
Insert into ticket_resolution_summaries
  ↓
Status: 'draft'
  ↓
Support member reviews/edits
  ↓
Status: 'approved' or 'published'
```

### 3. Creating KB Article from Resolution

```
Support member creates KB article from resolution
  ↓
Create knowledge_base_articles entry
  ↓
Link via kb_articles_from_resolutions
  ↓
Optional: Mark resolution_summary as 'published'
```

---

## API Integration Examples

### Fetch Conversations for a Ticket

```javascript
const { data, error } = await supabase
  .from('ticket_conversations')
  .select('*')
  .eq('ticket_id', ticketId)
  .eq('ticket_type', 'glpi')
  .order('created_at', { ascending: true });
```

### Save a Message

```javascript
const { data, error } = await supabase
  .from('ticket_conversations')
  .insert({
    ticket_id: ticketId,
    ticket_type: 'glpi',
    sender_id: user.user_id,
    sender_type: 'team',
    message: messageText,
    message_type: 'text'
  });
```

### Get Resolution Summary

```javascript
const { data, error } = await supabase
  .from('ticket_resolution_summaries')
  .select('*')
  .eq('ticket_id', ticketId)
  .eq('ticket_type', 'glpi')
  .single();
```

### Create Resolution Summary (AI-Generated)

```javascript
const { data, error } = await supabase
  .from('ticket_resolution_summaries')
  .insert({
    ticket_id: ticketId,
    ticket_type: 'glpi',
    conversation_summary: aiSummary,
    resolution_steps: [
      { step: 1, description: "...", action_taken: "..." },
      { step: 2, description: "...", action_taken: "..." }
    ],
    root_cause: "Service restart required",
    resolved_by: user.user_id,
    ai_model: 'gpt-4',
    ai_confidence_score: 0.95,
    status: 'draft'
  });
```

---

## Security Notes

- **RLS is enabled** but policies are permissive (allow all)
- **Service role key bypasses RLS** - ensure application-level security
- Verify ticket assignment before allowing message insertion
- Verify user permissions before creating resolution summaries
- Consider adding more restrictive RLS policies if migrating to proper auth system

---

## Migration Instructions

1. Run the migration file in Supabase SQL editor:
   ```sql
   -- File: supabase-migrations/010_create_ticket_conversations.sql
   ```

2. Verify tables were created:
   ```sql
   SELECT table_name 
   FROM information_schema.tables 
   WHERE table_schema = 'public' 
   AND table_name IN (
     'ticket_conversations',
     'ticket_resolution_summaries',
     'kb_articles_from_resolutions',
     'ticket_suggested_actions'
   );
   ```

3. Test inserts:
   ```sql
   INSERT INTO ticket_conversations (
     ticket_id, ticket_type, sender_id, sender_type, message
   ) VALUES (
     1, 'glpi', 1, 'team', 'Test message'
   );
   ```

---

## Future Enhancements

- Add message attachments support
- Add message reactions/emoji
- Add message read receipts
- Add message editing/deletion tracking
- Add conversation search functionality
- Add conversation export (PDF, CSV)
- Add conversation analytics (response time, resolution time, etc.)




