# SAP Ticket Assignment Fix

## Issue

Tickets in `solman_tickets` table are not being assigned to the correct user (`software_member1`). Console logs show:

- User: `software_member1`
- 5 tickets exist, but `assigned_to` values are: `['network_employee2', null, null, null, null]`
- No tickets assigned to `software_member1`

## Root Cause

The existing tickets in the database were likely created before the assignment logic was properly implemented, or the assignment failed silently.

## Solution

### 1. Fixed Assignment Logic

Updated `pipeline.service.js` to:

- Use `member.userId` from `getLeastBusyMember()` result (this is the correct field)
- Convert `userId` to string: `String(userId)` (since `assigned_to` is a text field)
- Added detailed logging to track assignment process
- Added verification query after assignment to confirm it was saved

### 2. Enhanced Logging

Added console logs to track:

- What `getLeastBusyMember` returns
- The `userId` being used for assignment
- Verification that `assigned_to` was saved correctly

## Testing

To verify the fix works:

1. **Create a new SAP ticket** via chatbot:

   ```
   "I'm having issues with SAP FICO module"
   ```

2. **Check server logs** for:

   - `👤 Calculating workload and assigning SAP ticket X to team 2 member...`
   - `🔍 getLeastBusyMember returned: { userId: 'software_member1', ... }`
   - `📋 Assigning SAP ticket X to user: software_member1`
   - `✅ SAP ticket X assigned to support employee...`
   - `🔍 Verification - Ticket X assigned_to: software_member1`

3. **Check "My Incidents" page** - the new ticket should appear

4. **Verify in database**:
   ```sql
   SELECT id, title, assigned_to, status
   FROM solman_tickets
   WHERE assigned_to = 'software_member1'
   ORDER BY created_at DESC;
   ```

## Fixing Existing Tickets

If you want to assign existing unassigned tickets:

```sql
-- Find unassigned SAP tickets for Software Team
SELECT id, title, group_assigned_id
FROM solman_tickets
WHERE assigned_to IS NULL
  AND group_assigned_id = 2;

-- Manually assign to software_member1 (if needed)
UPDATE solman_tickets
SET assigned_to = 'software_member1',
    status = 'Processing',
    updated_at = NOW()
WHERE id IN (SELECT id FROM solman_tickets WHERE assigned_to IS NULL AND group_assigned_id = 2);
```

## Key Points

1. ✅ **New SAP tickets** will be automatically assigned to the least busy Software Team member
2. ✅ **Assignment uses `userId`** from `getLeastBusyMember()` result
3. ✅ **`assigned_to` is stored as string** (text field in database)
4. ✅ **Verification logging** confirms assignment was saved
5. ⚠️ **Existing tickets** may need manual assignment if they were created before this fix

