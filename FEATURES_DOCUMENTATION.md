# Feature Documentation - File Comparison Guide

This document lists all features present in each file to help prevent merge conflicts when collaborating.

---

## 📄 `src/components/AdminDashboard.jsx`

### **Core Features:**

1. **Dashboard Overview**

   - Multi-tab interface (Dashboard, Tickets, Teams & Agents, Knowledge Base, Settings)
   - Welcome message with user name
   - Status breakdown cards
   - Real-time statistics

2. **Ticket Management**

   - Fetches tickets from both `ticket_details` and `solman_tickets` tables
   - Merges and normalizes tickets from multiple sources
   - Client-side filtering (30 days default, then filters by time range)
   - Ticket detail overlay with `EnhancedTicketDetail` component

3. **Filtering & Search**

   - Status filter (all, new, processing, pending, solved, closed)
   - Category filter
   - Source filter (all, GLPI, email, chat, solman)
   - Search by: ticket name, ID, content, priority, status, category, requester
   - Time range filter for stats (24h, 7days, 30days, all)
   - Separate time range filter for charts

4. **Statistics & Analytics**

   - Total tickets count
   - New, Pending, Assigned, Planned, Resolved, Closed tickets
   - Active vs Completed tickets
   - Resolution rate percentage
   - Average ticket age (hours)
   - Average resolution time (hours)
   - High priority tickets count
   - Tickets created today
   - Priority breakdown (Very High, High, Medium, Low, Very Low)
   - Line chart (ticket creation trends over time)
   - Doughnut chart (status distribution)
   - Bar chart (status breakdown)

5. **SLA Tracking**

   - `fetchSlaTrackingData` function - fetches SLA tracking data in batches
   - Tracks: response_deadline, response_status, responded_at, resolution_deadline, resolution_status, resolved_at
   - `fetchBreachAlerts` function - fetches breach alerts
   - `isResolutionSlaNotMet` function - checks if resolution SLA is breached
   - Auto-refreshes SLA data every 30 seconds
   - Shows reassign button only when resolution SLA is breached

6. **Ticket Reassignment**

   - Reassign button for tickets with breached SLA
   - Only shows for non-solved/closed tickets
   - Tracks reassignment status to prevent duplicate reassignments
   - `ReassignModal` component integration
   - Success message display after reassignment

7. **Team Management**

   - Loads team members from same group_id
   - Fetches group information
   - Excludes logged-in admin from team member list
   - Displays team members in Teams & Agents tab

8. **Ticket Display**

   - Desktop table view (hidden on mobile)
   - Mobile card view (visible on mobile)
   - Responsive design
   - Click to view ticket details
   - Status badges with color coding
   - Priority badges with color coding
   - Category badges

9. **PDF Export**

   - Export tickets to PDF functionality
   - Transforms ticket data for PDF format

10. **Real-time Updates**

    - Auto-refresh every 30 seconds
    - Real-time subscriptions to ticket changes
    - Updates when tickets are modified

11. **User Management**

    - User authentication check
    - Role-based access control
    - Team-based filtering
    - Group-based filtering

12. **UI Components**
    - Sidebar navigation (collapsible on mobile)
    - StatCard component with icons, trends, progress bars
    - Notification bell
    - Loading states
    - Empty states

---

## 📄 `src/components/SupportEmployeeDashboard.jsx`

### **Core Features:**

1. **Ticket Assignment View**

   - Shows only tickets assigned to the logged-in support employee
   - Fetches from both `ticket_details` and `solman_tickets` tables
   - Merges tickets from both sources
   - Normalizes Solman tickets to match GLPI structure

2. **Ticket Filtering**

   - Status filter (all, new, processing, pending, solved, closed)
   - Source filter (all, chat, email, GLPI)
   - Date range filter (all, 24h, 7days, 30days)
   - Search functionality

3. **Ticket Display**

   - Desktop table view
   - Mobile card view
   - Status badges
   - Priority badges
   - Category badges
   - Click to view ticket details

4. **Real-time Updates**

   - Auto-refresh every 30 seconds
   - Real-time subscriptions to ticket changes
   - Listens for ticket assignments/unassignments

5. **Ticket Fetching**

   - `fetchTickets` function with `useCallback` (dependencies: `[user, supabase]`)
   - Fetches tickets assigned by user_id, email, or username
   - Sorts by created_at (most recent first)
   - Handles errors gracefully

6. **User Authentication**

   - Checks if user is support employee
   - Redirects to login if not authenticated
   - Client-side only operations (mounted state)

7. **Ticket Detail View**

   - `EnhancedTicketDetail` component integration
   - Overlay modal for ticket details
   - Close overlay functionality

8. **UI Components**
   - Notification bell
   - Refresh button
   - Loading states
   - Empty states
   - Search bar

---

## 📄 `src/components/tickets/EnhancedTicketDetail.jsx`

### **Core Features:**

1. **Ticket Display**

   - Full ticket detail overlay/modal
   - Responsive design (mobile and desktop)
   - Glassmorphism UI design
   - Animated transitions (framer-motion)

2. **Ticket Information Display**

   - Ticket ID, Name/Title
   - Status badge with color coding
   - Priority badge with color coding
   - Category display
   - Source indicator (GLPI, Solman, etc.)
   - Requester information
   - Created/Updated timestamps
   - Timeline/Activity section

3. **Ticket Resolution**

   - `canUserResolveTicket` helper function
     - Admins/super admins can resolve any ticket
     - Support employees can resolve tickets assigned to them
   - "Resolve Ticket" button (only shows if user can resolve and ticket not resolved)
   - `ResolutionFormModal` integration
   - Resolution notes handling

4. **Knowledge Base Integration**

   - `CreateKBFromTicketModal` integration
   - Option to create KB article from resolved ticket
   - `handleCreateKB` function
   - `handleKBSuccess` callback

5. **SLA Status Display**

   - `SlaStatusCard` component integration
   - Shows SLA tracking information

6. **Ticket Status Management**

   - Local ticket status state
   - Updates status when resolved
   - Handles status changes from parent

7. **Content Display**

   - Markdown rendering for ticket description
   - ReactMarkdown component
   - Multiple field fallbacks (description, content, content_text, body, name, title)

8. **Modal Management**

   - Resolution modal state
   - KB modal state
   - Modal open/close handlers
   - Effect to open KB modal when kbTicket is set

9. **Helper Functions**

   - `getStatusBadgeClass` - returns CSS classes for status badges
   - `getPriorityBadgeClass` - returns CSS classes for priority badges
   - `formatDate` - formats date strings
   - `InfoRow` component - displays label-value pairs

10. **User Permission Checks**

    - Uses `getUser()` from auth
    - Checks user role and assignment
    - Conditional button rendering based on permissions

11. **Ticket Source Handling**

    - Supports GLPI tickets
    - Supports Solman tickets
    - Source prop passed to modals

12. **Callbacks**
    - `onTicketUpdated` - callback when ticket is updated
    - `onClose` - callback to close the detail view

---

## 🔑 **Key Functions & State Variables**

### **AdminDashboard.jsx:**

- **State:** `sidebarOpen`, `activeTab`, `filterStatus`, `filterCategory`, `filterSource`, `searchTerm`, `timeRange`, `chartTimeRange`, `loading`, `allTickets`, `selectedTicket`, `teamMembers`, `groupInfo`, `reassignModalOpen`, `ticketToReassign`, `slaTrackingMap`, `breachAlertsMap`, `reassignSuccessMessage`, `reassignmentMap`
- **Functions:** `fetchSlaTrackingData`, `fetchTickets`, `fetchBreachAlerts`, `isResolutionSlaNotMet`, `handleTicketClick`, `handleReassignClick`, `handleReassignSuccess`, `normalizeSolmanTicket`, `filterTicketsByTimeRange`, `getFilteredTickets`, `exportToPDF`
- **Refs:** `lastLoadedUserRef`, `lastLoadedTeamRef`, `lastTicketsKeyRef`, `isFetchingRef`, `filteredTicketsKeyRef`

### **SupportEmployeeDashboard.jsx:**

- **State:** `user`, `myTickets`, `loading`, `searchTerm`, `filterStatus`, `filterSource`, `filterDateRange`, `selectedTicket`, `mounted`, `refreshing`
- **Functions:** `fetchTickets` (useCallback with `[user, supabase]` dependencies)
- **Effects:** User authentication check, auto-refresh, real-time subscriptions

### **EnhancedTicketDetail.jsx:**

- **State:** `showResolutionModal`, `showKBModal`, `kbTicket`, `localTicketStatus`
- **Functions:** `canUserResolveTicket`, `handleResolveClick`, `handleResolutionSuccess`, `handleCreateKB`, `handleKBSuccess`
- **Helper Functions:** `getStatusBadgeClass`, `getPriorityBadgeClass`, `formatDate`, `InfoRow`
- **Imports:** `useState`, `useEffect` from React, `CheckCircle` from lucide-react, `getUser` from auth, `ResolutionFormModal`, `CreateKBFromTicketModal`

---

## ⚠️ **Potential Conflict Areas**

1. **AdminDashboard.jsx:**

   - `fetchSlaTrackingData` function (lines ~140-196) - Make sure only one definition exists
   - `fetchTickets` function - Large function, changes here might conflict
   - `isResolutionSlaNotMet` function - SLA logic changes
   - Filter functions - Multiple filtering functions
   - Stats calculations - Complex useMemo hooks

2. **SupportEmployeeDashboard.jsx:**

   - `fetchTickets` useCallback - Make sure dependency array is `[user, supabase]`
   - Ticket normalization logic - Solman ticket mapping
   - Real-time subscription setup

3. **EnhancedTicketDetail.jsx:**
   - `canUserResolveTicket` function - Permission logic
   - Modal state management - Multiple modals
   - Resolution handling - Multiple callbacks

---

## 📝 **Notes for Collaboration**

- All three files use `useCallback` and `useMemo` for optimization
- All files fetch from Supabase
- All files handle both GLPI and Solman tickets
- All files have responsive mobile/desktop views
- All files use framer-motion for animations
- All files have loading and error states
