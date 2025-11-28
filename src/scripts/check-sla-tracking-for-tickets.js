import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkSLATracking() {
  console.log("🔍 Checking SLA tracking for breached tickets...\n");

  try {
    // Get all tickets that might be breached
    const { data: tickets, error: ticketsError } = await supabase
      .from("ticket_details")
      .select("id, status_id, created_at")
      .in("id", [35, 41, 82])
      .order("id", { ascending: false });

    if (ticketsError) {
      console.error("❌ Error fetching tickets:", ticketsError);
      return;
    }

    console.log(`📋 Found ${tickets.length} tickets to check\n`);

    for (const ticket of tickets) {
      console.log(`\n🎫 Ticket #${ticket.id}:`);
      console.log(`   - Status ID: ${ticket.status_id}`);
      console.log(`   - Created: ${ticket.created_at}`);

      // Get SLA tracking
      const { data: tracking, error: trackingError } = await supabase
        .from("sla_tracking")
        .select("*")
        .eq("ticket_id", ticket.id)
        .single();

      if (trackingError) {
        console.log(`   ⚠️  No SLA tracking found: ${trackingError.message}`);
        continue;
      }

      if (!tracking) {
        console.log(`   ⚠️  No SLA tracking data`);
        continue;
      }

      console.log(`   ✅ SLA Tracking found:`);
      console.log(`      - Response Status: ${tracking.response_status}`);
      console.log(`      - Resolution Status: ${tracking.resolution_status}`);
      console.log(
        `      - Resolution Deadline: ${tracking.resolution_deadline}`
      );
      console.log(
        `      - Time Remaining (Resolution): ${tracking.time_remaining_resolution} min`
      );

      // Check if breached
      const now = new Date();
      const deadline = tracking.resolution_deadline
        ? new Date(tracking.resolution_deadline)
        : null;

      if (tracking.resolution_status === "breached") {
        console.log(`   🚨 RESOLUTION STATUS IS BREACHED - Button SHOULD show`);
      } else if (tracking.resolution_status === "pending") {
        console.log(
          `   ⏳ Resolution status is PENDING - Button should NOT show`
        );
      } else if (tracking.resolution_status === "met") {
        console.log(`   ✅ Resolution status is MET - Button should NOT show`);
      } else {
        console.log(
          `   ⚠️  Unknown resolution status: ${tracking.resolution_status}`
        );
      }

      if (deadline && now > deadline) {
        console.log(
          `   ⚠️  Deadline passed but status is: ${tracking.resolution_status}`
        );
      }
    }
  } catch (error) {
    console.error("❌ Error:", error);
  }
}

checkSLATracking();
