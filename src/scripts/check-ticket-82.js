import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkTicket82() {
  console.log("🔍 Checking Ticket #82...\n");

  try {
    // Get ticket details
    const { data: ticket, error: ticketError } = await supabase
      .from("ticket_details")
      .select("*")
      .eq("id", 82)
      .single();

    if (ticketError) {
      console.error("❌ Error fetching ticket:", ticketError);
      return;
    }

    console.log("✅ Ticket Details:");
    console.log(`   - ID: ${ticket.id}`);
    console.log(`   - Name: ${ticket.name}`);
    console.log(`   - Status ID: ${ticket.status_id}`);
    console.log(`   - Created At: ${ticket.created_at}`);
    console.log(`   - Updated At: ${ticket.updated_at || "N/A"}`);
    console.log(
      `   - Assigned User: ${ticket._users_id_assign || "Not assigned"}`
    );
    console.log(
      `   - Category: ${ticket.itilcategory_label || "Uncategorized"}`
    );

    // Get SLA tracking
    const { data: tracking, error: trackingError } = await supabase
      .from("sla_tracking")
      .select("*")
      .eq("ticket_id", 82)
      .single();

    if (trackingError) {
      console.log("⚠️  No SLA tracking found");
    } else {
      console.log("\n✅ SLA Tracking:");
      console.log(`   - Resolution Status: ${tracking.resolution_status}`);
      console.log(`   - Resolution Deadline: ${tracking.resolution_deadline}`);
      console.log(
        `   - Time Remaining: ${tracking.time_remaining_resolution} min`
      );
    }

    // Check for recent reassignment
    const { data: reassignment, error: reassignError } = await supabase
      .from("escalation_history")
      .select("*")
      .eq("ticket_id", 82)
      .eq("escalation_type", "reassign")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (reassignment) {
      console.log("\n✅ Recent Reassignment:");
      console.log(`   - From: ${reassignment.from_user_id}`);
      console.log(`   - To: ${reassignment.to_user_id}`);
      console.log(`   - At: ${reassignment.created_at}`);
      console.log(`   - Reason: ${reassignment.reason}`);
    } else {
      console.log("\n⚠️  No reassignment found");
    }
  } catch (error) {
    console.error("❌ Error:", error);
  }
}

checkTicket82();
