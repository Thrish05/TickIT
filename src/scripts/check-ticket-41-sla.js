import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkTicket41SLA() {
  console.log("🔍 Checking SLA tracking for Ticket #41...\n");

  try {
    // Check SLA tracking
    const { data: tracking, error: trackingError } = await supabase
      .from("sla_tracking")
      .select("*")
      .eq("ticket_id", 41)
      .single();

    if (trackingError) {
      console.error("❌ Error fetching SLA tracking:", trackingError);
      return;
    }

    if (!tracking) {
      console.log("⚠️  No SLA tracking found for ticket #41");
      return;
    }

    console.log("✅ SLA Tracking Data:");
    console.log(`   - Response Status: ${tracking.response_status}`);
    console.log(`   - Resolution Status: ${tracking.resolution_status}`);
    console.log(`   - Response Deadline: ${tracking.response_deadline}`);
    console.log(`   - Resolution Deadline: ${tracking.resolution_deadline}`);
    console.log(
      `   - Time Remaining (Response): ${tracking.time_remaining_response} min`
    );
    console.log(
      `   - Time Remaining (Resolution): ${tracking.time_remaining_resolution} min`
    );

    // Check ticket details
    const { data: ticket, error: ticketError } = await supabase
      .from("ticket_details")
      .select("id, status_id, _users_id_assign, created_at")
      .eq("id", 41)
      .single();

    if (ticketError) {
      console.error("❌ Error fetching ticket:", ticketError);
      return;
    }

    console.log("\n✅ Ticket Details:");
    console.log(`   - Status ID: ${ticket.status_id}`);
    console.log(
      `   - Assigned User: ${ticket._users_id_assign || "Not assigned"}`
    );
    console.log(`   - Created At: ${ticket.created_at}`);

    // Check if resolution is breached
    const now = new Date();
    const resolutionDeadline = tracking.resolution_deadline
      ? new Date(tracking.resolution_deadline)
      : null;

    console.log("\n📊 Resolution SLA Analysis:");
    if (tracking.resolution_status === "breached") {
      console.log(
        "   ✅ Resolution status is BREACHED - Reassign button SHOULD show"
      );
    } else if (tracking.resolution_status === "pending") {
      console.log(
        "   ✅ Resolution status is PENDING - Reassign button SHOULD show"
      );
    } else if (tracking.resolution_status === "met") {
      console.log(
        "   ❌ Resolution status is MET - Reassign button should NOT show"
      );
    } else {
      console.log(`   ⚠️  Resolution status is: ${tracking.resolution_status}`);
    }

    if (resolutionDeadline) {
      const isBreached = now > resolutionDeadline;
      console.log(`   - Deadline: ${resolutionDeadline.toISOString()}`);
      console.log(`   - Current Time: ${now.toISOString()}`);
      console.log(`   - Is Deadline Passed: ${isBreached ? "YES" : "NO"}`);
    }
  } catch (error) {
    console.error("❌ Error:", error);
  }
}

checkTicket41SLA();
