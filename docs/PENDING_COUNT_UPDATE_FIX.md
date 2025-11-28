# Pending Count Update Fix

## Issue

After reassigning a ticket (especially after a breach), the "Pending" count in the admin dashboard was not updating immediately. The count would only update after a manual page refresh or after the next automatic refresh cycle.

## Root Cause

The `handleReassignSuccess` function was calling `fetchTickets()` to refresh data from the database, but:

1. There was a delay between the database update and the UI refresh
2. The stats calculation (`useMemo` based on `filteredTickets`) wasn't being triggered immediately
3. The ticket status change wasn't reflected in the local state until the database query completed

## Solution

Updated `handleReassignSuccess` in `AdminDashboard.jsx` to:

1. **Optimistically update the ticket status immediately** in `allTickets` state

   - **Always sets status to "Pending" (status_id: 4)** after reassignment
   - This indicates the ticket is awaiting action from the new assignee
   - Updates `_users_id_assign` and `updated_at` immediately

2. **Refresh from database after a short delay**
   - Waits 500ms to ensure database update has propagated
   - Calls `fetchTickets(true)` to force refresh from database
   - Refreshes SLA tracking data for the specific ticket

## Implementation Details

```javascript
// Optimistically update the ticket status in allTickets immediately
// All reassignments should show as "Pending" - ticket is awaiting new assignee's attention
if (ticketId) {
  setAllTickets((prevTickets) => {
    return prevTickets.map((ticket) => {
      if (ticket.id === ticketId) {
        return {
          ...ticket,
          _users_id_assign: assignedToUserId,
          status_id: 4, // Always "Pending" after reassignment
          status_label: "Pending",
          updated_at: new Date().toISOString(),
        };
      }
      return ticket;
    });
  });
}

// Then refresh from database after delay
await new Promise((resolve) => setTimeout(resolve, 500));
await fetchTickets(true);
```

## Benefits

1. **Immediate UI Update**: The pending count updates instantly when a ticket is reassigned
2. **Better UX**: Users see the change immediately without waiting for database refresh
3. **Consistency**: Database refresh ensures the UI matches the actual database state
4. **Works for All Admins**: The fix applies to all admin dashboards (Hardware, Network, Software)

## Testing

To verify the fix:

1. Create a test ticket and let it breach
2. Reassign the ticket to another team member
3. **Expected**: The "Pending" count should update immediately
4. **Expected**: The ticket should show as "Pending" in the ticket list
5. **Expected**: After ~500ms, the data should refresh from the database to ensure consistency

## Affected Components

- `TickIT/src/components/AdminDashboard.jsx` - Main admin dashboard
- All admin dashboards (Hardware, Network, Software) use the same component

## Notes

- **All reassignments result in "Pending" status** - This indicates the ticket is awaiting action from the new assignee
- Support employee dashboards don't have reassignment functionality, so no changes needed there
- The optimistic update ensures immediate feedback, while the database refresh ensures accuracy
- The 500ms delay is a balance between ensuring database propagation and maintaining responsiveness
- Both the backend (`ticket-assignment.service.js`) and frontend (`AdminDashboard.jsx`) are updated to ensure consistency
