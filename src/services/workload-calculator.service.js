import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const TICKET_TABLE = "ticket_details";
const USER_TABLE = "users";

/**
 * Workload Calculator Service
 *
 * Calculates workload for team members based on:
 * - Active tickets (Processing, Planned, Pending)
 * - Ticket priority (high priority = more workload)
 * - Availability status
 *
 * Used by AI assignment to find least-busy team member
 */
class WorkloadCalculatorService {
  /**
   * Calculate workload score for a specific user
   * @param {string} userId - User ID (VARCHAR)
   * @returns {Promise<number>} - Workload score (higher = more busy)
   */
  async calculateMemberWorkload(userId) {
    if (!userId) {
      throw new Error("User ID is required");
    }

    try {
      // Get all active tickets from ticket_details table
      // Active statuses: 2=Processing, 3=Planned, 4=Pending
      const { data: activeTickets, error: ticketDetailsError } = await supabase
        .from(TICKET_TABLE)
        .select("id, priority_id, status_id")
        .eq("_users_id_assign", userId)
        .in("status_id", [2, 3, 4]); // Processing, Planned, Pending

      if (ticketDetailsError) {
        console.error(
          "Error fetching tickets from ticket_details:",
          ticketDetailsError
        );
      }

      // Get all active tickets from solman_tickets table (SAP tickets)
      // Active statuses: "Processing", "Planned", "Pending", "Processing (assigned)", "New" (if assigned)
      const { data: solmanTickets, error: solmanError } = await supabase
        .from("solman_tickets")
        .select("id, priority, status")
        .eq("assigned_to", userId) // assigned_to is text field
        .in("status", [
          "Processing",
          "Planned",
          "Pending",
          "Processing (assigned)",
          "New",
        ])
        .not("status", "is", null); // Exclude null statuses

      if (solmanError) {
        console.error(
          "Error fetching tickets from solman_tickets:",
          solmanError
        );
      }

      // Combine tickets from both sources
      const allActiveTickets = [];

      // Add regular tickets from ticket_details
      if (activeTickets) {
        activeTickets.forEach((ticket) => {
          allActiveTickets.push({
            priority_id: ticket.priority_id || 3, // Default to medium
            source: "ticket_details",
          });
        });
      }

      // Add SAP tickets from solman_tickets and map priority text to numeric
      if (solmanTickets) {
        solmanTickets.forEach((ticket) => {
          // Map priority text to numeric priority_id
          // This matches the PRIORITY_LABELS mapping from ticket_details:
          // 1=Very Low, 2=Low, 3=Medium, 4=High, 5=Very High, 6=Major
          const priorityMap = {
            "Very Low": 1,
            Low: 2,
            Medium: 3,
            High: 4,
            "Very High": 5,
            Major: 6,
            Critical: 6, // Also handle "Critical" if it exists (legacy or alternative naming)
          };
          const priorityId = priorityMap[ticket.priority] || 3; // Default to medium

          allActiveTickets.push({
            priority_id: priorityId,
            source: "solman_tickets",
          });
        });
      }

      if (allActiveTickets.length === 0) {
        return 0; // No active tickets = no workload
      }

      // Calculate workload score
      // Formula: base tickets + priority weight
      let workload = 0;

      allActiveTickets.forEach((ticket) => {
        const baseWeight = 1; // Base weight per ticket
        const priorityWeight = this.getPriorityWeight(ticket.priority_id || 3); // Default to medium
        workload += baseWeight * priorityWeight;
      });

      console.log(
        `📊 Workload for ${userId}: ${workload} (${
          activeTickets?.length || 0
        } from ticket_details, ${
          solmanTickets?.length || 0
        } from solman_tickets)`
      );

      return workload;
    } catch (error) {
      console.error(`Error calculating workload for user ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Get priority weight multiplier
   * Higher priority = more workload weight
   * @param {number} priorityId - Priority ID (1-6)
   * @returns {number} - Weight multiplier
   */
  getPriorityWeight(priorityId) {
    const weights = {
      1: 0.5, // Very low
      2: 0.75, // Low
      3: 1.0, // Medium (default)
      4: 1.5, // High
      5: 2.0, // Very high
      6: 3.0, // Major
    };

    return weights[priorityId] || 1.0;
  }

  /**
   * Get all active team members for a team
   * Only returns employees (not admins) - admins should not be assigned tickets
   * @param {number} teamId - Team ID (1=Network, 2=Software, 3=Hardware)
   * @returns {Promise<Array>} - Array of team members with their data (only employees)
   */
  async getTeamMembers(teamId) {
    if (!teamId) {
      throw new Error("Team ID is required");
    }

    try {
      const { data: members, error } = await supabase
        .from(USER_TABLE)
        .select(
          "user_id, full_name, email, team_id, is_available, is_team_head, glpi_id, role"
        )
        .eq("team_id", teamId)
        .eq("is_available", true) // Only available members
        .eq("role", "support employee") // Only support employees - exclude admins
        .order("is_team_head", { ascending: false }); // Team heads first

      if (error) {
        console.error("Error fetching team members:", error);
        throw error;
      }

      console.log(
        `Found ${
          members?.length || 0
        } available support employees (excluding admins) for team ${teamId}`
      );
      return members || [];
    } catch (error) {
      console.error(`Error getting team members for team ${teamId}:`, error);
      throw error;
    }
  }

  /**
   * Get the least busy team member for a team
   * @param {number} teamId - Team ID
   * @returns {Promise<Object|null>} - Member object with lowest workload, or null if no members
   */
  async getLeastBusyMember(teamId) {
    try {
      // Get all available team members
      const members = await this.getTeamMembers(teamId);

      if (!members || members.length === 0) {
        console.warn(`No available members found for team ${teamId}`);
        return null;
      }

      // Calculate workload for each member (only support employees, admins excluded)
      // Note: members are already filtered by role='support employee' in getTeamMembers
      const membersWithWorkload = await Promise.all(
        members.map(async (member) => {
          // Double-check: skip if not a support employee
          if (member.role !== "support employee") {
            console.warn(
              `Skipping ${member.user_id} - not a support employee (role: ${member.role})`
            );
            return null;
          }

          // Always use user_id for assignment (not glpi_id)
          // The _users_id_assign column references users.user_id
          const userId = member.user_id;
          const workload = await this.calculateMemberWorkload(userId);
          return {
            ...member,
            workload,
            userId, // Use this for assignment - this is user_id
          };
        })
      );

      // Filter out null values (non-support employees)
      const validMembers = membersWithWorkload.filter((m) => m !== null);

      if (validMembers.length === 0) {
        console.warn(`No valid support employees found for team ${teamId}`);
        return null;
      }

      // Sort by workload (ascending) - least busy first
      validMembers.sort((a, b) => {
        // If workloads are equal, prefer non-team-heads (distribute work)
        if (a.workload === b.workload) {
          return a.is_team_head ? 1 : -1;
        }
        return a.workload - b.workload;
      });

      const leastBusy = validMembers[0];
      console.log(
        `✅ Least busy member for team ${teamId}: ${leastBusy.full_name} (workload: ${leastBusy.workload})`
      );

      return leastBusy;
    } catch (error) {
      console.error(
        `Error getting least busy member for team ${teamId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Get workload statistics for a team
   * @param {number} teamId - Team ID
   * @returns {Promise<Object>} - Team workload stats
   */
  async getTeamWorkloadStats(teamId) {
    try {
      const members = await this.getTeamMembers(teamId);

      if (!members || members.length === 0) {
        return {
          totalMembers: 0,
          availableMembers: 0,
          totalWorkload: 0,
          averageWorkload: 0,
          members: [],
        };
      }

      const membersWithWorkload = await Promise.all(
        members
          .filter((member) => member.role === "support employee") // Only support employees for workload stats
          .map(async (member) => {
            // Always use user_id for workload calculation (not glpi_id)
            const userId = member.user_id;
            const workload = await this.calculateMemberWorkload(userId);
            return {
              ...member,
              workload,
            };
          })
      );

      const totalWorkload = membersWithWorkload.reduce(
        (sum, member) => sum + member.workload,
        0
      );
      const averageWorkload =
        membersWithWorkload.length > 0
          ? totalWorkload / membersWithWorkload.length
          : 0;

      return {
        totalMembers: members.length,
        availableMembers: members.filter((m) => m.is_available).length,
        totalWorkload,
        averageWorkload: Math.round(averageWorkload * 100) / 100,
        members: membersWithWorkload,
      };
    } catch (error) {
      console.error(
        `Error getting team workload stats for team ${teamId}:`,
        error
      );
      throw error;
    }
  }
}

// Export singleton instance
export const workloadCalculator = new WorkloadCalculatorService();
