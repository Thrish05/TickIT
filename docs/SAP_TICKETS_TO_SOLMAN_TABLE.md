# SAP Tickets to solman_tickets Table

## Overview

SAP-related tickets are now created in the `solman_tickets` table instead of `ticket_details` table. This ensures proper separation of SAP tickets from regular GLPI tickets.

## Database Schema

The `solman_tickets` table has the following structure:

```sql
create table public.solman_tickets (
  id bigserial not null,
  title text not null,
  description text not null,
  incident_type text null,
  status text null default 'New'::text,
  priority text null default 'Medium'::text,
  requester_email text null,
  requester_name text null,
  assigned_to text null,
  category text null,
  system_id text null,
  component text null,
  resolution text null,
  resolution_notes text null,
  comments text null,
  created_at timestamp with time zone null default now(),
  updated_at timestamp with time zone null default now(),
  group_assigned_id smallint null,
  constraint solman_tickets_pkey primary key (id),
  constraint solman_tickets_group_fkey foreign KEY (group_assigned_id) references groups (group_id) on update CASCADE on delete set null
);
```

## Implementation

### 1. SAP Ticket Detection

SAP tickets are detected using the `detectSapTicket()` function in `pipeline.service.js`, which checks for SAP-related keywords in the user message.

### 2. Ticket Creation Flow

When a SAP ticket is detected:

1. **Skip GLPI**: Ticket is NOT created in GLPI
2. **Skip ticket_details**: Ticket is NOT created in `ticket_details` table
3. **Create in solman_tickets**: Ticket is created directly in `solman_tickets` table

### 3. Field Mapping

The AI-generated request body is mapped to `solman_tickets` schema:

| Request Body Field  | solman_tickets Field | Mapping Logic                         |
| ------------------- | -------------------- | ------------------------------------- |
| `name`              | `title`              | Direct mapping                        |
| `content`           | `description`        | Direct mapping                        |
| `itilcategories_id` | `incident_type`      | Mapped via category map               |
| `status` (number)   | `status` (text)      | Mapped: 1→"New", 2→"Processing", etc. |
| `priority` (number) | `priority` (text)    | Mapped: 1→"Very Low", 2→"Low", etc.   |
| `userEmail`         | `requester_email`    | Direct mapping                        |
| User's full_name    | `requester_name`     | Fetched from users table              |
| `_groups_id_assign` | `group_assigned_id`  | Direct mapping                        |
| -                   | `assigned_to`        | Set after workload-based assignment   |

### 4. Workload-Based Assignment

After creating the ticket in `solman_tickets`:

1. **Calculate Workload**: Uses `workloadCalculator.getLeastBusyMember()` to find the least busy team member
2. **Update Assignment**: Updates `solman_tickets.assigned_to` with the user_id (stored as text)
3. **Update Status**: Sets status to "Processing" when assigned

### 5. "My Incidents" View

The `SupportEmployeeDashboard` component now fetches from **both** tables:

- **ticket_details**: Uses `_users_id_assign` field
- **solman_tickets**: Uses `assigned_to` field (text field containing user_id)

Tickets from both tables are:

- Combined into a single list
- Normalized to match `ticket_details` structure
- Marked with `_source: "ticket_details"` or `_source: "solman_tickets"`
- Sorted by `created_at` (most recent first)

### 6. Real-time Updates

Real-time subscriptions listen to **both** tables:

- **ticket_details**: Listens for INSERT/UPDATE events where `_users_id_assign` matches user
- **solman_tickets**: Listens for INSERT/UPDATE events where `assigned_to` matches user

## Code Changes

### pipeline.service.js

- Modified SAP ticket creation to insert into `solman_tickets` table
- Added field mapping logic (priority, status, incident_type)
- Updated assignment logic to work with `solman_tickets` table
- Uses `workloadCalculator` directly instead of `ticketAssignment.assignTicketToMember()`

### SupportEmployeeDashboard.jsx

- Updated `fetchTickets()` to query both `ticket_details` and `solman_tickets`
- Normalizes `solman_tickets` to match `ticket_details` structure
- Updated real-time subscriptions to listen to both tables
- Maps `solman_tickets` fields:
  - `title` → `name`
  - `description` → `content`
  - `status` (text) → `status_id` (number)
  - `assigned_to` → `_users_id_assign`

## Testing

To test SAP ticket creation:

1. **Create SAP ticket via chatbot:**

   ```
   "I'm having issues with SAP FICO module"
   ```

2. **Verify in database:**

   ```sql
   SELECT * FROM solman_tickets ORDER BY created_at DESC LIMIT 1;
   ```

3. **Verify NOT in ticket_details:**

   ```sql
   SELECT * FROM ticket_details WHERE id >= 90000 ORDER BY created_at DESC LIMIT 1;
   ```

   (Should return no results - SAP tickets no longer use 90000+ range)

4. **Check "My Incidents":**
   - Log in as the assigned Software Team member
   - Go to "My Incidents" view
   - SAP ticket should appear in the list

## Benefits

1. ✅ **Proper Separation**: SAP tickets are stored separately from GLPI tickets
2. ✅ **Correct Schema**: Uses `solman_tickets` schema designed for SAP tickets
3. ✅ **Unified View**: "My Incidents" shows tickets from both tables
4. ✅ **Real-time Updates**: Both tables are monitored for changes
5. ✅ **Workload Assignment**: Still uses workload-based assignment for SAP tickets

## Notes

- `solman_tickets.assigned_to` is a text field, so we store `user_id` as a string
- Status and priority are stored as text in `solman_tickets` (not numbers like `ticket_details`)
- SLA tracking may need to be adapted for `solman_tickets` if needed
- The `group_assigned_id` foreign key ensures proper team assignment
