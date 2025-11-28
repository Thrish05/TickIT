# My Incidents vs Support Dashboard

## Overview

There are **two separate views** for support employees:

1. **"My Incidents"** (`/solman/console/my-incidents`) - SAP tickets ONLY
2. **Support Dashboard** (`/support`) - ALL tickets (Regular + SAP)

## 1. My Incidents Page

**Location**: `/solman/console/my-incidents`

**What it shows:**

- **ONLY** SAP tickets from `solman_tickets` table
- Tickets assigned to the logged-in support employee
- Filtered by `assigned_to = user_id`

**Implementation:**

- Calls `/api/solman/tickets?assigned_to={user_id}`
- Fetches directly from `solman_tickets` table
- Shows SAP Fiori-style UI

**Code**: `TickIT/src/app/solman/console/my-incidents/page.jsx`

## 2. Support Dashboard

**Location**: `/support`

**What it shows:**

- **Regular tickets** from `ticket_details` table
- **SAP tickets** from `solman_tickets` table
- All tickets assigned to the logged-in support employee
- Combined and sorted by creation date

**Implementation:**

- Fetches from both tables using Supabase client
- Normalizes `solman_tickets` to match `ticket_details` structure
- Real-time subscriptions for both tables

**Code**: `TickIT/src/components/SupportEmployeeDashboard.jsx`

## Ticket Creation Flow

### SAP Tickets

When a user creates a ticket related to SAP software:

1. **Detection**: System detects SAP keywords
2. **Creation**: Ticket created **ONLY** in `solman_tickets` table
3. **Assignment**: Assigned to Software Team member based on workload
4. **Viewing**:
   - Appears in "My Incidents" (SAP UI)
   - Appears in Support Dashboard (unified view)

### Regular Tickets

When a user creates a ticket NOT related to SAP:

1. **Detection**: System detects hardware/network/software keywords
2. **Creation**: Ticket created in `ticket_details` table
3. **Assignment**: Assigned to appropriate team based on workload
4. **Viewing**:
   - Appears in Support Dashboard (unified view)
   - Does NOT appear in "My Incidents"

## Summary Table

| View                  | Route                          | Table(s)                            | Tickets Shown        | UI Style  |
| --------------------- | ------------------------------ | ----------------------------------- | -------------------- | --------- |
| **My Incidents**      | `/solman/console/my-incidents` | `solman_tickets`                    | SAP tickets only     | SAP Fiori |
| **Support Dashboard** | `/support`                     | `ticket_details` + `solman_tickets` | All assigned tickets | Standard  |

## Key Points

1. ✅ **"My Incidents"** = SAP tickets ONLY from `solman_tickets`
2. ✅ **Support Dashboard** = ALL tickets (Regular + SAP) from both tables
3. ✅ **SAP tickets** go to `solman_tickets` table (not `ticket_details`)
4. ✅ **Regular tickets** go to `ticket_details` table
5. ✅ Both views filter by logged-in user's `user_id`
