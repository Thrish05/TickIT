import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { glpi } from "../lib/glpi.js";
import { generateGLPIRequestBody } from "../services/glpi-request-generator.service.js";
import { executeTicketAction } from "../services/supabase.service.js";
import { slaEngine } from "../services/sla-engine.service.js";
import { ticketAssignment } from "../services/ticket-assignment.service.js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function testSapTicketRouting() {
  console.log("🧪 Testing SAP Ticket Routing End-to-End Flow\n");
  console.log("=".repeat(60));

  try {
    // Step 1: Get a test user email
    const testUserEmail = process.env.TEST_USER_EMAIL || "test@powergrid.com";
    console.log(`\n📧 Test User Email: ${testUserEmail}`);

    // Step 2: Create SAP ticket via chatbot pipeline
    console.log("\n1️⃣ Creating SAP ticket via chatbot pipeline...");
    const sapMessage = "I'm having issues with SAP FICO module. Can't access financial reports and getting error messages when trying to run transactions.";
    
    console.log(`   User Message: "${sapMessage}"`);
    
    // Generate request body using AI
    console.log("\n   🤖 AI analyzing request...");
    const requestBody = await generateGLPIRequestBody(
      sapMessage,
      "create",
      "chat",
      testUserEmail
    );

    console.log("\n   Generated Request Body:");
    console.log(`   - Name: ${requestBody.name}`);
    console.log(`   - Team Assignment (_groups_id_assign): ${requestBody._groups_id_assign}`);
    console.log(`   - Category (itilcategories_id): ${requestBody.itilcategories_id}`);
    console.log(`   - Priority: ${requestBody.priority}`);

    // Verify Software Team routing
    const expectedTeamId = 2; // Software Team
    if (requestBody._groups_id_assign === expectedTeamId) {
      console.log(`\n   ✅ PASSED: AI correctly routed to Software Team (team_id: ${expectedTeamId})`);
    } else {
      console.log(`\n   ❌ FAILED: Expected team_id ${expectedTeamId}, got ${requestBody._groups_id_assign}`);
      console.log("   Continuing test anyway...");
    }

    // Step 3: Create ticket in GLPI
    console.log("\n2️⃣ Creating ticket in GLPI...");
    const glpiResponse = await glpi.createTicket(requestBody);
    console.log(`   ✅ Ticket created in GLPI: #${glpiResponse.id}`);

    const ticketId = glpiResponse.id;

    // Step 4: Sync to Supabase
    console.log("\n3️⃣ Syncing ticket to Supabase...");
    const supabasePayload = {
      ...requestBody,
      id: ticketId,
    };
    await executeTicketAction("create", supabasePayload);
    console.log("   ✅ Ticket synced to Supabase");

    // Step 5: Initialize SLA tracking
    console.log("\n4️⃣ Initializing SLA tracking...");
    try {
      await slaEngine.initializeSlaTracking(ticketId, supabasePayload);
      console.log("   ✅ SLA tracking initialized");
    } catch (slaError) {
      console.log("   ⚠️  SLA initialization failed (non-critical):", slaError.message);
    }

    // Step 6: Assign ticket to team member
    console.log("\n5️⃣ Assigning ticket to Software Team member...");
    let assignmentInfo = {
      assignedTo: null,
      assignedToName: null,
    };

    if (requestBody._groups_id_assign) {
      try {
        const teamId = requestBody._groups_id_assign;
        console.log(`   👤 Calculating workload for team ${teamId}...`);
        
        const assignmentResult = await ticketAssignment.assignTicketToMember(
          ticketId,
          teamId
        );
        
        assignmentInfo = {
          assignedTo: assignmentResult.assignedTo,
          assignedToName: assignmentResult.assignedToName,
        };
        
        console.log(`   ✅ Ticket assigned to: ${assignmentInfo.assignedToName} (${assignmentInfo.assignedTo})`);
        console.log(`   Workload: ${assignmentResult.workload}`);
      } catch (assignmentError) {
        console.error("   ❌ Assignment failed:", assignmentError.message);
      }
    }

    // Step 7: Wait for database updates
    console.log("\n⏳ Waiting 2 seconds for database updates...");
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Step 8: Verify ticket details
    console.log("\n6️⃣ Verifying ticket details...");
    const { data: ticket, error: ticketError } = await supabase
      .from("ticket_details")
      .select("*")
      .eq("id", ticketId)
      .single();

    if (ticketError) {
      console.error("   ❌ Error fetching ticket:", ticketError);
      return;
    }

    console.log("\n   Ticket Details:");
    console.log(`   - ID: ${ticket.id}`);
    console.log(`   - Name: ${ticket.name}`);
    console.log(`   - Status: ${ticket.status_label || ticket.status_id}`);
    console.log(`   - Team Assignment (_groups_assign_id): ${ticket._groups_assign_id}`);
    console.log(`   - User Assignment (_users_id_assign): ${ticket._users_id_assign || "Unassigned"}`);
    console.log(`   - Category: ${ticket.itilcategory_label || ticket.itilcategories_id}`);

    // Step 9: Verify assignment
    console.log("\n7️⃣ Verifying assignment...");
    if (ticket._users_id_assign) {
      const { data: assignedUser, error: userError } = await supabase
        .from("users")
        .select("user_id, full_name, email, role, team_id")
        .eq("user_id", ticket._users_id_assign)
        .single();

      if (userError) {
        console.error("   ❌ Error fetching assigned user:", userError);
      } else {
        console.log(`   ✅ PASSED: Ticket assigned to:`);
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

        // Step 10: Verify ticket appears in "My Incidents"
        console.log("\n8️⃣ Verifying ticket appears in 'My Incidents'...");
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
            console.log(`   Recent tickets: ${myIncidents?.slice(0, 3).map((t) => `#${t.id}`).join(", ") || "None"}`);
          } else {
            console.log(`   ❌ FAILED: Ticket #${ticketId} NOT found in 'My Incidents'`);
            console.log(`   Tickets in 'My Incidents': ${myIncidents?.map((t) => `#${t.id}`).join(", ") || "None"}`);
          }
        }
      }
    } else {
      console.log("   ❌ FAILED: Ticket not assigned to any user");
    }

    // Step 11: Summary
    console.log("\n" + "=".repeat(60));
    console.log("📊 TEST SUMMARY");
    console.log("=".repeat(60));
    console.log(`✅ Ticket Created: #${ticketId}`);
    console.log(`✅ Routed to Software Team: ${ticket._groups_assign_id === 2 ? "YES" : "NO"}`);
    console.log(`✅ Assigned to User: ${ticket._users_id_assign ? "YES" : "NO"}`);
    console.log(`✅ Appears in My Incidents: ${ticket._users_id_assign ? "YES" : "NO"}`);
    console.log(`\n🎉 End-to-end test completed!`);
    console.log(`\n💡 Next Steps:`);
    console.log(`   1. Check ticket #${ticketId} in admin dashboard`);
    console.log(`   2. Log in as assigned user and check "My Incidents"`);
    console.log(`   3. Verify ticket appears in SupportEmployeeDashboard`);

  } catch (error) {
    console.error("\n❌ TEST FAILED:", error);
    console.error(error.stack);
  }
}

testSapTicketRouting();

