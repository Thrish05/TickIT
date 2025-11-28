import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
dotenv.config({ path: join(__dirname, "../../.env.local") });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkSolmanTickets() {
  console.log("🔍 Checking solman_tickets assignment...\n");

  // Get all tickets
  const { data: tickets, error } = await supabase
    .from("solman_tickets")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching tickets:", error);
    return;
  }

  console.log(`📊 Total tickets in solman_tickets: ${tickets.length}\n`);

  // Check assignment status
  const assigned = tickets.filter((t) => t.assigned_to);
  const unassigned = tickets.filter((t) => !t.assigned_to);

  console.log(`✅ Assigned tickets: ${assigned.length}`);
  console.log(`❌ Unassigned tickets: ${unassigned.length}\n`);

  // Show assigned tickets
  if (assigned.length > 0) {
    console.log("📋 Assigned tickets:");
    assigned.forEach((t) => {
      console.log(
        `  - Ticket #${t.id}: "${t.title}" → assigned_to: "${t.assigned_to}"`
      );
    });
    console.log();
  }

  // Show unassigned tickets
  if (unassigned.length > 0) {
    console.log("⚠️  Unassigned tickets:");
    unassigned.forEach((t) => {
      console.log(
        `  - Ticket #${t.id}: "${t.title}" (group_assigned_id: ${t.group_assigned_id})`
      );
    });
    console.log();
  }

  // Check Software Team members
  console.log("👥 Checking Software Team members (team_id = 2)...");
  const { data: softwareMembers, error: membersError } = await supabase
    .from("users")
    .select("user_id, full_name, email, team_id, role, is_available")
    .eq("team_id", 2)
    .eq("role", "support employee");

  if (membersError) {
    console.error("Error fetching Software Team members:", membersError);
  } else {
    console.log(`Found ${softwareMembers?.length || 0} Software Team members:`);
    softwareMembers?.forEach((member) => {
      console.log(
        `  - ${member.full_name} (user_id: ${member.user_id}, available: ${member.is_available})`
      );
    });
    console.log();
  }

  // Check if software_member1 exists
  console.log("🔍 Checking for software_member1...");
  const { data: softwareMember1, error: userError } = await supabase
    .from("users")
    .select("user_id, full_name, email, team_id, role")
    .eq("user_id", "software_member1")
    .single();

  if (userError) {
    console.error("Error fetching software_member1:", userError);
  } else if (softwareMember1) {
    console.log("✅ Found software_member1:");
    console.log(`  - user_id: ${softwareMember1.user_id}`);
    console.log(`  - full_name: ${softwareMember1.full_name}`);
    console.log(`  - team_id: ${softwareMember1.team_id}`);
    console.log(`  - role: ${softwareMember1.role}`);
    console.log();

    // Check tickets assigned to software_member1
    const { data: myTickets } = await supabase
      .from("solman_tickets")
      .select("*")
      .eq("assigned_to", "software_member1");

    console.log(
      `📋 Tickets assigned to software_member1: ${myTickets?.length || 0}`
    );
    if (myTickets && myTickets.length > 0) {
      myTickets.forEach((t) => {
        console.log(`  - Ticket #${t.id}: "${t.title}"`);
      });
    }
  } else {
    console.log("❌ software_member1 not found in users table");
  }
}

checkSolmanTickets().catch(console.error);

