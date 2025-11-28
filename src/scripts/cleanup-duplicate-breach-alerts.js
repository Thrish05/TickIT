import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

/**
 * Cleanup duplicate breach alerts - keep only the first one per ticket
 */
async function cleanupDuplicateBreachAlerts() {
  console.log("🧹 Cleaning up duplicate breach alerts...\n");

  try {
    // Get all breach alerts grouped by ticket_id
    const { data: allBreachAlerts, error: fetchError } = await supabase
      .from("sla_alerts")
      .select("*")
      .eq("alert_type", "breached")
      .order("sent_at", { ascending: true }); // Oldest first

    if (fetchError) {
      console.error("❌ Error fetching alerts:", fetchError);
      return;
    }

    if (!allBreachAlerts || allBreachAlerts.length === 0) {
      console.log("✅ No breach alerts found");
      return;
    }

    console.log(`📊 Found ${allBreachAlerts.length} breach alerts`);

    // Group by ticket_id and assigned_user_id (to keep one per recipient)
    const alertsByTicket = {};
    allBreachAlerts.forEach((alert) => {
      const key = `${alert.ticket_id}_${alert.assigned_user_id || "admin"}`;
      if (!alertsByTicket[key]) {
        alertsByTicket[key] = [];
      }
      alertsByTicket[key].push(alert);
    });

    // Find duplicates (more than 1 alert per ticket+recipient)
    let totalDuplicates = 0;
    const alertsToDelete = [];

    Object.keys(alertsByTicket).forEach((key) => {
      const alerts = alertsByTicket[key];
      if (alerts.length > 1) {
        // Keep the first one (oldest), delete the rest
        const [first, ...duplicates] = alerts;
        console.log(
          `📋 Ticket #${first.ticket_id} (${
            first.assigned_user_id || "admin"
          }): ${alerts.length} alerts - keeping first, deleting ${
            duplicates.length
          } duplicates`
        );
        totalDuplicates += duplicates.length;
        alertsToDelete.push(...duplicates.map((a) => a.id));
      }
    });

    if (alertsToDelete.length === 0) {
      console.log("✅ No duplicate breach alerts found");
      return;
    }

    console.log(`\n🗑️  Deleting ${alertsToDelete.length} duplicate alerts...`);

    // Delete duplicates
    const { error: deleteError } = await supabase
      .from("sla_alerts")
      .delete()
      .in("id", alertsToDelete);

    if (deleteError) {
      console.error("❌ Error deleting duplicates:", deleteError);
      return;
    }

    console.log(
      `✅ Successfully deleted ${alertsToDelete.length} duplicate breach alerts`
    );
    console.log(`\n📊 Summary:`);
    console.log(`   - Total breach alerts: ${allBreachAlerts.length}`);
    console.log(`   - Duplicates removed: ${alertsToDelete.length}`);
    console.log(
      `   - Remaining alerts: ${allBreachAlerts.length - alertsToDelete.length}`
    );
  } catch (error) {
    console.error("❌ Error cleaning up alerts:", error);
  }
}

cleanupDuplicateBreachAlerts();
