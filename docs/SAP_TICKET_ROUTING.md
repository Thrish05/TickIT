# SAP Ticket Routing and Assignment

## Overview

When users raise tickets in the chatbot mentioning SAP/SolMan software issues, the system now:

1. **Detects** SAP-related keywords and issues
2. **Routes** to Software Team (team_id: 2)
3. **Calculates workload** and assigns to the least busy Software Team member
4. **Appears** in the assigned employee's "My Incidents" view

---

## How It Works

### 1. SAP Detection in Chatbot

The AI prompt in `glpi-request-generator.service.js` has been updated to detect SAP-related issues:

**SAP Keywords Detected:**

- "SAP", "SolMan", "Solution Manager"
- "ERP", "ERP systems"
- "SAP FICO", "SAP MM", "SAP SD", "SAP HCM", "SAP BW", "SAP Basis"
- "SAP transaction", "SAP module", "SAP report", "SAP workflow"
- "SAP system", "SAP access", "SAP login", "SAP error", "SAP issue"
- Business software, Enterprise applications

**Routing Logic:**

- All SAP/SolMan issues → **Software Team** (`_groups_id_assign: 2`)

### 2. Team Assignment

When a ticket is created:

1. AI determines it's an SAP issue
2. Sets `_groups_id_assign: 2` (Software Team)
3. Pipeline service calls `ticketAssignment.assignTicketToMember(ticketId, teamId)`
4. Workload calculator finds the least busy Software Team member
5. Ticket is assigned to that member

### 3. My Incidents View

**Support Employee Dashboard** (`SupportEmployeeDashboard.jsx`):

- Shows all tickets assigned to the logged-in support employee
- Query: `.eq("_users_id_assign", userId)`
- Updates in real-time via Supabase subscriptions
- Auto-refreshes every 30 seconds

**Employee Dashboard** (`EmployeeDashboard.jsx`):

- Shows tickets **requested by** the employee (not assigned to)
- Query: `.eq("_users_requester_id", glpiId)`

---

## Flow Diagram

```
User raises ticket in chatbot
    ↓
AI detects SAP keywords
    ↓
Routes to Software Team (_groups_id_assign: 2)
    ↓
Workload calculation finds least busy Software Team member
    ↓
Ticket assigned to that member (_users_id_assign: userId)
    ↓
Ticket appears in assigned employee's "My Incidents"
```

---

## Files Modified

1. **`TickIT/src/services/glpi-request-generator.service.js`**
   - Updated AI prompt to detect SAP keywords
   - Added SAP routing logic to Software Team
   - Added SAP category mapping guidance

---

## Testing

To test SAP ticket routing:

1. **Create SAP Ticket via Chatbot:**

   ```
   "I'm having issues with SAP FICO module. Can't access financial reports."
   ```

2. **Expected Behavior:**

   - ✅ Ticket created with `_groups_id_assign: 2` (Software Team)
   - ✅ Ticket assigned to least busy Software Team member
   - ✅ Ticket appears in assigned employee's "My Incidents"
   - ✅ Chatbot responds with ticket creation confirmation

3. **Verify Assignment:**
   - Check ticket in admin dashboard
   - Verify it's assigned to Software Team
   - Verify it's assigned to a support employee (not admin)
   - Check assigned employee's "My Incidents" view

---

## Category Mapping for SAP Tickets

SAP tickets use these categories based on issue type:

- **SAP Access/Login Issues** → `itilcategories_id: 10` (Application Access/Onboarding)
- **SAP Functionality/Error Issues** → `itilcategories_id: 3` (Software Installation) or `11` (System Integration)
- **SAP Permissions** → `itilcategories_id: 6` (Permissions & Access)

---

## Workload Calculation

The workload calculation for SAP tickets works the same as other tickets:

1. Fetches all active tickets for Software Team members
2. Calculates workload: `sum(baseWeight * priorityWeight)` for each member
3. Priority weights:
   - Very High: 4x
   - High: 3x
   - Medium: 2x
   - Low: 1x
   - Very Low: 0.5x
4. Assigns to member with lowest workload

---

## Notes

- SAP tickets are treated the same as other software tickets
- All existing assignment logic applies (workload calculation, auto-assignment)
- Support employees see assigned tickets in "My Incidents" automatically
- Real-time updates ensure tickets appear immediately after assignment
