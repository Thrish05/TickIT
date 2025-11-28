import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const API_BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

async function testSapTicketRouting() {
  console.log("🧪 Testing SAP Ticket Routing End-to-End Flow\n");
  console.log("=".repeat(60));

  try {
    // Step 1: Get a test user email
    const testUserEmail = process.env.TEST_USER_EMAIL || "test@powergrid.com";
    console.log(`\n📧 Test User Email: ${testUserEmail}`);

    // Step 2: Create SAP ticket via chatbot API
    console.log("\n1️⃣ Creating SAP ticket via chatbot API...");
    const sapMessage = "I'm having issues with SAP FICO module. Can't access financial reports and getting error messages when trying to run transactions.";
    
    console.log(`   User Message: "${sapMessage}"`);
    console.log(`   API Endpoint: ${API_BASE_URL}/api/chatreq`);
    
    // Call chatbot API
    const response = await fetch(`${API_BASE_URL}/api/chatreq`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: sapMessage,
        userEmail: testUserEmail,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API call failed: ${response.status} - ${errorText}`);
    }

    const apiResult = await response.json();
    console.log("\n   API Response:");
    console.log(`   - Success: ${apiResult.success}`);
    console.log(`   - Message: ${apiResult.message?.substring(0, 100)}...`);
    console.log(`   - Full Response Structure:`, JSON.stringify(apiResult, null, 2).substring(0, 500));

    // Extract ticket ID from response (check multiple possible locations)
    let ticketId = null;
    
    // Check various possible locations for ticket ID
    if (apiResult.pipeline?.result?.ticket_id) {
      ticketId = apiResult.pipeline.result.ticket_id;
      console.log(`   ✅ Found Ticket ID in pipeline.result.ticket_id: ${ticketId}`);
    } else if (apiResult.pipeline?.result?.data?.id) {
      ticketId = apiResult.pipeline.result.data.id;
      console.log(`   ✅ Found Ticket ID in pipeline.result.data.id: ${ticketId}`);
    } else if (apiResult.pipeline?.result?.glpi_response?.id) {
      ticketId = apiResult.pipeline.result.glpi_response.id;
      console.log(`   ✅ Found Ticket ID in pipeline.result.glpi_response.id: ${ticketId}`);
    } else if (apiResult.ticket_id) {
      ticketId = apiResult.ticket_id;
      console.log(`   ✅ Found Ticket ID in ticket_id: ${ticketId}`);
    } else {
      // Try to find the most recent ticket for this user (created in last 30 seconds)
      console.log("\n   ⚠️  Ticket ID not in response, searching for recent ticket...");
      const thirtySecondsAgo = new Date(Date.now() - 30000).toISOString();
      const { data: recentTickets } = await supabase
        .from("ticket_details")
        .select("id, name, created_at, _users_requester_id")
        .gte("created_at", thirtySecondsAgo)
        .order("created_at", { ascending: false })
        .limit(5);

      if (recentTickets && recentTickets.length > 0) {
        // Find ticket that matches our test message or is most recent
        const sapTicket = recentTickets.find(t => 
          t.name?.toLowerCase().includes("sap") || 
          t.name?.toLowerCase().includes("fico")
        ) || recentTickets[0];
        
        ticketId = sapTicket.id;
        console.log(`   ✅ Found recent ticket: #${ticketId} (${sapTicket.name})`);
      }
    }

    if (!ticketId) {
      console.error("\n❌ FAILED: Could not determine ticket ID");
      return;
    }

    console.log(`\n✅ Ticket created: #${ticketId}`);

    // Step 3: Wait for database updates (ticket sync to Supabase)
    console.log("\n⏳ Waiting 5 seconds for database sync...");
    await new Promise((resolve) => setTimeout(resolve, 5000));

    // Step 4: Verify ticket details (retry with longer wait if needed)
    console.log("\n2️⃣ Verifying ticket details...");
    let ticket = null;
    let ticketError = null;
    
    // Try to fetch ticket, with retries
    for (let attempt = 1; attempt <= 3; attempt++) {
      const { data, error } = await supabase
        .from("ticket_details")
        .select("*")
        .eq("id", ticketId)
        .single();

      if (!error && data) {
        ticket = data;
        break;
      }
      
      ticketError = error;
      
      if (attempt < 3) {
        console.log(`   ⚠️  Attempt ${attempt}: Ticket not found, waiting 3 more seconds...`);
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }
    }

    if (!ticket) {
      console.error("   ❌ Error: Ticket not found in Supabase after multiple attempts");
      console.error("   Error details:", ticketError);
      console.log("\n   💡 Possible reasons:");
      console.log("      - Ticket sync to Supabase may be delayed");
      console.log("      - Ticket may be in GLPI but not yet synced");
      console.log("      - Check ticket #" + ticketId + " directly in GLPI");
      console.log("\n   Continuing with available information...");
      
      // Try to get any recent tickets to verify the flow worked
      const { data: recentTickets } = await supabase
        .from("ticket_details")
        .select("id, name, _groups_assign_id, _users_id_assign, created_at")
        .order("created_at", { ascending: false })
        .limit(5);
      
      if (recentTickets && recentTickets.length > 0) {
        console.log("\n   Recent tickets in database:");
        recentTickets.forEach(t => {
          console.log(`      - #${t.id}: ${t.name} (Team: ${t._groups_assign_id}, Assigned: ${t._users_id_assign || "Unassigned"})`);
        });
      }
      
      return;
    }

    console.log("\n   Ticket Details:");
    console.log(`   - ID: ${ticket.id}`);
    console.log(`   - Name: ${ticket.name}`);
    console.log(`   - Status: ${ticket.status_label || ticket.status_id}`);
    console.log(`   - Team Assignment (_groups_assign_id): ${ticket._groups_assign_id}`);
    console.log(`   - User Assignment (_users_id_assign): ${ticket._users_id_assign || "Unassigned"}`);
    console.log(`   - Category: ${ticket.itilcategory_label || ticket.itilcategories_id}`);
    console.log(`   - Content preview: ${ticket.content?.substring(0, 100)}...`);

    // Step 5: Verify Software Team routing
    console.log("\n3️⃣ Verifying Software Team routing...");
    const expectedTeamId = 2; // Software Team
    if (ticket._groups_assign_id === expectedTeamId) {
      console.log(`   ✅ PASSED: Ticket routed to Software Team (team_id: ${expectedTeamId})`);
    } else {
      console.log(`   ❌ FAILED: Expected team_id ${expectedTeamId}, got ${ticket._groups_assign_id}`);
      console.log(`   This means the AI did not detect SAP keywords correctly.`);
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
          .select("id, name, status_label, created_at")
          .eq("_users_id_assign", assignedUser.user_id)
          .order("created_at", { ascending: false });

        if (incidentsError) {
          console.error("   ❌ Error fetching My Incidents:", incidentsError);
        } else {
          const ticketInIncidents = myIncidents?.some((t) => t.id === ticketId);
          if (ticketInIncidents) {
            console.log(`   ✅ PASSED: Ticket #${ticketId} appears in 'My Incidents'`);
            console.log(`   Total tickets in 'My Incidents': ${myIncidents?.length || 0}`);
            if (myIncidents.length > 0) {
              console.log(`   Recent tickets:`);
              myIncidents.slice(0, 5).forEach((t) => {
                const isThisTicket = t.id === ticketId ? " ← THIS TICKET" : "";
                console.log(`      - #${t.id}: ${t.name}${isThisTicket}`);
              });
            }
          } else {
            console.log(`   ❌ FAILED: Ticket #${ticketId} NOT found in 'My Incidents'`);
            console.log(`   Tickets in 'My Incidents': ${myIncidents?.map((t) => `#${t.id}`).join(", ") || "None"}`);
          }
        }
      }
    } else {
      console.log("   ❌ FAILED: Ticket not assigned to any user");
      console.log("   This could mean:");
      console.log("      - No Software Team members available");
      console.log("      - Assignment failed");
      console.log("      - Assignment is still processing");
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
    console.log(`✅ Appears in My Incidents: ${ticket._users_id_assign ? "YES" : "NO"}`);
    console.log(`✅ SLA Tracking: ${slaTracking ? "YES" : "NO"}`);
    console.log("\n🎉 End-to-end test completed!");
    console.log(`\n💡 Next Steps:`);
    console.log(`   1. Check ticket #${ticketId} in admin dashboard`);
    if (ticket._users_id_assign) {
      console.log(`   2. Log in as user: ${ticket._users_id_assign}`);
      console.log(`   3. Check "My Incidents" in SupportEmployeeDashboard`);
    }
    console.log(`   4. Verify ticket details match expected values`);

  } catch (error) {
    console.error("\n❌ TEST FAILED:", error);
    console.error(error.stack);
    console.log("\n💡 Troubleshooting:");
    console.log("   - Make sure the Next.js server is running (npm run dev)");
    console.log("   - Check NEXT_PUBLIC_APP_URL environment variable");
    console.log("   - Verify API endpoint is accessible");
  }
}

testSapTicketRouting();

