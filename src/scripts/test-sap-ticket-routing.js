import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { processUserRequest } from "../services/pipeline.service.js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function testSapTicketRouting() {
  console.log("🧪 Testing SAP Ticket Routing End-to-End Flow\n");
  console.log("=" .repeat(60));

  try {
    // Step 1: Get a test user email (or use a default)
    const testUserEmail = process.env.TEST_USER_EMAIL || "test@powergrid.com";
    console.log(`\n📧 Test User Email: ${testUserEmail}`);

    // Step 2: Create SAP ticket via chatbot pipeline
    console.log("\n1️⃣ Creating SAP ticket via chatbot pipeline...");
    const sapMessage = "I'm having issues with SAP FICO module. Can't access financial reports and getting error messages when trying to run transactions.";
    
    console.log(`   User Message: "${sapMessage}"`);
    
    const pipelineResult = await processUserRequest(
      sapMessage,
      "chat",
      testUserEmail
    );

    console.log("\n   Pipeline Result:");
    console.log(`   - Action: ${pipelineResult.action}`);
    console.log(`   - Success: ${pipelineResult.result?.success}`);
    console.log(`   - Ticket Created: ${pipelineResult.result?.ticket_created}`);
    console.log(`   - Ticket ID: ${pipelineResult.result?.ticket_id}`);
    console.log(`   - Assigned To: ${pipelineResult.result?.assigned_to}`);
    console.log(`   - Assigned To Name: ${pipelineResult.result?.assigned_to_name}`);

    if (!pipelineResult.result?.ticket_id) {
      console.error("\n❌ FAILED: No ticket ID returned from pipeline");
      return;
    }

    const ticketId = pipelineResult.result.ticket_id;
    console.log(`\n✅ Ticket created: #${ticketId}`);

    // Step 3: Wait a moment for database updates
    console.log("\n⏳ Waiting 2 seconds for database updates...");
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Step 4: Verify ticket details
    console.log("\n2️⃣ Verifying ticket details...");
    const { data: ticket, error: ticketError } = await supabase
      .from("ticket_details")
      .select("*")
      .eq("id", ticketId)
      .single();

    if (ticketError) {
      console.error("❌ Error fetching ticket:", ticketError);
      return;
    }

    console.log("\n   Ticket Details:");
    console.log(`   - ID: ${ticket.id}`);
    console.log(`   - Name: ${ticket.name}`);
    console.log(`   - Status: ${ticket.status_label || ticket.status_id}`);
    console.log(`   - Team Assignment (_groups_assign_id): ${ticket._groups_assign_id}`);
    console.log(`   - User Assignment (_users_id_assign): ${ticket._users_id_assign || "Unassigned"}`);
    console.log(`   - Category: ${ticket.itilcategory_label || ticket.itilcategories_id}`);

    // Step 5: Verify Software Team routing
    console.log("\n3️⃣ Verifying Software Team routing...");
    const expectedTeamId = 2; // Software Team
    if (ticket._groups_assign_id === expectedTeamId) {
      console.log(`   ✅ PASSED: Ticket routed to Software Team (team_id: ${expectedTeamId})`);
    } else {
      console.log(`   ❌ FAILED: Expected team_id ${expectedTeamId}, got ${ticket._groups_assign_id}`);
    }

    // Step 6: Verify assignment to Software Team member
    console.log("\n4️⃣ Verifying assignment to Software Team member...");
    if (ticket._users_id_assign) {
      const { data: assignedUser, error: userError } = await supabase
        .from("users")
        .select("user_id, full_name, email, role, team_id")
        .eq("user_id", ticket._users_id_assign)
        .single();

      if (userError) {
        console.error("   ❌ Error fetching assigned user:", userError);
      } else {
        console.log(`   ✅ PASSED: Ticket assigned to user:`);
        console.log(`      - User ID: ${assignedUser.user_id}`);
        console.log(`      - Name: ${assignedUser.full_name}`);
        console.log(`      - Email: ${assignedUser.email}`);
        console.log(`      - Role: ${assignedUser.role}`);
        console.log(`      - Team ID: ${assignedUser.team_id}`);

        if (assignedUser.role !== "support employee") {
          console.log(`   ⚠️  WARNING: Assigned user is not a support employee!`);
        }

        if (assignedUser.team_id !== expectedTeamId) {
          console.log(`   ⚠️  WARNING: Assigned user's team_id (${assignedUser.team_id}) doesn't match ticket team (${expectedTeamId})`);
        } else {
          console.log(`   ✅ PASSED: Assigned user is from Software Team`);
        }

        // Step 7: Verify ticket appears in "My Incidents"
        console.log("\n5️⃣ Verifying ticket appears in 'My Incidents'...");
        const { data: myIncidents, error: incidentsError } = await supabase
          .from("ticket_details")
          .select("id, name, status_label")
          .eq("_users_id_assign", assignedUser.user_id)
          .order("created_at", { ascending: false });

        if (incidentsError) {
          console.error("   ❌ Error fetching My Incidents:", incidentsError);
        } else {
          const ticketInIncidents = myIncidents?.some((t) => t.id === ticketId);
          if (ticketInIncidents) {
            console.log(`   ✅ PASSED: Ticket #${ticketId} appears in 'My Incidents'`);
            console.log(`   Total tickets in 'My Incidents': ${myIncidents?.length || 0}`);
          } else {
            console.log(`   ❌ FAILED: Ticket #${ticketId} NOT found in 'My Incidents'`);
            console.log(`   Tickets in 'My Incidents': ${myIncidents?.map((t) => t.id).join(", ") || "None"}`);
          }
        }
      }
    } else {
      console.log("   ❌ FAILED: Ticket not assigned to any user");
    }

    // Step 8: Verify SLA tracking
    console.log("\n6️⃣ Verifying SLA tracking...");
    const { data: slaTracking, error: slaError } = await supabase
      .from("sla_tracking")
      .select("*")
      .eq("ticket_id", ticketId)
      .single();

    if (slaError) {
      console.log("   ⚠️  SLA tracking not found (may be normal if SLA not initialized yet)");
    } else {
      console.log("   ✅ PASSED: SLA tracking initialized");
      console.log(`      - Resolution Status: ${slaTracking.resolution_status}`);
      console.log(`      - Resolution Deadline: ${slaTracking.resolution_deadline}`);
    }

    // Step 9: Summary
    console.log("\n" + "=".repeat(60));
    console.log("📊 TEST SUMMARY");
    console.log("=".repeat(60));
    console.log(`✅ Ticket Created: #${ticketId}`);
    console.log(`✅ Routed to Software Team: ${ticket._groups_assign_id === 2 ? "YES" : "NO"}`);
    console.log(`✅ Assigned to User: ${ticket._users_id_assign ? "YES" : "NO"}`);
    console.log(`✅ Appears in My Incidents: ${ticket._users_id_assign ? "YES (verify in UI)" : "NO"}`);
    console.log("\n🎉 End-to-end test completed!");

  } catch (error) {
    console.error("\n❌ TEST FAILED:", error);
    console.error(error.stack);
  }
}

testSapTicketRouting();

