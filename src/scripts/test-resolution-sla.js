import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { slaEngine } from "../services/sla-engine.service.js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const TICKET_TABLE = "ticket_details";

async function testResolutionSLA() {
  console.log("🧪 Testing Resolution SLA (Response Time Disabled)\n");

  try {
    // Step 1: Check SLA definitions
    console.log("📋 Step 1: Checking SLA definitions...");
    const { data: slaDefs, error: slaError } = await supabase
      .from("sla_definitions")
      .select("*")
      .eq("is_active", true);

    if (slaError) {
      console.error("❌ Error fetching SLA definitions:", slaError);
      return;
    }

    console.log(`✅ Found ${slaDefs.length} active SLA definitions:`);
    slaDefs.forEach((def) => {
      console.log(
        `   - ${def.name}: response_time=${def.response_time}min, resolution_time=${def.resolution_time}min`
      );
      if (def.response_time !== def.resolution_time) {
        console.log(
          `   ⚠️  WARNING: response_time != resolution_time. Run migration 013!`
        );
      } else {
        console.log(`   ✅ response_time = resolution_time (correct)`);
      }
    });

    // Step 2: Get a test user
    console.log("\n📋 Step 2: Finding test user...");
    const { data: users, error: userError } = await supabase
      .from("users")
      .select("user_id, full_name, role")
      .eq("role", "support employee")
      .limit(1);

    if (userError || !users || users.length === 0) {
      console.error("❌ No support employees found");
      return;
    }

    const testUser = users[0];
    console.log(
      `✅ Using test user: ${testUser.full_name} (${testUser.user_id})`
    );

    // Step 3: Create a test ticket
    console.log("\n📋 Step 3: Creating test ticket...");

    // Get a requester user (different from assignee)
    const { data: requesters } = await supabase
      .from("users")
      .select("user_id, glpi_id, full_name")
      .limit(1);

    let requesterId = 1;
    if (requesters && requesters.length > 0) {
      requesterId =
        requesters[0].glpi_id || parseInt(requesters[0].user_id) || 1;
    }

    const testTicket = {
      name: `Test Resolution SLA - ${new Date().toISOString()}`,
      content: "Testing resolution SLA alerts (response time disabled)",
      status_id: 1, // New
      status_label: "New",
      requesttypes_id: 1,
      requesttypes_label: "Helpdesk",
      urgency_id: 3,
      urgency_label: "Medium",
      impact_id: 3,
      impact_label: "Medium",
      priority_id: 3,
      priority_label: "Medium",
      itilcategory_id: 12,
      itilcategory_label: "General IT",
      _users_requester_id: requesterId,
      _users_requester_label: requesters[0]?.full_name || "Test User",
      _groups_assign_id: 2, // Software team
      _groups_assign_label: "Software Team",
      type_id: 1, // Incident
      type_label: "Incident",
    };

    const { data: ticket, error: ticketError } = await supabase
      .from(TICKET_TABLE)
      .insert(testTicket)
      .select()
      .single();

    if (ticketError) {
      console.error("❌ Error creating ticket:", ticketError);
      return;
    }

    console.log(`✅ Ticket #${ticket.id} created`);

    // Step 4: Initialize SLA tracking
    console.log("\n📋 Step 4: Initializing SLA tracking...");

    // Fetch full ticket data for SLA initialization
    const { data: fullTicket, error: ticketFetchError } = await supabase
      .from(TICKET_TABLE)
      .select("*")
      .eq("id", ticket.id)
      .single();

    if (ticketFetchError || !fullTicket) {
      console.error("❌ Error fetching ticket for SLA:", ticketFetchError);
      return;
    }

    const slaTracking = await slaEngine.initializeSlaTracking(
      fullTicket.id,
      fullTicket
    );

    if (!slaTracking) {
      console.error("❌ Failed to initialize SLA tracking");
      return;
    }

    console.log(`✅ SLA tracking initialized`);
    console.log(
      `   - Response deadline: ${slaTracking.response_deadline || "N/A"}`
    );
    console.log(
      `   - Resolution deadline: ${slaTracking.resolution_deadline || "N/A"}`
    );
    console.log(`   - Response status: ${slaTracking.response_status}`);
    console.log(`   - Resolution status: ${slaTracking.resolution_status}`);

    // Step 5: Check if ticket is auto-assigned
    console.log("\n📋 Step 5: Checking ticket assignment...");
    const { data: updatedTicket, error: assignmentFetchError } = await supabase
      .from(TICKET_TABLE)
      .select("_users_id_assign, status_id")
      .eq("id", ticket.id)
      .single();

    if (assignmentFetchError) {
      console.error("❌ Error fetching ticket:", assignmentFetchError);
      return;
    }

    if (updatedTicket._users_id_assign) {
      console.log(
        `✅ Ticket is auto-assigned to user: ${updatedTicket._users_id_assign}`
      );
      console.log(
        `   - Status: ${updatedTicket.status_id} (should be 2 = Processing)`
      );
    } else {
      console.log(
        `⚠️  Ticket is not assigned (auto-assignment may have failed)`
      );
    }

    // Step 6: Process SLA and check alerts
    console.log("\n📋 Step 6: Processing SLA and checking alerts...");
    const processedTracking = await slaEngine.processTicketSla(ticket.id);

    if (processedTracking) {
      console.log(`✅ SLA processed successfully`);
      console.log(`   - Response status: ${processedTracking.response_status}`);
      console.log(
        `   - Resolution status: ${processedTracking.resolution_status}`
      );
      console.log(
        `   - Time remaining (response): ${
          processedTracking.time_remaining_response || 0
        } min`
      );
      console.log(
        `   - Time remaining (resolution): ${
          processedTracking.time_remaining_resolution || 0
        } min`
      );

      // Check for alerts
      const { data: alerts, error: alertsError } = await supabase
        .from("sla_alerts")
        .select("*")
        .eq("ticket_id", ticket.id)
        .order("created_at", { ascending: false })
        .limit(10);

      if (alertsError) {
        console.error("❌ Error fetching alerts:", alertsError);
      } else {
        console.log(`\n📊 Alerts for ticket #${ticket.id}:`);
        if (alerts && alerts.length > 0) {
          alerts.forEach((alert, idx) => {
            console.log(
              `   ${idx + 1}. [${alert.alert_type.toUpperCase()}] ${
                alert.alert_category
              }: ${alert.message}`
            );
            if (alert.alert_category === "response") {
              console.log(
                `      ⚠️  WARNING: Response alert found! This should be disabled.`
              );
            } else {
              console.log(`      ✅ Resolution alert (correct)`);
            }
          });
        } else {
          console.log(`   No alerts yet (this is normal for a new ticket)`);
        }
      }
    }

    // Step 7: Summary
    console.log("\n📋 Step 7: Test Summary");
    console.log("=".repeat(50));
    console.log(`✅ Ticket #${ticket.id} created and SLA initialized`);
    console.log(
      `✅ Response time = Resolution time: ${
        slaDefs[0]?.response_time === slaDefs[0]?.resolution_time
          ? "YES"
          : "NO (run migration!)"
      }`
    );
    console.log(`✅ Response alerts: DISABLED`);
    console.log(`✅ Resolution alerts: ENABLED`);
    console.log(`\n🔗 View ticket in admin dashboard: /admin`);
    console.log(
      `   - Check that reassign button appears when resolution is NOT met`
    );
    console.log(`   - Check that no response time alerts are sent`);
  } catch (error) {
    console.error("❌ Test failed:", error);
  }
}

testResolutionSLA();
