import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function testSapRoutingVerification() {
  console.log("🧪 Testing SAP Routing Verification\n");
  console.log("=".repeat(60));

  try {
    // Test 1: Check if Software Team has members
    console.log("\n1️⃣ Checking Software Team members...");
    const { data: softwareTeamMembers, error: teamError } = await supabase
      .from("users")
      .select("user_id, full_name, email, role, team_id, is_available")
      .eq("team_id", 2) // Software Team
      .eq("role", "support employee")
      .eq("is_available", true);

    if (teamError) {
      console.error("   ❌ Error fetching team members:", teamError);
    } else {
      console.log(`   ✅ Found ${softwareTeamMembers?.length || 0} available Software Team members:`);
      if (softwareTeamMembers && softwareTeamMembers.length > 0) {
        softwareTeamMembers.forEach((member) => {
          console.log(`      - ${member.full_name} (${member.user_id})`);
        });
      } else {
        console.log("   ⚠️  WARNING: No available Software Team members found!");
        console.log("   This will prevent ticket assignment.");
      }
    }

    // Test 2: Check recent tickets for SAP routing
    console.log("\n2️⃣ Checking recent tickets for SAP routing...");
    const { data: recentTickets, error: ticketsError } = await supabase
      .from("ticket_details")
      .select("id, name, _groups_assign_id, _users_id_assign, itilcategory_label, created_at")
      .order("created_at", { ascending: false })
      .limit(10);

    if (ticketsError) {
      console.error("   ❌ Error fetching tickets:", ticketsError);
    } else {
      console.log(`   Found ${recentTickets?.length || 0} recent tickets:`);
      const sapTickets = recentTickets?.filter(t => 
        t.name?.toLowerCase().includes("sap") || 
        t.name?.toLowerCase().includes("fico") ||
        t.name?.toLowerCase().includes("solman")
      ) || [];

      if (sapTickets.length > 0) {
        console.log(`\n   ✅ Found ${sapTickets.length} SAP-related ticket(s):`);
        sapTickets.forEach(t => {
          const routedCorrectly = t._groups_assign_id === 2;
          const assigned = t._users_id_assign ? "YES" : "NO";
          console.log(`      - #${t.id}: ${t.name}`);
          console.log(`        Team: ${t._groups_assign_id} (${routedCorrectly ? "✅ Software Team" : "❌ Wrong Team"})`);
          console.log(`        Assigned: ${assigned} ${t._users_id_assign || ""}`);
          console.log(`        Created: ${new Date(t.created_at).toLocaleString()}`);
        });
      } else {
        console.log("   ⚠️  No SAP-related tickets found in recent tickets");
      }

      // Show all recent tickets for reference
      console.log("\n   All recent tickets:");
      recentTickets?.forEach(t => {
        const teamName = t._groups_assign_id === 1 ? "Network" : 
                        t._groups_assign_id === 2 ? "Software" : 
                        t._groups_assign_id === 3 ? "Hardware" : "Unassigned";
        console.log(`      - #${t.id}: ${t.name} → ${teamName} Team`);
      });
    }

    // Test 3: Verify assignment logic
    console.log("\n3️⃣ Verifying assignment logic...");
    if (softwareTeamMembers && softwareTeamMembers.length > 0) {
      const { data: assignedTickets, error: assignedError } = await supabase
        .from("ticket_details")
        .select("id, name, _users_id_assign, status_id")
        .in("_users_id_assign", softwareTeamMembers.map(m => m.user_id))
        .in("status_id", [1, 2, 3, 4]) // Active tickets only
        .order("created_at", { ascending: false });

      if (assignedError) {
        console.error("   ❌ Error fetching assigned tickets:", assignedError);
      } else {
        console.log(`   ✅ Found ${assignedTickets?.length || 0} active tickets assigned to Software Team members`);
        
        // Calculate workload per member
        const workloadMap = {};
        softwareTeamMembers.forEach(member => {
          const memberTickets = assignedTickets?.filter(t => t._users_id_assign === member.user_id) || [];
          workloadMap[member.user_id] = memberTickets.length;
        });

        console.log("\n   Workload distribution:");
        Object.entries(workloadMap).forEach(([userId, count]) => {
          const member = softwareTeamMembers.find(m => m.user_id === userId);
          console.log(`      - ${member?.full_name || userId}: ${count} active tickets`);
        });
      }
    }

    // Summary
    console.log("\n" + "=".repeat(60));
    console.log("📊 VERIFICATION SUMMARY");
    console.log("=".repeat(60));
    console.log(`✅ Software Team Members: ${softwareTeamMembers?.length || 0}`);
    console.log(`✅ SAP Tickets Found: ${sapTickets?.length || 0}`);
    console.log(`✅ Recent Tickets: ${recentTickets?.length || 0}`);
    
    if (sapTickets.length > 0) {
      const correctlyRouted = sapTickets.filter(t => t._groups_assign_id === 2).length;
      console.log(`✅ Correctly Routed: ${correctlyRouted}/${sapTickets.length}`);
    }

    console.log("\n💡 To test SAP routing:");
    console.log("   1. Go to chatbot interface");
    console.log("   2. Send message: 'I'm having issues with SAP FICO module'");
    console.log("   3. Check if ticket is created and routed to Software Team");
    console.log("   4. Verify ticket appears in assigned employee's 'My Incidents'");

  } catch (error) {
    console.error("\n❌ TEST FAILED:", error);
    console.error(error.stack);
  }
}

testSapRoutingVerification();

