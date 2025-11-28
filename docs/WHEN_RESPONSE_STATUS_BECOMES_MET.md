# When Does Response Status Become "MET"?

## Quick Answer

Response status becomes **"MET"** when:

1. ✅ Ticket is **assigned** (`_users_id_assign` is not null) **OR** ticket status is **Processing+** (`status_id >= 2`)
2. ✅ **AND** this happens **BEFORE** the response deadline

## Detailed Explanation

### Detection Logic

The system checks for response in this order:

#### Condition 1: Ticket Assignment

```javascript
const isAssigned = ticket._users_id_assign && ticket._users_id_assign !== null;
```

**If ticket is assigned** → System considers it "responded to"

#### Condition 2: Ticket Status

```javascript
const status = ticket.status_id || ticket.status;
// Status >= 2 means: Processing, Planned, Pending, etc.
```

**If `status_id >= 2`** → System considers it "responded to"

### Status Values

| Status ID | Status Name | Counts as Response? |
| --------- | ----------- | ------------------- |
| 1         | New         | ❌ No               |
| 2         | Processing  | ✅ Yes              |
| 3         | Pending     | ✅ Yes              |
| 4         | Planned     | ✅ Yes              |
| 5         | Solved      | ✅ Yes              |
| 6         | Closed      | ✅ Yes              |

### When Status Changes to "MET"

```javascript
// Normal flow (not recently reassigned)
if (!respondedAt && (isAssigned || status >= 2)) {
  // Ticket is claimed/assigned OR status is Processing+ (responded)
  respondedAt = now;
  responseStatus =
    responseDeadline && now <= responseDeadline
      ? "met" // ✅ Response happened BEFORE deadline
      : "breached"; // ❌ Response happened AFTER deadline
}
```

**Key Points:**

- Response is detected when ticket is **assigned** OR status becomes **Processing+**
- `responded_at` timestamp is set to current time
- Status becomes **"MET"** only if response happened **before** the deadline
- Status becomes **"BREACHED"** if response happened **after** the deadline

## Real-World Examples

### Example 1: Response Before Deadline ✅

```
10:00 AM - Ticket created
         ├─ Response deadline: 10:30 AM (30 min SLA)
         └─ Status: "pending"

10:15 AM - Support assigns ticket to themselves
         ├─ isAssigned = true
         ├─ responded_at = 10:15 AM
         ├─ now (10:15) <= deadline (10:30) ✅
         └─ response_status = "MET" ✅
```

### Example 2: Response After Deadline ❌

```
10:00 AM - Ticket created
         ├─ Response deadline: 10:30 AM (30 min SLA)
         └─ Status: "pending"

10:45 AM - Support assigns ticket (15 minutes LATE)
         ├─ isAssigned = true
         ├─ responded_at = 10:45 AM
         ├─ now (10:45) > deadline (10:30) ❌
         └─ response_status = "BREACHED" ❌
```

### Example 3: Status Change (No Assignment)

```
10:00 AM - Ticket created
         ├─ Response deadline: 10:30 AM
         └─ Status: "New" (status_id = 1)

10:20 AM - Admin changes status to "Processing"
         ├─ status_id = 2 (>= 2) ✅
         ├─ responded_at = 10:20 AM
         ├─ now (10:20) <= deadline (10:30) ✅
         └─ response_status = "MET" ✅
```

### Example 4: Deadline Passes Without Response

```
10:00 AM - Ticket created
         ├─ Response deadline: 10:30 AM
         └─ Status: "pending"

10:30 AM - Deadline passes, no response yet
         ├─ responded_at = null
         ├─ now (10:30) > deadline (10:30) ❌
         └─ response_status = "BREACHED" ❌

10:45 AM - Support finally assigns ticket
         ├─ isAssigned = true
         ├─ responded_at = 10:45 AM
         ├─ responded_at (10:45) > deadline (10:30) ❌
         └─ response_status = "BREACHED" (stays breached)
```

## When Does This Check Happen?

### Automatic Checks

1. **Cron Job**: Every 15 minutes (`/api/sla/cron`)

   - Processes all active tickets
   - Updates SLA status for each ticket

2. **Real-time Updates**: When viewing ticket details
   - UI refreshes SLA status every 30 seconds
   - Calls `/api/sla/process?ticket_id=X`

### Manual Triggers

You can manually trigger SLA processing:

```bash
# Process single ticket
POST /api/sla/process
Body: { "ticket_id": 123 }

# Process all tickets
POST /api/sla/cron
```

## Special Cases

### Case 1: Ticket Reassignment

When a ticket is reassigned:

1. **If response was NOT met before reassignment**:

   - Response deadline is **reset** to new deadline
   - `responded_at` is cleared
   - Status goes back to **"pending"**
   - New assignee gets fresh deadline

2. **If response was already MET**:
   - Status stays **"MET"**
   - No reset happens

### Case 2: Multiple Status Changes

If ticket status changes multiple times:

- **First time** status becomes >= 2 → Sets `responded_at` and checks deadline
- **Subsequent changes** → `responded_at` already set, so status doesn't change again
- Status is **permanent** once set (MET or BREACHED)

### Case 3: Business Hours

Response deadline is calculated in **business hours only**:

- If ticket created at 4:55 PM (5 PM deadline)
- Deadline extends to next business day
- Response must happen within business hours

## Code Reference

**File**: `src/services/sla-engine.service.js`

**Lines**: 541-581

```javascript
// Update response status
const isAssigned = ticket._users_id_assign && ticket._users_id_assign !== null;

if (!respondedAt && (isAssigned || status >= 2)) {
  // Ticket is claimed/assigned OR status is Processing+ (responded)
  respondedAt = isAssigned && !respondedAt ? now : respondedAt || now;
  responseStatus =
    responseDeadline && now <= responseDeadline ? "met" : "breached";
} else if (!respondedAt && responseDeadline && now > responseDeadline) {
  responseStatus = "breached";
} else if (respondedAt && responseStatus === "pending") {
  responseStatus =
    responseDeadline && respondedAt <= responseDeadline ? "met" : "breached";
}
```

## Summary

| Condition                           | Response Status |
| ----------------------------------- | --------------- |
| Ticket assigned **BEFORE** deadline | ✅ **MET**      |
| Status >= 2 **BEFORE** deadline     | ✅ **MET**      |
| Ticket assigned **AFTER** deadline  | ❌ **BREACHED** |
| Status >= 2 **AFTER** deadline      | ❌ **BREACHED** |
| Deadline passed, no response        | ❌ **BREACHED** |
| Ticket not assigned AND status < 2  | ⏳ **PENDING**  |

## Testing

To test response status:

1. **Create a test ticket**:

   ```bash
   node src/scripts/create-test-ticket.js
   ```

2. **Check initial status**:

   - Should be "pending"
   - `responded_at` should be null

3. **Assign ticket or change status to Processing**:

   - Wait for next cron run (15 min) OR
   - Manually trigger: `POST /api/sla/process`

4. **Check status**:
   - If before deadline: Should be "MET"
   - If after deadline: Should be "BREACHED"
