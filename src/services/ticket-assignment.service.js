import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { workloadCalculator } from "./workload-calculator.service.js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const TICKET_TABLE = "ticket_details";
const ESCALATION_TABLE = "escalation_history";

/**
 * Ticket Assignment Service
 *
 * Handles:
 * - Automatic assignment to team members (AI-based)
 * - Manual reassignment
 * - Escalation tracking
 * - Assignment logging
 */
class TicketAssignmentService {
  /**
   * Assign a ticket to the least busy team member
   * @param {number} ticketId - Ticket ID
   * @param {number} teamId - Team ID (1=Network, 2=Software, 3=Hardware)
   * @returns {Promise<Object>} - Assignment result with member info
   */
  async assignTicketToMember(ticketId, teamId) {
    if (!ticketId || !teamId) {
      throw new Error("Ticket ID and Team ID are required");
    }

    try {
      // Get least busy team member
      const member = await workloadCalculator.getLeastBusyMember(teamId);

      if (!member) {
        console.warn(
          `⚠️ No available employees for team ${teamId}. Ticket ${ticketId} will remain unassigned.`
        );
        // Fallback: assign to team head if they are a support employee (not admin)
        const teamMembers = await workloadCalculator.getTeamMembers(teamId);
        const teamHead = teamMembers.find(
          (m) => m.is_team_head && m.role === "support employee"
        );

        if (teamHead) {
          console.log(
            `📌 Fallback: Assigning ticket ${ticketId} to team head (support employee) ${teamHead.full_name}`
          );
          return await this.assignTicketToSpecificMember(
            ticketId,
            teamHead.user_id,
            "system_assign",
            "No available members, assigned to team head (support employee)"
          );
        }

        // If no support employees available, ticket remains unassigned
        console.error(
          `❌ No available support employees found for team ${teamId}. Ticket ${ticketId} will remain unassigned.`
        );
        throw new Error(
          `No available support employees found for team ${teamId}. Admins are excluded from ticket assignment.`
        );
      }

      // Assign ticket to this member
      // Use userId from member object (set in getLeastBusyMember)
      // This ensures we use the correct user_id for support employees only
      // The _users_id_assign column references users.user_id, not glpi_id
      const userId = member.userId || member.user_id;

      // Double-check: verify this is a support employee, not an admin
      if (member.role !== "support employee") {
        throw new Error(
          `Cannot assign ticket to ${userId} - user is not a support employee (role: ${member.role})`
        );
      }

      console.log(
        `✅ Assigning ticket ${ticketId} to support employee ${member.full_name} (${userId}, workload: ${member.workload})`
      );

      const assignmentResult = await this.assignTicketToSpecificMember(
        ticketId,
        userId,
        "system_assign",
        `Auto-assigned to least busy support employee (workload: ${member.workload})`
      );

      // Add member name to the result
      return {
        ...assignmentResult,
        assignedToName: member.full_name,
        workload: member.workload,
      };
    } catch (error) {
      console.error(
        `Error assigning ticket ${ticketId} to team ${teamId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Assign ticket to a specific user
   * @param {number} ticketId - Ticket ID
   * @param {string} userId - User ID (VARCHAR)
   * @param {string} escalationType - Type: 'system_assign', 'reassign', etc.
   * @param {string} reason - Reason for assignment
   * @param {string} fromUserId - User who initiated (for reassignments)
   * @returns {Promise<Object>} - Assignment result
   */
  async assignTicketToSpecificMember(
    ticketId,
    userId,
    escalationType = "system_assign",
    reason = "",
    fromUserId = null
  ) {
    if (!ticketId || !userId) {
      throw new Error("Ticket ID and User ID are required");
    }

    try {
      // Get current ticket info
      const { data: ticket, error: ticketError } = await supabase
        .from(TICKET_TABLE)
        .select("id, _users_id_assign, _groups_assign_id, status_id")
        .eq("id", ticketId)
        .single();

      if (ticketError || !ticket) {
        throw new Error(
          `Ticket ${ticketId} not found: ${ticketError?.message}`
        );
      }

      const previousAssignee = ticket._users_id_assign;

      // When reassigning a ticket, always set status to "Pending" (status_id: 4)
      // This indicates the ticket is awaiting action from the new assignee
      // For normal assignments (not reassignments), set to "Processing (assigned)" (status_id: 2)
      let newStatusId = 2; // Default: Processing (assigned)
      let newStatusLabel = "Processing (assigned)";

      if (escalationType === "reassign") {
        // All reassignments should be set to "Pending" - ticket is awaiting new assignee's attention
        newStatusId = 4;
        newStatusLabel = "Pending";
        console.log(
          `📋 Ticket ${ticketId} reassigned - setting status to "Pending" (awaiting new assignee)`
        );
      }

      // Update ticket assignment
      const { data: updatedTicket, error: updateError } = await supabase
        .from(TICKET_TABLE)
        .update({
          _users_id_assign: userId,
          status_id: newStatusId,
          status_label: newStatusLabel,
          updated_at: new Date().toISOString(),
        })
        .eq("id", ticketId)
        .select()
        .single();

      if (updateError) {
        throw new Error(`Failed to assign ticket: ${updateError.message}`);
      }

      // Log assignment in escalation_history
      await this.logAssignment(
        ticketId,
        fromUserId || null,
        userId,
        ticket._groups_assign_id || null,
        escalationType,
        reason || `Assigned to user ${userId}`
      );

      console.log(
        `✅ Ticket ${ticketId} assigned to user ${userId}${
          previousAssignee ? ` (reassigned from ${previousAssignee})` : ""
        }`
      );

      return {
        success: true,
        ticketId,
        assignedTo: userId,
        previousAssignee,
        ticket: updatedTicket,
      };
    } catch (error) {
      console.error(
        `Error assigning ticket ${ticketId} to user ${userId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Reassign ticket to another team member
   * @param {number} ticketId - Ticket ID
   * @param {string} fromUserId - Current assignee
   * @param {string} toUserId - New assignee
   * @param {string} reason - Reason for reassignment
   * @returns {Promise<Object>} - Reassignment result
   */
  async reassignTicket(ticketId, fromUserId, toUserId, reason) {
    if (!ticketId || !fromUserId || !toUserId) {
      throw new Error("Ticket ID, from user, and to user are required");
    }

    if (fromUserId === toUserId) {
      throw new Error("Cannot reassign ticket to the same user");
    }

    return await this.assignTicketToSpecificMember(
      ticketId,
      toUserId,
      "reassign",
      reason || "Reassigned by team member",
      fromUserId
    );
  }

  /**
   * Escalate ticket to team head
   * @param {number} ticketId - Ticket ID
   * @param {string} fromUserId - User escalating
   * @param {string} reason - Reason for escalation
   * @returns {Promise<Object>} - Escalation result
   */
  async escalateToTeamHead(ticketId, fromUserId, reason) {
    if (!ticketId || !fromUserId) {
      throw new Error("Ticket ID and user ID are required");
    }

    try {
      // Get ticket's team
      const { data: ticket, error: ticketError } = await supabase
        .from(TICKET_TABLE)
        .select("_groups_assign_id")
        .eq("id", ticketId)
        .single();

      if (ticketError || !ticket) {
        throw new Error(`Ticket ${ticketId} not found`);
      }

      const teamId = ticket._groups_assign_id;
      if (!teamId) {
        throw new Error(`Ticket ${ticketId} has no team assignment`);
      }

      // Get team head
      const { data: teamHead, error: headError } = await supabase
        .from("users")
        .select("user_id, glpi_id, full_name")
        .eq("team_id", teamId)
        .eq("is_team_head", true)
        .maybeSingle();

      if (headError || !teamHead) {
        throw new Error(`No team head found for team ${teamId}`);
      }

      // Assign to team head
      // Always use user_id for assignment (not glpi_id)
      // The _users_id_assign column references users.user_id
      const headUserId = teamHead.user_id;
      return await this.assignTicketToSpecificMember(
        ticketId,
        headUserId,
        "escalate_to_head",
        reason || "Escalated to team head",
        fromUserId
      );
    } catch (error) {
      console.error(`Error escalating ticket ${ticketId}:`, error);
      throw error;
    }
  }

  /**
   * Transfer ticket to different team
   * @param {number} ticketId - Ticket ID
   * @param {number} toTeamId - Target team ID
   * @param {string} fromUserId - User initiating transfer
   * @param {string} reason - Reason for transfer
   * @returns {Promise<Object>} - Transfer result
   */
  async transferToTeam(ticketId, toTeamId, fromUserId, reason) {
    if (!ticketId || !toTeamId) {
      throw new Error("Ticket ID and target team ID are required");
    }

    try {
      // Update ticket's team assignment
      const { data: updatedTicket, error: updateError } = await supabase
        .from(TICKET_TABLE)
        .update({
          _groups_assign_id: toTeamId,
          _users_id_assign: null, // Unassign from current user
          status_id: 1, // Reset to New
          status_label: "New",
          updated_at: new Date().toISOString(),
        })
        .eq("id", ticketId)
        .select()
        .single();

      if (updateError) {
        throw new Error(`Failed to transfer ticket: ${updateError.message}`);
      }

      // Log transfer
      await this.logAssignment(
        ticketId,
        fromUserId,
        null,
        toTeamId,
        "transfer_team",
        reason || `Transferred to team ${toTeamId}`
      );

      // Auto-assign to least busy member of new team
      const assignmentResult = await this.assignTicketToMember(
        ticketId,
        toTeamId
      );

      console.log(
        `✅ Ticket ${ticketId} transferred to team ${toTeamId} and assigned to ${assignmentResult.assignedTo}`
      );

      return {
        success: true,
        ticketId,
        transferredToTeam: toTeamId,
        assignedTo: assignmentResult.assignedTo,
        ticket: updatedTicket,
      };
    } catch (error) {
      console.error(
        `Error transferring ticket ${ticketId} to team ${toTeamId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Log assignment/escalation in escalation_history table
   * @private
   */
  async logAssignment(
    ticketId,
    fromUserId,
    toUserId,
    toTeamId,
    escalationType,
    reason
  ) {
    try {
      const { error } = await supabase.from(ESCALATION_TABLE).insert({
        ticket_id: ticketId,
        from_user_id: fromUserId,
        to_user_id: toUserId,
        to_team_id: toTeamId,
        escalation_type: escalationType,
        reason: reason || "",
      });

      if (error) {
        console.error("Error logging assignment:", error);
        // Don't throw - logging failure shouldn't break assignment
      }
    } catch (error) {
      console.error("Error in logAssignment:", error);
      // Don't throw - logging failure shouldn't break assignment
    }
  }
}

// Export singleton instance
export const ticketAssignment = new TicketAssignmentService();
