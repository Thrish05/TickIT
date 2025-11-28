# Ticket Creation Flow in Chatbot

## Overview

When a user creates a ticket via the chatbot, the system automatically:

1. Detects the appropriate team (Hardware/Network/Software)
2. Calculates workload for team members
3. Assigns to the least busy member
4. Returns a confirmation message in chat

## Step-by-Step Flow

### 1. User Request in Chatbot

User sends a message like:

- "My printer is not working"
- "I can't connect to VPN"
- "I need software installed"

### 2. Knowledge Base Check (First)

- System searches knowledge base for relevant articles
- If articles found with relevance ≥ 50%: Show articles, **prevent ticket creation**
- If no articles found: Proceed to ticket creation

### 3. Team Detection

The AI analyzes the request and determines:

- **Category** (`itilcategories_id`): Based on content
- **Team** (`_groups_id_assign`): Mapped from category

#### Category to Team Mapping:

| Category                      | Category ID | Team          | Team ID |
| ----------------------------- | ----------- | ------------- | ------- |
| VPN Access                    | 1           | Network Team  | 1       |
| Network Issues                | 2           | Network Team  | 1       |
| Software Installation         | 3           | Software Team | 2       |
| Hardware Repair               | 4           | Hardware Team | 3       |
| Phone/Telecom                 | 5           | Network Team  | 1       |
| Permissions & Access          | 6           | Software Team | 2       |
| Database Issues               | 7           | Software Team | 2       |
| Server Issues                 | 8           | Network Team  | 1       |
| Security Incidents            | 9           | Software Team | 2       |
| Application Access/Onboarding | 10          | Software Team | 2       |
| System Integration            | 11          | Software Team | 2       |
| General IT                    | 12          | Software Team | 2       |

### 4. Workload Calculation

For each available team member:

- Count active tickets (Status: Processing, Planned, Pending)
- Calculate workload: `Σ (Base Weight × Priority Weight)`
- Base Weight = 1 per ticket
- Priority Weights:
  - Priority 1 (Very Low): 0.5x
  - Priority 2 (Low): 0.75x
  - Priority 3 (Medium): 1.0x
  - Priority 4 (High): 1.5x
  - Priority 5 (Very High): 2.0x
  - Priority 6 (Major): 3.0x

### 5. Assignment

- Select team member with **lowest workload**
- If workloads are equal, prefer non-team-heads (distribute work)
- Assign ticket to selected member
- Update ticket status to "Processing (assigned)"

### 6. Chat Response

If ticket created successfully (and no KB articles found):

```
## ✅ Ticket Created Successfully

Your support ticket has been created:

**Ticket ID:** #[ID]
**Status:** New
**Assigned To:** [Name] (automatically assigned based on workload)

### What Happens Next?
1. You'll receive a confirmation email within 5 minutes
2. Support team member [Name] has been automatically assigned
3. You'll get your first update within 2 business hours
```

## Example Scenarios

### Scenario 1: Hardware Issue

**User:** "My laptop screen is broken"

1. KB Check: No relevant articles found
2. AI Analysis:
   - Category: Hardware Repair (ID: 4)
   - Team: Hardware Team (ID: 3)
3. Workload Calculation:
   - hardware_employee1: 2 tickets (workload: 2.5)
   - hardware_employee2: 1 ticket (workload: 1.0)
4. Assignment: hardware_employee2 (lowest workload)
5. Response: Ticket #X created, assigned to Hardware Support 2

### Scenario 2: Network Issue

**User:** "Can't connect to WiFi"

1. KB Check: No relevant articles found
2. AI Analysis:
   - Category: Network Issues (ID: 2)
   - Team: Network Team (ID: 1)
3. Workload Calculation:
   - network_employee1: 3 tickets (workload: 4.5)
   - network_employee2: 1 ticket (workload: 1.5)
4. Assignment: network_employee2 (lowest workload)
5. Response: Ticket #Y created, assigned to Network Support 2

### Scenario 3: KB Article Found

**User:** "How do I reset my password?"

1. KB Check: Found article "Password Reset Guide" (relevance: 85%)
2. **Ticket creation prevented**
3. Response: Shows KB article instead

## Support Employees

### Hardware Team (Team ID: 3)

- hardware_employee1 (Hardware Support 1)
- hardware_employee2 (Hardware Support 2)

### Network Team (Team ID: 1)

- network_employee1 (Network Support 1)
- network_employee2 (Network Support 2)

### Software Team (Team ID: 2)

- software_member1 (existing)
- (Add more as needed)

## Notes

- Only **support employees** are considered for assignment (admins excluded)
- Only **available** members are considered (`is_available = true`)
- Tickets are assigned immediately upon creation
- SLA tracking is initialized automatically
- Response is sent in chat only if ticket was created (not if KB articles were shown)
