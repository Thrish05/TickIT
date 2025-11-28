# Pending Status and Continuous Breach Checking

## Overview

This document explains how "Pending" status works in the dashboard and how continuous SLA breach checking is implemented.

---

## 1. Pending Status After Reassignment

### Current Behavior (Updated)

When a ticket is **reassigned after a breach**:

- ✅ **Status is set to "Pending"** (status_id: 4)
- ✅ **Appears in the "Pending" count** in the dashboard
- ✅ **SLA status is reset to "pending"** (fresh start for new assignee)

When a ticket is **reassigned normally** (not after breach):

- ✅ **Status is set to "Processing (assigned)"** (status_id: 2)
- ✅ **Does NOT appear in "Pending" count**

### Implementation

The `assignTicketToSpecificMember` method in `ticket-assignment.service.js` now:

1. Checks if the reassignment is due to a breach (by checking for breach alerts)
2. If breached → Sets status to "Pending" (status_id: 4)
3. If not breached → Sets status to "Processing (assigned)" (status_id: 2)

### Dashboard "Pending" Count

The dashboard "Pending" count is based on **GLPI status** (`status_label === "Pending"`), not SLA status. This means:

- Tickets reassigned after a breach will show in the "Pending" count
- This helps admins identify tickets that need attention after reassignment

---

## 2. Continuous Breach Checking

### Current Implementation

✅ **SLA cron job processes ALL tickets globally** (not team-specific)

- Runs every 5 minutes via `/api/sla/cron`
- Processes all active tickets (Network, Software, Hardware)
- Updates SLA status, checks for breaches, sends alerts

✅ **Frontend continuous checking** (AdminDashboard)

- Runs every 30 seconds when dashboard is open
- Processes all active tickets the admin can see
- Updates SLA tracking data and breach alerts in real-time

### Verification

The system processes tickets from all teams:

- **Network Team**: All tickets checked
- **Software Team**: All tickets checked
- **Hardware Team**: All tickets checked

### Optimal Approach

**✅ Current approach is optimal:**

1. **Global processing** ensures all tickets are monitored consistently
2. **No team-specific filtering** needed - all teams benefit from continuous checking
3. **Frontend + Backend** combination provides:
   - Real-time updates (frontend every 30s)
   - Scheduled processing (backend every 5min)

### Why This Works

- **Backend cron job** handles all tickets regardless of which admin is logged in
- **Frontend checking** provides immediate feedback to the logged-in admin
- **No duplication** - both systems work together efficiently

---

## 3. Status Flow After Reassignment

```
Ticket Breached
    ↓
Admin Reassigns Ticket
    ↓
Check: Has Breach Alert?
    ├─ YES → Set status to "Pending" (status_id: 4)
    │         → Shows in "Pending" count
    │         → SLA reset to "pending"
    │
    └─ NO → Set status to "Processing (assigned)" (status_id: 2)
            → Does NOT show in "Pending" count
            → SLA continues normally
```

---

## 4. Testing

To verify the behavior:

1. **Test Pending Status After Breach:**

   ```bash
   # Create a test ticket and let it breach
   node src/scripts/create-test-ticket.js

   # Wait for breach (or manually trigger)
   # Then reassign the ticket
   # Check: Should show in "Pending" count
   ```

2. **Test Continuous Checking:**
   ```bash
   # Check which tickets are being processed
   node src/scripts/check-sla-processing-scope.js
   ```

---

## 5. Summary

### Pending Status

- ✅ **Reassigned tickets after breach** → Show in "Pending" count
- ✅ **Normal reassignments** → Do NOT show in "Pending" count
- ✅ **Helps admins identify** tickets that need attention

### Continuous Breach Checking

- ✅ **Processes ALL tickets globally** (Network, Software, Hardware)
- ✅ **Backend cron** runs every 5 minutes
- ✅ **Frontend checking** runs every 30 seconds
- ✅ **No changes needed** - current approach is optimal

---

## Questions?

If you have questions about:

- Why a ticket shows/doesn't show in "Pending" count
- How breach checking works for different teams
- How to test the behavior

Refer to this document or check the implementation in:

- `src/services/ticket-assignment.service.js` (reassignment logic)
- `src/services/sla-engine.service.js` (SLA processing)
- `src/app/api/sla/cron/route.js` (cron endpoint)
