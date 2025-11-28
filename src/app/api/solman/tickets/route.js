import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Server-side Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

const SOLMAN_TABLE = "solman_tickets";

// GET /api/solman/tickets - List all tickets with optional filters
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const incidentType = searchParams.get("incident_type");
    const priority = searchParams.get("priority");
    const assignedTo = searchParams.get("assigned_to");
    const limit = parseInt(searchParams.get("limit") || "100");
    const offset = parseInt(searchParams.get("offset") || "0");

    let query = supabase
      .from(SOLMAN_TABLE)
      .select("*")
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    // Apply filters
    if (status) {
      query = query.eq("status", status);
    }
    if (incidentType) {
      query = query.eq("incident_type", incidentType);
    }
    if (priority) {
      query = query.eq("priority", priority);
    }
    if (assignedTo) {
      query = query.eq("assigned_to", assignedTo);
    }

    const { data, error, count } = await query;

    if (error) {
      console.error("Error fetching Solman tickets:", error);
      return NextResponse.json(
        { error: "Failed to fetch tickets", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      tickets: data || [],
      count: data?.length || 0,
      filters: { status, incidentType, priority, assignedTo },
    });
  } catch (error) {
    console.error("Solman tickets GET error:", error);
    return NextResponse.json(
      { error: "Internal server error", details: error.message },
      { status: 500 }
    );
  }
}

// POST /api/solman/tickets - Create a new ticket
export async function POST(request) {
  try {
    const body = await request.json();
    const {
      title,
      description,
      incident_type,
      priority = "Medium",
      status = "Processing", // Default to "Processing" since tickets are auto-assigned immediately
      requester_email,
      requester_name,
      assigned_to,
      category,
      system_id,
      component,
    } = body;

    // Validate required fields
    if (!title || !description || !incident_type) {
      return NextResponse.json(
        {
          error:
            "Missing required fields: title, description, and incident_type are required",
        },
        { status: 400 }
      );
    }

    // Build ticket record
    // Generate timestamps dynamically using current server time
    const currentTimestamp = new Date().toISOString();
    const ticketData = {
      title: title.trim(),
      description: description.trim(),
      incident_type,
      priority,
      status,
      requester_email: requester_email?.trim() || null,
      requester_name: requester_name?.trim() || null,
      assigned_to: assigned_to?.trim() || null,
      category: category?.trim() || null,
      system_id: system_id?.trim() || null,
      component: component?.trim() || null,
      created_at: currentTimestamp,
      updated_at: currentTimestamp,
    };

    // Check if ticket needs auto-assignment (if no assigned_to)
    let autoAssignmentResult = null;
    if (!assigned_to) {
      try {
        console.log("🤖 Checking if ticket needs auto-assignment...");
        const { ticketAutoAssignment } = await import(
          "@/services/ticket-auto-assignment.service"
        );
        const assignment = await ticketAutoAssignment.checkAndAssign(
          {
            ...ticketData,
            id: null, // New ticket, no ID yet
          },
          "solman"
        );

        if (assignment.assigned && assignment.team_id) {
          // Store assignment info for response (don't insert into DB - schema doesn't support it)
          autoAssignmentResult = {
            team_id: assignment.team_id,
            team_name: assignment.team_name,
            confidence: assignment.confidence,
            reasoning: assignment.reasoning,
          };
          console.log(
            `✅ Auto-assigned ticket to Team ${assignment.team_id} (${assignment.team_name})`
          );
          console.log(
            `   Confidence: ${assignment.confidence || "N/A"}% | Reasoning: ${
              assignment.reasoning || "N/A"
            }`
          );

          // Update category if suggested (this field exists in Solman schema)
          if (assignment.suggested_category_id) {
            const categoryMap = {
              1: "VPN Access",
              2: "Network Issues",
              3: "Software Installation",
              4: "Hardware Repair",
              5: "Phone/Telecom",
              6: "Permissions & Access",
              7: "Database Issues",
              8: "Server Issues",
              9: "Security Incidents",
              10: "Application Access/Onboarding",
              11: "System Integration",
              12: "General IT",
            };
            ticketData.category =
              categoryMap[assignment.suggested_category_id] ||
              ticketData.category;
          }
        }
      } catch (error) {
        console.error("❌ Error in auto-assignment:", error);
        // Continue with ticket creation even if auto-assignment fails
      }
    }

    const { data, error } = await supabase
      .from(SOLMAN_TABLE)
      .insert(ticketData)
      .select()
      .single();

    if (error) {
      console.error("Error creating Solman ticket:", error);
      return NextResponse.json(
        { error: "Failed to create ticket", details: error.message },
        { status: 500 }
      );
    }

    // If ticket was auto-assigned to a team, assign it to a team member
    let memberAssignmentResult = null;
    if (autoAssignmentResult && autoAssignmentResult.team_id && data?.id) {
      try {
        console.log(
          `👤 Assigning Solman ticket ${data.id} to least busy member of Team ${autoAssignmentResult.team_id}...`
        );
        const { workloadCalculator } = await import(
          "@/services/workload-calculator.service"
        );
        const leastBusyMember = await workloadCalculator.getLeastBusyMember(
          autoAssignmentResult.team_id
        );

        if (leastBusyMember) {
          // Use user_id or glpi_id for assignment
          const assigneeUserId =
            leastBusyMember.glpi_id || leastBusyMember.user_id;

          // Prepare update data
          const updateData = {
            assigned_to: assigneeUserId,
            status: "Processing (assigned)", // Update status to indicate assignment
            updated_at: new Date().toISOString(),
          };

          // Update group_assigned_id if the field exists in schema (for team assignment)
          // Check if group_assigned_id field exists by trying to update it
          updateData.group_assigned_id = autoAssignmentResult.team_id;

          // Update ticket with assignment
          const { data: updatedTicket, error: updateError } = await supabase
            .from(SOLMAN_TABLE)
            .update(updateData)
            .eq("id", data.id)
            .select()
            .single();

          if (!updateError && updatedTicket) {
            memberAssignmentResult = {
              user_id: assigneeUserId,
              user_name: leastBusyMember.full_name,
              user_email: leastBusyMember.email,
              workload: leastBusyMember.workload,
              team_id: autoAssignmentResult.team_id,
              team_name: autoAssignmentResult.team_name,
            };
            console.log(
              `✅ Assigned Solman ticket ${data.id} to ${leastBusyMember.full_name} (${assigneeUserId}, workload: ${leastBusyMember.workload})`
            );
            console.log(
              `   Team: ${autoAssignmentResult.team_name} (ID: ${autoAssignmentResult.team_id})`
            );
            // Update data with latest ticket info
            data.assigned_to = assigneeUserId;
            data.status = "Processing (assigned)";
            if (updatedTicket.group_assigned_id !== undefined) {
              data.group_assigned_id = updatedTicket.group_assigned_id;
            }
          } else {
            // If group_assigned_id doesn't exist, try without it
            if (
              updateError &&
              updateError.message?.includes("group_assigned_id")
            ) {
              console.warn(
                `⚠️ group_assigned_id field not found, updating without it...`
              );
              const { data: updatedTicket2, error: updateError2 } =
                await supabase
                  .from(SOLMAN_TABLE)
                  .update({
                    assigned_to: assigneeUserId,
                    status: "Processing (assigned)",
                    updated_at: new Date().toISOString(),
                  })
                  .eq("id", data.id)
                  .select()
                  .single();

              if (!updateError2 && updatedTicket2) {
                memberAssignmentResult = {
                  user_id: assigneeUserId,
                  user_name: leastBusyMember.full_name,
                  user_email: leastBusyMember.email,
                  workload: leastBusyMember.workload,
                  team_id: autoAssignmentResult.team_id,
                  team_name: autoAssignmentResult.team_name,
                };
                console.log(
                  `✅ Assigned Solman ticket ${data.id} to ${leastBusyMember.full_name} (${assigneeUserId})`
                );
                data.assigned_to = assigneeUserId;
                data.status = "Processing (assigned)";
              } else {
                console.error(
                  `❌ Error updating Solman ticket assignment:`,
                  updateError2
                );
              }
            } else {
              console.error(
                `❌ Error updating Solman ticket assignment:`,
                updateError
              );
            }
          }
        } else {
          console.warn(
            `⚠️ No available team members found for Team ${autoAssignmentResult.team_id}`
          );
        }
      } catch (error) {
        console.error(
          `❌ Error assigning Solman ticket to team member:`,
          error
        );
        // Continue even if assignment fails
      }
    }

    return NextResponse.json(
      {
        success: true,
        ticket: data,
        message: "Ticket created successfully",
        auto_assigned: autoAssignmentResult,
        member_assigned: memberAssignmentResult,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Solman tickets POST error:", error);
    return NextResponse.json(
      { error: "Internal server error", details: error.message },
      { status: 500 }
    );
  }
}
