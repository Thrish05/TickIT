import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkHardwareTeamMembers() {
  console.log("🔍 Checking Hardware Team members...\n");

  try {
    // Check by team_id (what we used when inserting)
    const { data: byTeamId, error: teamError } = await supabase
      .from("users")
      .select("user_id, full_name, email, role, team_id, group_id")
      .eq("team_id", 3); // Hardware Team

    console.log("📋 Members with team_id = 3 (Hardware):");
    if (teamError) {
      console.error("❌ Error:", teamError);
    } else {
      console.log(`   Found ${byTeamId?.length || 0} members`);
      byTeamId?.forEach((m) => {
        console.log(
          `   - ${m.full_name} (${m.user_id}) - team_id: ${m.team_id}, group_id: ${m.group_id}`
        );
      });
    }

    // Check by group_id (what AdminDashboard uses)
    const { data: byGroupId, error: groupError } = await supabase
      .from("users")
      .select("user_id, full_name, email, role, team_id, group_id")
      .eq("group_id", 3); // Assuming Hardware Team group_id is also 3

    console.log("\n📋 Members with group_id = 3:");
    if (groupError) {
      console.error("❌ Error:", groupError);
    } else {
      console.log(`   Found ${byGroupId?.length || 0} members`);
      byGroupId?.forEach((m) => {
        console.log(
          `   - ${m.full_name} (${m.user_id}) - team_id: ${m.team_id}, group_id: ${m.group_id}`
        );
      });
    }

    // Check what group_id the admin has
    const { data: admin, error: adminError } = await supabase
      .from("users")
      .select("user_id, full_name, email, role, team_id, group_id")
      .eq("email", "dinesh.hardware@gmail.com")
      .maybeSingle();

    console.log("\n👤 Admin (Dinesh Hardware):");
    if (adminError) {
      console.error("❌ Error:", adminError);
    } else if (admin) {
      console.log(`   - team_id: ${admin.team_id}`);
      console.log(`   - group_id: ${admin.group_id}`);
    } else {
      console.log("   ⚠️  Admin not found");
    }

    // Check all hardware team members
    console.log("\n📋 All users with team_id = 3:");
    const { data: allHardware, error: allError } = await supabase
      .from("users")
      .select("user_id, full_name, email, role, team_id, group_id")
      .eq("team_id", 3);

    if (allError) {
      console.error("❌ Error:", allError);
    } else {
      console.log(`   Found ${allHardware?.length || 0} total members`);
      allHardware?.forEach((m) => {
        console.log(`   - ${m.full_name} (${m.user_id})`);
        console.log(
          `     team_id: ${m.team_id}, group_id: ${m.group_id || "NULL"}`
        );
      });
    }
  } catch (error) {
    console.error("❌ Error:", error);
  }
}

checkHardwareTeamMembers();
