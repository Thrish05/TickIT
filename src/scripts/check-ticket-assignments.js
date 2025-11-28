import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkTicketAssignments() {
  console.log("🔍 Checking ticket assignments...\n");

  try {
    // Get all tickets with assignments
    const { data: tickets, error } = await supabase
      .from("ticket_details")
      .select("id, name, _users_id_assign, status_id, created_at")
      .not("_users_id_assign", "is", null)
      .order("id", { ascending: false })
      .limit(20);

    if (error) {
      console.error("❌ Error:", error);
      return;
    }

    console.log(`📋 Found ${tickets.length} assigned tickets:\n`);

    for (const ticket of tickets) {
      // Get assignee info
      const { data: assignee, error: assigneeError } = await supabase
        .from("users")
        .select("user_id, full_name, role, team_id")
        .eq("user_id", ticket._users_id_assign)
        .maybeSingle();

      const assigneeInfo = assignee
        ? `${assignee.full_name} (${assignee.role}, Team: ${
            assignee.team_id || "N/A"
          })`
        : `Unknown (${ticket._users_id_assign})`;

      const isAdmin =
        assignee?.role?.toLowerCase() === "admin" ||
        assignee?.role?.toLowerCase() === "super admin";

      console.log(`Ticket #${ticket.id}: ${ticket.name?.substring(0, 50)}...`);
      console.log(`   Assigned to: ${assigneeInfo}`);
      if (isAdmin) {
        console.log(
          `   ⚠️  WARNING: Ticket assigned to ADMIN (should be support employee)`
        );
      }
      console.log();
    }

    // Check for tickets assigned to admins
    const { data: adminTickets, error: adminError } = await supabase
      .from("ticket_details")
      .select("id, _users_id_assign")
      .not("_users_id_assign", "is", null);

    if (!adminError && adminTickets) {
      const adminUserIds = [];
      for (const ticket of adminTickets) {
        const { data: user } = await supabase
          .from("users")
          .select("user_id, role")
          .eq("user_id", ticket._users_id_assign)
          .maybeSingle();

        if (
          user &&
          (user.role?.toLowerCase() === "admin" ||
            user.role?.toLowerCase() === "super admin")
        ) {
          adminUserIds.push(ticket.id);
        }
      }

      if (adminUserIds.length > 0) {
        console.log(
          `\n⚠️  Found ${
            adminUserIds.length
          } tickets assigned to admins: ${adminUserIds.join(", ")}`
        );
        console.log("   These should be reassigned to support employees.");
      } else {
        console.log("\n✅ No tickets assigned to admins (correct behavior)");
      }
    }
  } catch (error) {
    console.error("❌ Error:", error);
  }
}

checkTicketAssignments();
