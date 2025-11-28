import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { emailService } from "@/services/email-pipeline.service";
// Note: SMS is only used for ticket resolution, not for conversation messages

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

/**
 * POST /api/conversations/notify
 * Send SMS and email notifications when a conversation message is sent
 *
 * Body:
 * - ticket_id: Ticket ID
 * - ticket_type: 'glpi' or 'sap'
 * - sender_type: 'team' or 'requester'
 * - sender_name: Name of the sender
 * - message: Message content
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { ticket_id, ticket_type, sender_type, sender_name, message } = body;

    if (!ticket_id || !ticket_type || !sender_type || !message) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Determine recipient based on sender type
    // If team sends → notify requester
    // If requester sends → notify assigned team member
    let recipientEmail = null;
    let recipientPhone = null;
    let recipientName = null;
    let ticketTitle = "";

    if (sender_type === "team") {
      // Team sent message → notify ticket requester
      if (ticket_type === "glpi") {
        const { data: ticket, error: ticketError } = await supabase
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

        if (ticketError || !ticket) {
          console.error("Error fetching GLPI ticket:", ticketError);
          return NextResponse.json(
            { error: "Ticket not found" },
            { status: 404 }
          );
        }

        ticketTitle = ticket.name || `Ticket #${ticket_id}`;
        if (ticket.users) {
          recipientEmail = ticket.users.email;
          recipientName = ticket.users.full_name || recipientEmail;
          recipientPhone = ticket.users.phone_number;
        }
      } else if (ticket_type === "sap") {
        const { data: ticket, error: ticketError } = await supabase
          .from("solman_tickets")
          .select("id, title, requester_email, requester_name")
          .eq("id", ticket_id)
          .single();

        if (ticketError || !ticket) {
          console.error("Error fetching SAP ticket:", ticketError);
          return NextResponse.json(
            { error: "Ticket not found" },
            { status: 404 }
          );
        }

        ticketTitle = ticket.title || `Ticket #${ticket_id}`;
        recipientEmail = ticket.requester_email;
        recipientName = ticket.requester_name || recipientEmail;

        // Try to get phone number from users table by email
        if (recipientEmail) {
          const { data: user } = await supabase
            .from("users")
            .select("phone_number")
            .eq("email", recipientEmail)
            .single();
          recipientPhone = user?.phone_number;
        }
      }
    } else if (sender_type === "requester") {
      // Requester sent message → notify assigned team member
      if (ticket_type === "glpi") {
        const { data: ticket, error: ticketError } = await supabase
          .from("ticket_details")
          .select(
            `
            id,
            name,
            _users_id_assign,
            users: _users_id_assign (user_id, email, full_name, phone_number)
          `
          )
          .eq("id", ticket_id)
          .single();

        if (ticketError || !ticket) {
          console.error("Error fetching GLPI ticket:", ticketError);
          return NextResponse.json(
            { error: "Ticket not found" },
            { status: 404 }
          );
        }

        ticketTitle = ticket.name || `Ticket #${ticket_id}`;
        if (ticket.users) {
          recipientEmail = ticket.users.email;
          recipientName = ticket.users.full_name || recipientEmail;
          recipientPhone = ticket.users.phone_number;
        }
      } else if (ticket_type === "sap") {
        const { data: ticket, error: ticketError } = await supabase
          .from("solman_tickets")
          .select("id, title, assigned_to")
          .eq("id", ticket_id)
          .single();

        if (ticketError || !ticket) {
          console.error("Error fetching SAP ticket:", ticketError);
          return NextResponse.json(
            { error: "Ticket not found" },
            { status: 404 }
          );
        }

        ticketTitle = ticket.title || `Ticket #${ticket_id}`;
        const assignedTo = ticket.assigned_to;

        // Try to find user by assigned_to (could be email, user_id, or name)
        if (assignedTo) {
          // Try email first
          let { data: user } = await supabase
            .from("users")
            .select("email, full_name, phone_number")
            .eq("email", assignedTo)
            .single();

          // If not found, try user_id
          if (!user) {
            const result = await supabase
              .from("users")
              .select("email, full_name, phone_number")
              .eq("user_id", assignedTo)
              .single();
            user = result.data;
          }

          if (user) {
            recipientEmail = user.email;
            recipientName = user.full_name || recipientEmail;
            recipientPhone = user.phone_number;
          }
        }
      }
    }

    const results = {
      email: { sent: false, error: null },
    };

    // SMS notifications are no longer sent for conversation messages
    // SMS is only sent when tickets are resolved (handled in update-status API)

    // Send email if email is available and Gmail OAuth is configured
    if (recipientEmail) {
      // Check if Gmail OAuth credentials are configured
      const hasGmailConfig = 
        process.env.GMAIL_CLIENT_ID &&
        process.env.GMAIL_CLIENT_SECRET &&
        process.env.GMAIL_REFRESH_TOKEN;

      if (!hasGmailConfig) {
        results.email = { 
          sent: false, 
          error: "Email service not configured (Gmail OAuth credentials missing)" 
        };
        console.warn(
          `⚠️ Email notification skipped for ${recipientName} (${recipientEmail}) - Gmail OAuth not configured. ` +
          `Set GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, and GMAIL_REFRESH_TOKEN environment variables to enable email.`
        );
      } else {
        try {
          const emailSubject = `New message on ticket #${ticket_id}: ${ticketTitle}`;
          const emailBody = `Dear ${recipientName || "User"},

${sender_name} sent a new message on ticket #${ticket_id}:

"${message}"

Ticket: ${ticketTitle}
View ticket: ${process.env.NEXT_PUBLIC_APP_URL || "https://your-app.com"}/tickets/${ticket_id}

Best regards,
TickIT Support Team`;

          await emailService.sendEmail(recipientEmail, emailSubject, emailBody);
          results.email = { sent: true };
          console.log(
            `📧 Email notification sent to ${recipientName} (${recipientEmail}) for ticket ${ticket_id}`
          );
        } catch (emailError) {
          // Gmail OAuth errors (invalid_grant) mean credentials need to be refreshed
          // Don't fail the entire notification, just log and continue
          const isOAuthError = emailError.message?.includes('invalid_grant') || 
                             emailError.message?.includes('unauthorized') ||
                             emailError.code === 400;
          
          results.email = { 
            sent: false, 
            error: isOAuthError 
              ? "Gmail OAuth token expired or invalid (refresh token needed)" 
              : emailError.message 
          };
          
          if (isOAuthError) {
            console.warn(
              `⚠️ Email notification failed for ${recipientName} (${recipientEmail}) - Gmail OAuth token invalid. ` +
              `Please refresh the Gmail OAuth token. SMS notification still sent if available.`
            );
          } else {
            console.error(`❌ Error sending email notification:`, emailError.message);
          }
        }
      }
    } else {
      results.email = { sent: false, error: "No email address available" };
    }

    // Consider notification successful if email was sent (or if recipient info wasn't available)
    const notificationSuccess = 
      results.email.sent ||
      !recipientEmail; // No recipient info = not an error

    return NextResponse.json({
      success: notificationSuccess,
      recipient: {
        name: recipientName,
        email: recipientEmail,
      },
      results,
      message: notificationSuccess
        ? "Notifications sent successfully"
        : "Notifications attempted but not sent (check recipient contact info and service configuration)",
    });
  } catch (error) {
    console.error("Error in conversation notification:", error);
    return NextResponse.json(
      {
        error: "Failed to send notifications",
        details: error.message,
      },
      { status: 500 }
    );
  }
}

