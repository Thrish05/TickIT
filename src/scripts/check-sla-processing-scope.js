import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { slaEngine } from "../services/sla-engine.service.js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkSlaProcessingScope() {
  console.log("🔍 Checking SLA Processing Scope...\n");

  try {
    // Get all active tickets with their team assignments
    const { data: tickets, error } = await supabase
      .from("ticket_details")
      .select("id, _groups_assign_id, status_id, status_label, created_at")
      .in("status_id", [1, 2, 3, 4]) // Active tickets only
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      console.error("❌ Error:", error);
      return;
    }

    console.log(`📊 Found ${tickets.length} active tickets:\n`);

    // Group by team
    const byTeam = {
      1: { name: "Network", count: 0, tickets: [] },
      2: { name: "Software", count: 0, tickets: [] },
      3: { name: "Hardware", count: 0, tickets: [] },
      null: { name: "Unassigned", count: 0, tickets: [] },
    };

    tickets.forEach((t) => {
      const teamId = t._groups_assign_id;
      const team = byTeam[teamId] || byTeam.null;
      team.count++;
      team.tickets.push({
        id: t.id,
        status: t.status_label,
        created: new Date(t.created_at).toLocaleDateString(),
      });
    });

    // Display breakdown
    Object.values(byTeam).forEach((team) => {
      if (team.count > 0) {
        console.log(`📋 ${team.name} Team: ${team.count} active tickets`);
        team.tickets.slice(0, 5).forEach((t) => {
          console.log(
            `   - Ticket #${t.id} (${t.status}) - Created: ${t.created}`
          );
        });
        if (team.tickets.length > 5) {
          console.log(`   ... and ${team.tickets.length - 5} more`);
        }
        console.log();
      }
    });

    // Check SLA tracking coverage
    console.log("🔍 Checking SLA Tracking Coverage:\n");
    const { data: slaTracking, error: slaError } = await supabase
      .from("sla_tracking")
      .select("ticket_id, resolution_status")
      .in(
        "ticket_id",
        tickets.map((t) => t.id)
      );

    if (slaError) {
      console.error("❌ Error:", slaError);
    } else {
      const trackedCount = slaTracking?.length || 0;
      const breachedCount =
        slaTracking?.filter((t) => t.resolution_status === "breached").length ||
        0;
      const pendingCount =
        slaTracking?.filter((t) => t.resolution_status === "pending").length ||
        0;

      console.log(
        `✅ ${trackedCount}/${tickets.length} tickets have SLA tracking`
      );
      console.log(`   - Pending: ${pendingCount}`);
      console.log(`   - Breached: ${breachedCount}`);
      console.log(`   - Met: ${trackedCount - pendingCount - breachedCount}`);
    }

    console.log(
      "\n💡 Note: SLA cron processes ALL tickets globally (not team-specific)"
    );
    console.log(
      "   Frontend continuous checking also processes all active tickets"
    );
  } catch (error) {
    console.error("❌ Error:", error);
  }
}

checkSlaProcessingScope();
