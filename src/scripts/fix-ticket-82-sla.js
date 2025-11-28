import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { slaEngine } from "../services/sla-engine.service.js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function fixTicket82SLA() {
  console.log("🔧 Fixing Ticket #82 SLA status...\n");

  try {
    // Get the most recent reassignment
    const { data: reassignment, error: reassignError } = await supabase
      .from("escalation_history")
      .select("*")
      .eq("ticket_id", 82)
      .eq("escalation_type", "reassign")
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (reassignError || !reassignment) {
      console.log("⚠️  No reassignment found for ticket #82");
      return;
    }

    console.log("✅ Found reassignment:");
    console.log(`   - From: ${reassignment.from_user_id}`);
    console.log(`   - To: ${reassignment.to_user_id}`);
    console.log(`   - At: ${reassignment.created_at}`);

    // Reset SLA status to pending
    const { error: resetError } = await supabase
      .from("sla_tracking")
      .update({
        resolution_status: "pending",
        response_status: "pending",
        resolved_at: null,
        responded_at: null,
      })
      .eq("ticket_id", 82);

    if (resetError) {
      console.error("❌ Error resetting SLA status:", resetError);
      return;
    }

    console.log("✅ SLA status reset to pending");

    // Process SLA to recalculate deadlines
    await slaEngine.processTicketSla(82);
    console.log("✅ SLA processed and deadlines recalculated");

    // Verify the fix
    const { data: tracking, error: trackingError } = await supabase
      .from("sla_tracking")
      .select("*")
      .eq("ticket_id", 82)
      .single();

    if (trackingError) {
      console.error("❌ Error fetching tracking:", trackingError);
      return;
    }

    console.log("\n✅ Verification:");
    console.log(`   - Resolution Status: ${tracking.resolution_status}`);
    console.log(`   - Resolution Deadline: ${tracking.resolution_deadline}`);
    console.log(
      `   - Time Remaining: ${tracking.time_remaining_resolution} min`
    );
  } catch (error) {
    console.error("❌ Error:", error);
  }
}

fixTicket82SLA();
