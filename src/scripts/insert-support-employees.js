import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function insertSupportEmployees() {
  console.log("👥 Inserting support employees...\n");

  // Generate a simple password hash (dummy hash for support employees)
  // In production, these should be set by the users themselves
  const dummyPasswordHash = "$2a$10$dummy.hash.for.support.employees.only"; // bcrypt dummy hash

  const employees = [
    {
      user_id: "hardware_employee1",
      username: "hardware1",
      full_name: "Hardware Support 1",
      email: "hardware1@powergrid.com",
      password_hash: dummyPasswordHash,
      role: "support employee",
      team_id: 3, // Hardware Team
      group_id: 3, // Hardware Team group_id (must match team_id for AdminDashboard)
      is_available: true,
      is_team_head: false,
    },
    {
      user_id: "hardware_employee2",
      username: "hardware2",
      full_name: "Hardware Support 2",
      email: "hardware2@powergrid.com",
      password_hash: dummyPasswordHash,
      role: "support employee",
      team_id: 3, // Hardware Team
      group_id: 3, // Hardware Team group_id (must match team_id for AdminDashboard)
      is_available: true,
      is_team_head: false,
    },
    {
      user_id: "network_employee1",
      username: "network1",
      full_name: "Network Support 1",
      email: "network1@powergrid.com",
      password_hash: dummyPasswordHash,
      role: "support employee",
      team_id: 1, // Network Team
      group_id: 1, // Network Team group_id (must match team_id for AdminDashboard)
      is_available: true,
      is_team_head: false,
    },
    {
      user_id: "network_employee2",
      username: "network2",
      full_name: "Network Support 2",
      email: "network2@powergrid.com",
      password_hash: dummyPasswordHash,
      role: "support employee",
      team_id: 1, // Network Team
      group_id: 1, // Network Team group_id (must match team_id for AdminDashboard)
      is_available: true,
      is_team_head: false,
    },
  ];

  try {
    for (const employee of employees) {
      const { data, error } = await supabase
        .from("users")
        .upsert(employee, {
          onConflict: "user_id",
          ignoreDuplicates: false,
        })
        .select();

      if (error) {
        console.error(
          `❌ Error inserting ${employee.full_name}:`,
          error.message
        );
      } else {
        console.log(
          `✅ ${employee.full_name} (${employee.user_id}) - Team: ${
            employee.team_id === 1
              ? "Network"
              : employee.team_id === 2
              ? "Software"
              : "Hardware"
          }`
        );
      }
    }

    console.log("\n✅ Support employees insertion completed!");
  } catch (error) {
    console.error("❌ Error:", error);
  }
}

insertSupportEmployees();
