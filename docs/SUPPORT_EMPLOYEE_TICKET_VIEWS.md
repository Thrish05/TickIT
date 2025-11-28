# Support Employee Ticket Views

## Overview

Support employees can view tickets from two different sources:

1. **SAP Tickets** (`solman_tickets` table) - Viewed in "My Incidents"
2. **Regular Tickets** (`ticket_details` table) - Viewed in Admin Dashboard or Support Dashboard

## Ticket Routing

### SAP Tickets → `solman_tickets` Table

When a user creates a ticket related to SAP software:

1. **Detection**: System detects SAP-related keywords (SAP, SolMan, ERP, FICO, MM, SD, etc.)
2. **Creation**: Ticket is created **ONLY** in `solman_tickets` table
3. **Assignment**: Ticket is assigned to Software Team member based on workload
4. **Viewing**: Appears in "My Incidents" view for the assigned support employee

**Example SAP Queries:**

- "I'm having issues with SAP FICO module"
- "SAP MM transaction is not working"
- "Need access to SAP Solution Manager"
- "SAP SD order processing error"

### Regular Tickets → `ticket_details` Table

When a user creates a ticket NOT related to SAP:

1. **Detection**: System detects hardware, network, or other software issues
2. **Creation**: Ticket is created in `ticket_details` table (and synced to GLPI)
3. **Assignment**: Ticket is assigned to appropriate team (Hardware, Network, Software) based on workload
4. **Viewing**: Appears in Admin Dashboard or Support Dashboard

**Example Regular Queries:**

- "My laptop screen is broken"
- "Network connection is slow"
- "Need to install Microsoft Office"
- "Printer is not working"

## Viewing Tickets

### 1. "My Incidents" View (SupportEmployeeDashboard)

**Location**: `/support` route (for support employees)

**What it shows:**

- **ALL assigned tickets** from BOTH tables:
  - Regular tickets from `ticket_details` table
  - SAP tickets from `solman_tickets` table
- Tickets assigned to the logged-in support employee
- Combined and sorted by creation date (most recent first)

**Features:**

- Real-time updates when new tickets (regular or SAP) are assigned
- Auto-refresh every 15 seconds
- Manual refresh button
- Search and filter by status, source
- Stats cards showing ticket counts
- Unified view of all assigned tickets

**Access:**

- Support employees with `role = "support employee"` are automatically routed here after login

### 2. Admin Dashboard

**Location**: `/admin` route (for admins and support employees)

**What it shows:**

- **Regular tickets** from `ticket_details` table
- **SAP tickets** from `solman_tickets` table (for team admins)
- All tickets assigned to the admin's team

**Features:**

- View all team tickets
- Reassign tickets
- View SLA status
- Filter by status, category, source
- Search functionality

**Access:**

- Admins and support employees can access this dashboard
- Shows tickets based on `group_id` matching

### 3. Support Dashboard (Alternative View)

**Location**: `/support` route (alternative implementation)

**What it shows:**

- Regular tickets from `ticket_details` table
- Can toggle between "My Tickets" and "Team Overview"

**Note:** This is a different component (`SupportDashboard.jsx`) that may be used for viewing regular tickets.

## Database Tables

### `solman_tickets` Table

**Schema:**

```sql
- id (bigserial)
- title (text)
- description (text)
- incident_type (text)
- status (text) - "New", "Processing", "Pending", "Solved", "Closed"
- priority (text) - "Very Low", "Low", "Medium", "High", "Very High", "Critical"
- requester_email (text)
- requester_name (text)
- assigned_to (text) - Contains user_id as string
- category (text)
- group_assigned_id (smallint) - Foreign key to groups table
- created_at (timestamp)
- updated_at (timestamp)
```

**Key Fields:**

- `assigned_to`: Text field containing the `user_id` of the assigned support employee
- `status`: Text values (not numeric like `ticket_details`)
- `priority`: Text values (not numeric like `ticket_details`)

### `ticket_details` Table

**Schema:**

```sql
- id (bigint)
- name (text)
- content (text)
- status_id (integer) - 1=New, 2=Processing, 3=Planned, 4=Pending, 5=Solved, 6=Closed
- priority_id (integer) - 1-6 scale
- _users_id_assign (bigint) - Foreign key to users table
- _groups_assign_id (integer) - Foreign key to groups table
- created_at (timestamp)
- updated_at (timestamp)
```

**Key Fields:**

- `_users_id_assign`: Numeric foreign key to users table
- `status_id`: Numeric status codes
- `priority_id`: Numeric priority codes

## Workflow

### Creating a SAP Ticket

1. User sends message via chatbot: "I'm having issues with SAP FICO"
2. System detects SAP keywords → `detectSapTicket()` returns `true`
3. Ticket created in `solman_tickets` table with:
   - `title`: AI-generated title
   - `description`: User's message
   - `incident_type`: Mapped from category
   - `status`: "New"
   - `priority`: Mapped from AI priority
   - `group_assigned_id`: Software Team (2)
4. Workload calculation finds least busy Software Team member
5. Ticket assigned: `assigned_to` = user_id (as text)
6. Status updated to "Processing"
7. Ticket appears in "My Incidents" for assigned employee

### Creating a Regular Ticket

1. User sends message via chatbot: "My laptop screen is broken"
2. System detects hardware keywords → Routes to Hardware Team
3. Ticket created in `ticket_details` table
4. Ticket synced to GLPI (if GLPI integration enabled)
5. Workload calculation finds least busy Hardware Team member
6. Ticket assigned: `_users_id_assign` = user_id (as bigint)
7. Status set to "Processing (assigned)"
8. Ticket appears in Admin Dashboard for team admin

## Real-time Updates

### "My Incidents" View

- **Subscribes to**: Both `ticket_details` and `solman_tickets` tables
- **Events**: INSERT, UPDATE
- **Filters**:
  - `ticket_details._users_id_assign = user_id`
  - `solman_tickets.assigned_to = user_id`
- **Action**: Refreshes ticket list immediately when any ticket is assigned or updated

### Admin Dashboard

- **Subscribes to**: Both `ticket_details` and `solman_tickets` tables
- **Events**: INSERT, UPDATE
- **Filter**: Based on team `group_id`
- **Action**: Refreshes ticket list immediately

## Summary

| View                  | Table                               | Tickets Shown                        | Access                          |
| --------------------- | ----------------------------------- | ------------------------------------ | ------------------------------- |
| **My Incidents**      | `ticket_details` + `solman_tickets` | All assigned tickets (Regular + SAP) | Support employees               |
| **Admin Dashboard**   | `ticket_details` + `solman_tickets` | All team tickets                     | Admins + Support employees      |
| **Support Dashboard** | `ticket_details`                    | Regular tickets                      | Support employees (alternative) |

## Key Points

1. ✅ **SAP tickets** → `solman_tickets` table → "My Incidents" view
2. ✅ **Regular tickets** → `ticket_details` table → "My Incidents" view
3. ✅ **"My Incidents"** shows ALL assigned tickets (Regular + SAP) from both tables
4. ✅ **Admin Dashboard** shows both types for team management
5. ✅ Real-time subscriptions update views automatically for both ticket types
6. ✅ Workload-based assignment works for both ticket types
7. ✅ Support employees can view all their assigned tickets in one unified view
