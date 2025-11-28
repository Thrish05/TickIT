import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { slaEngine } from "@/services/sla-engine.service";
import { fast2smsService } from "@/services/fast2sms.service";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

/**
 * POST /api/tickets/update-status
 * Update ticket status (for support team members)
 *
 * Body:
 * - ticket_id: Ticket ID to update
 * - status_id: New status ID (2=Processing, 4=Pending, 5=Solved, 6=Closed)
 * - user_id: User ID of the support team member (must be assigned to ticket)
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { ticket_id, status_id, user_id } = body;

    if (!ticket_id || !status_id || !user_id) {
      return NextResponse.json(
        { error: "ticket_id, status_id, and user_id are required" },
        { status: 400 }
      );
    }

    // Get ticket to verify assignment
    const { data: ticket, error: ticketError } = await supabase
      .from("ticket_details")
      .select("*")
      .eq("id", ticket_id)
      .single();

    if (ticketError || !ticket) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    // Verify user is assigned to this ticket
    if (ticket._users_id_assign !== user_id) {
      // Check if user is admin/team head (they can update any ticket)
      const { data: user } = await supabase
        .from("users")
        .select("role, is_team_head")
        .eq("user_id", user_id)
        .single();

      const userRole = user?.role?.toLowerCase() || "";
      const isAdmin =
        userRole === "admin" ||
        userRole === "super admin" ||
        userRole === "super_admin";

      if (!isAdmin && !user?.is_team_head) {
        return NextResponse.json(
          { error: "You are not assigned to this ticket" },
          { status: 403 }
        );
      }
    }

    // Map status_id to status_label
    const statusLabels = {
      1: "New",
      2: "Processing (assigned)",
      3: "Processing (planned)",
      4: "Pending",
      5: "Solved",
      6: "Closed",
    };

    const status_label = statusLabels[status_id] || "Unknown";

    // Update ticket status
    const { data: updatedTicket, error: updateError } = await supabase
      .from("ticket_details")
      .update({
        status_id: status_id,
        status_label: status_label,
        updated_at: new Date().toISOString(),
      })
      .eq("id", ticket_id)
      .select()
      .single();

    if (updateError) {
      console.error("Error updating ticket status:", updateError);
      return NextResponse.json(
        {
          error: "Failed to update ticket status",
          details: updateError.message,
        },
        { status: 500 }
      );
    }

    // Update SLA tracking - this will mark resolution as met if status is Solved/Closed
    try {
      await slaEngine.processTicketSla(ticket_id);
      console.log(
        `✅ SLA updated for ticket ${ticket_id} with status ${status_id}`
      );
    } catch (slaError) {
      console.error("SLA update error (non-critical):", slaError);
      // Don't fail the update if SLA update fails
    }

    // Send SMS notification to ticket requester when ticket is resolved (status_id = 5)
    if (status_id === 5) {
      try {
        // Get ticket requester information
        const { data: requesterData, error: requesterError } = await supabase
          .from("ticket_details")
          .select(
            `
            id,
            name,
            _users_requester_id,
            users: _users_requester_id (user_id, email, full_name, phone_number)
          `
          )
          .eq("id", ticket_id)
          .single();

        if (!requesterError && requesterData?.users) {
          const requester = requesterData.users;
          const ticketTitle = requesterData.name || `Ticket #${ticket_id}`;

          if (requester.phone_number) {
            // Send SMS to requester
            const smsMessage = `Your ticket "${ticketTitle}" (Ticket #${ticket_id}) has been resolved. Thank you for using our support service.`;
            
            const smsResult = await fast2smsService.sendSMS(
              requester.phone_number,
              smsMessage,
              { route: "q" } // Quick transactional route
            );

            if (smsResult.success) {
              console.log(
                `📱 Resolution SMS sent to requester ${requester.full_name || requester.email} (${requester.phone_number}) for ticket ${ticket_id}`
              );
            } else {
              console.error(
                `❌ Failed to send resolution SMS: ${smsResult.error}`
              );
            }
          } else {
            console.warn(
              `⚠️ Skipping resolution SMS - requester has no phone number for ticket ${ticket_id}`
            );
          }
        }
      } catch (smsError) {
        // Don't fail the ticket resolution if SMS fails
        console.error(
          `❌ Error sending resolution SMS (non-critical):`,
          smsError.message
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: "Ticket status updated successfully",
      ticket: updatedTicket,
    });
  } catch (error) {
    console.error("Error updating ticket status:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update ticket status" },
      { status: 500 }
    );
  }
}
