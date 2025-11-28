// Quick test to immediately trigger SMS alert by creating a breached ticket
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { slaEngine } from "../services/sla-engine.service.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, "../../.env") });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function testImmediateSMS() {
  console.log("🧪 Quick SMS Alert Test\n");

  // Get support user with phone
  const { data: supportUser } = await supabase
    .from("users")
    .select("user_id, glpi_id, email, full_name, phone_number, team_id")
    .eq("role", "support employee")
    .not("phone_number", "is", null)
    .limit(1)
    .single();

  if (!supportUser) {
    console.log("❌ No support employee with phone number found!");
    process.exit(1);
  }

  console.log(
    `✅ Testing with: ${supportUser.full_name} (${supportUser.phone_number})\n`
  );

  // Get a valid requester
  const { data: requester } = await supabase
    .from("users")
    .select("user_id, glpi_id")
    .or("glpi_id.not.is.null")
    .limit(1)
    .single();

  const requesterId = requester?.glpi_id || 1;

  // Create ticket
  console.log("📝 Creating test ticket...");
  const { data: ticket } = await supabase
    .from("ticket_details")
    .insert({
      name: `SMS Test - Immediate Breach - ${new Date().toLocaleString()}`,
      content: "Test ticket to trigger immediate SMS alert",
      status_id: 1,
      status_label: "New",
      priority_id: 3,
      priority_label: "Medium",
      urgency_id: 3,
      urgency_label: "Medium",
      impact_id: 3,
      impact_label: "Medium",
      itilcategory_id: 12,
      itilcategory_label: "General IT",
      type_id: 1,
      type_label: "Incident",
      requesttypes_id: 7,
      requesttypes_label: "Chat",
      _users_requester_id: requesterId,
      _users_requester_label: "Test User",
      _groups_assign_id: supportUser.team_id,
      _groups_assign_label: "Software Team",
      _users_id_assign: supportUser.glpi_id || null,
    })
    .select()
    .single();

  console.log(`✅ Ticket #${ticket.id} created\n`);

  // Initialize SLA
  console.log("🎯 Initializing SLA...");
  await slaEngine.processTicketSla(ticket.id);
  console.log("✅ SLA initialized\n");

  // Manually create a breach alert to test SMS immediately
  console.log("📱 Triggering breach alert to test SMS...");

  // Get tracking
  const { data: tracking } = await supabase
    .from("sla_tracking")
    .select("id")
    .eq("ticket_id", ticket.id)
    .single();

  if (tracking) {
    // Manually trigger breach alert
    await slaEngine.sendAlert(
      ticket.id,
      tracking.id,
      "breached",
      "response",
      "Response SLA breached! Deadline was just now (TEST)",
      new Date(), // Breach time = now
      supportUser.user_id // Send to support user
    );

    console.log("✅ Breach alert triggered!");
    console.log(`\n📱 SMS should be sent to: ${supportUser.phone_number}`);
    console.log("   Check your phone for the SMS!\n");
  }

  console.log("🔗 View ticket: /admin (search for ticket #" + ticket.id + ")");
}

testImmediateSMS();


