import { determineGLPIAction } from "./llm-router.service";
import { generateGLPIRequestBody } from "./glpi-request-generator.service";
import { handleGeneralQuery } from "./self-service.service";
import { searchArticles } from "./knowledge-base.service";
import { glpi } from "@/lib/glpi";
import { executeTicketAction } from "./supabase.service";
import { slaEngine } from "./sla-engine.service";
import { ticketAssignment } from "./ticket-assignment.service";

/**
 * Detect if a ticket is SAP-related
 * SAP tickets should be created directly in Supabase, not in GLPI
 */
function detectSapTicket(userMessage) {
  if (!userMessage) return false;

  const messageLower = userMessage.toLowerCase();
  const sapKeywords = [
    "sap",
    "solman",
    "solution manager",
    "erp",
    "sap fico",
    "sap mm",
    "sap sd",
    "sap hcm",
    "sap bw",
    "sap basis",
    "sap transaction",
    "sap module",
    "sap report",
    "sap workflow",
    "sap system",
    "sap access",
    "sap login",
    "sap error",
    "sap issue",
  ];

  return sapKeywords.some((keyword) => messageLower.includes(keyword));
}

export async function processUserRequest(
  userMessage,
  source = "chat",
  userEmail = null,
  skipKB = false // Flag to skip KB search (e.g., when user explicitly requests ticket after viewing KB)
) {
  console.log("=== STARTING 3-PART PIPELINE ===");
  console.log("📥 PART 1: Collected message:", userMessage.substring(0, 100));
  console.log("📧 Source:", source, userEmail ? `| User: ${userEmail}` : "");
  console.log("🔍 Skip KB search:", skipKB);

  try {
    // PART 1: Check Knowledge Base FIRST (before any ticket creation)
    // This prevents ticket creation if a relevant KB article exists
    // Skip if user explicitly requested ticket creation after viewing KB articles
    let kbResults = { articles: [], total: 0 };

    if (!skipKB) {
      console.log(
        "📚 PART 1: Checking knowledge base BEFORE ticket creation..."
      );
      console.log("🔍 Search query:", userMessage);

      // First try with high threshold (50%)
      kbResults = await searchArticles(userMessage, {
        limit: 3,
        minRelevance: 0.5, // Higher threshold - only show highly relevant articles (50%+)
      });

      console.log("📊 KB Search Results (50% threshold):", {
        totalFound: kbResults.articles?.length || 0,
        articles:
          kbResults.articles?.map((a) => ({
            title: a.title,
            relevance: Math.round((a.relevance_score || 0) * 100) + "%",
          })) || [],
      });

      // If no articles found with 50% threshold, try with lower threshold (30%) for better matching
      if (!kbResults.articles || kbResults.articles.length === 0) {
        console.log(
          "⚠️ No articles found with 50% threshold, trying 30% threshold..."
        );
        kbResults = await searchArticles(userMessage, {
          limit: 3,
          minRelevance: 0.3, // Lower threshold for better matching
        });
        console.log("📊 KB Search Results (30% threshold):", {
          totalFound: kbResults.articles?.length || 0,
          articles:
            kbResults.articles?.map((a) => ({
              title: a.title,
              relevance: Math.round((a.relevance_score || 0) * 100) + "%",
            })) || [],
        });
      }
    } else {
      console.log(
        "⏭️ Skipping KB search - user explicitly requested ticket creation"
      );
    }

    // If relevant articles found, return them and PREVENT ticket creation
    if (kbResults.articles && kbResults.articles.length > 0) {
      console.log(
        `📖 Found ${kbResults.articles.length} relevant KB articles - PREVENTING ticket creation`
      );
      console.log(
        `📋 KB Articles found:`,
        kbResults.articles.map(
          (a) => `${a.title} (${Math.round((a.relevance_score || 0) * 100)}%)`
        )
      );

      // Return KB articles and stop pipeline - no ticket will be created
      const kbResponse = {
        success: true,
        action: "knowledge_base",
        kb_articles: kbResults.articles,
        kb_query: userMessage,
        message: `I found ${kbResults.articles.length} article(s) that might help. Please check if they resolve your issue.`,
        glpi_api_called: false,
        ticket_created: false, // Explicitly mark that no ticket was created
        prevent_ticket_creation: true, // Flag to prevent ticket creation
      };
      console.log("✅ Returning KB response:", {
        action: kbResponse.action,
        articlesCount: kbResponse.kb_articles.length,
      });
      return kbResponse;
    }

    if (!skipKB) {
      console.log(
        "📚 No relevant KB articles found (relevance < 30%), proceeding with ticket creation flow"
      );
    } else {
      console.log(
        "⏭️ Skipping KB search - user explicitly requested ticket creation"
      );
    }

    // PART 2: Analysis & Routing
    console.log("🤖 PART 2: Analyzing with LLM router...");
    const action = await determineGLPIAction(userMessage);
    console.log("LLM determined action:", action);

    // Check if this is an SAP-related ticket (should NOT go to GLPI)
    const isSapTicket = detectSapTicket(userMessage);
    if (isSapTicket) {
      console.log(
        "🔵 SAP ticket detected - will create directly in Supabase (skipping GLPI)"
      );
    }

    let result;
    let requestBody = null;

    if (action === "general") {
      // Self-service - no GLPI API call needed
      console.log("💡 PART 3: Handling general query (self-service)");
      const selfServiceResponse = await handleGeneralQuery(userMessage);
      result = {
        success: true,
        message: selfServiceResponse,
        action: "general",
        glpi_api_called: false,
      };
    } else if (isSapTicket && action === "create") {
      // SAP tickets - create in solman_tickets table (skip GLPI and ticket_details)
      console.log(
        "🔵 PART 3: Creating SAP ticket in solman_tickets table (skipping GLPI and ticket_details)"
      );
      requestBody = await generateGLPIRequestBody(
        userMessage,
        action,
        source,
        userEmail
      );
      console.log("Generated request body:", requestBody);

      // Create ticket in solman_tickets table
      try {
        const { createClient } = await import("@supabase/supabase-js");
        const supabaseClient = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL,
          process.env.SUPABASE_SERVICE_ROLE_KEY
        );

        // Map requestBody fields to solman_tickets schema
        // Get requester name from email if available
        let requesterName = userEmail || "Unknown";
        if (userEmail) {
          try {
            const { data: requesterData } = await supabaseClient
              .from("users")
              .select("full_name, email")
              .eq("email", userEmail)
              .maybeSingle();

            if (requesterData?.full_name) {
              requesterName = requesterData.full_name;
            }
          } catch (err) {
            console.warn("Could not fetch requester name:", err);
          }
        }

        // Map priority from number to text
        // Map priority to text - matches PRIORITY_LABELS from ticket_details
        // 1=Very Low, 2=Low, 3=Medium, 4=High, 5=Very High, 6=Major
        const priorityMap = {
          1: "Very Low",
          2: "Low",
          3: "Medium",
          4: "High",
          5: "Very High",
          6: "Major", // Changed from "Critical" to "Major" to match ticket_details
        };
        const priorityText = priorityMap[requestBody.priority] || "Medium";

        // Map status from number to text
        // Since tickets are auto-assigned immediately, default to "Processing" instead of "New"
        const statusMap = {
          1: "New",
          2: "Processing",
          3: "Planned",
          4: "Pending",
          5: "Solved",
          6: "Closed",
        };
        // Default to "Processing" since tickets are auto-assigned immediately
        // Only use "New" if explicitly set by AI or if assignment fails
        const statusText = statusMap[requestBody.status] || "Processing";

        // Determine incident_type from category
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
        const incidentType =
          categoryMap[requestBody.itilcategories_id] || "General IT";

        // Prepare solman_tickets record
        const solmanTicket = {
          title: requestBody.name || "SAP Issue",
          description: requestBody.content || userMessage,
          incident_type: incidentType,
          status: statusText,
          priority: priorityText,
          requester_email: userEmail,
          requester_name: requesterName,
          assigned_to: null, // Will be set after assignment
          category: incidentType,
          group_assigned_id:
            requestBody._groups_id_assign ||
            requestBody._groups_assign_id ||
            null,
        };

        console.log(`📝 Creating SAP ticket in solman_tickets table...`);
        const { data: solmanResult, error: solmanError } = await supabaseClient
          .from("solman_tickets")
          .insert(solmanTicket)
          .select()
          .single();

        if (solmanError) {
          throw new Error(
            `Failed to create SAP ticket: ${solmanError.message}`
          );
        }

        const solmanTicketId = solmanResult.id;
        console.log(
          `✅ SAP ticket created in solman_tickets: #${solmanTicketId}`
        );

        // Assign ticket to team member (if team is assigned)
        let assignmentInfo = {
          assignedTo: null,
          assignedToName: null,
          assignmentMethod: null,
        };

        if (requestBody._groups_id_assign || requestBody._groups_assign_id) {
          try {
            const teamId =
              requestBody._groups_id_assign || requestBody._groups_assign_id;
            console.log(
              `👤 Calculating workload and assigning SAP ticket ${solmanTicketId} to team ${teamId} member...`
            );

            // Get least busy team member using workload calculator
            const { workloadCalculator } = await import(
              "./workload-calculator.service.js"
            );
            const member = await workloadCalculator.getLeastBusyMember(teamId);

            console.log(
              `🔍 getLeastBusyMember returned:`,
              member
                ? {
                    userId: member.userId,
                    user_id: member.user_id,
                    glpi_id: member.glpi_id,
                    full_name: member.full_name,
                    role: member.role,
                    workload: member.workload,
                  }
                : null
            );

            if (member && member.role === "support employee") {
              // getLeastBusyMember returns userId field (set from user_id)
              // This is the correct field to use for assignment
              // The _users_id_assign column references users.user_id, not glpi_id
              const userId = member.userId;

              if (!userId) {
                console.error(
                  `⚠️ No userId found for member: ${
                    member.full_name || "Unknown"
                  }`
                );
                console.error("Member object:", member);
                console.error("Available fields:", Object.keys(member));
                // Skip assignment for this member
              } else {
                // Ensure userId is a string (assigned_to is text field in solman_tickets)
                const userIdString = String(userId);

                console.log(
                  `🔍 Assignment details: userId=${userIdString}, member=${member.full_name}, team=${teamId}`
                );

                // Get member name
                let memberName = member.full_name || userIdString;

                console.log(
                  `📋 Assigning SAP ticket ${solmanTicketId} to user: ${userIdString} (${memberName})`
                );

                // Update solman_tickets with assignment
                // Note: solman_tickets.assigned_to is text field - store user_id as string
                const { error: updateError } = await supabaseClient
                  .from("solman_tickets")
                  .update({
                    assigned_to: userIdString, // Store user_id as string
                    status: "Processing", // Update status when assigned
                    updated_at: new Date().toISOString(),
                  })
                  .eq("id", solmanTicketId);

                if (updateError) {
                  console.error(
                    "Failed to update solman_tickets assignment:",
                    updateError
                  );
                } else {
                  console.log(
                    `✅ SAP ticket ${solmanTicketId} assigned to support employee ${memberName} (user_id: ${userIdString}, workload: ${member.workload})`
                  );

                  // Verify the assignment was saved correctly
                  const { data: verifyTicket } = await supabaseClient
                    .from("solman_tickets")
                    .select("assigned_to, status")
                    .eq("id", solmanTicketId)
                    .single();

                  console.log(
                    `🔍 Verification - Ticket ${solmanTicketId} assigned_to: ${verifyTicket?.assigned_to}, status: ${verifyTicket?.status}`
                  );

                  assignmentInfo = {
                    assignedTo: userIdString,
                    assignedToName: memberName,
                    assignmentMethod: "workload_based",
                  };
                }
              }
            } else {
              console.warn(
                `⚠️ No available support employees for team ${teamId}`
              );
            }
          } catch (assignmentError) {
            console.error(
              "SAP ticket assignment failed (non-critical):",
              assignmentError
            );
          }
        }

        // Skip SLA tracking for SAP tickets (solman_tickets)
        // SLA tracking is designed for ticket_details table structure
        // SAP tickets have different schema and don't need SLA tracking
        console.log(
          `ℹ️  Skipping SLA tracking for SAP ticket ${solmanTicketId} (solman_tickets table)`
        );

        // Create result
        result = {
          success: true,
          action: action,
          glpi_api_called: false, // SAP tickets don't go to GLPI
          sap_ticket: true, // Flag to indicate this is an SAP ticket
          solman_ticket: true, // Flag to indicate this is in solman_tickets table
          data: { id: solmanTicketId },
          ticket_created: true,
          ticket_id: solmanTicketId,
          assigned_to: assignmentInfo.assignedTo,
          assigned_to_name: assignmentInfo.assignedToName,
          assignedTo: assignmentInfo.assignedTo,
          assignedToName: assignmentInfo.assignedToName,
          assignmentMethod: assignmentInfo.assignmentMethod,
        };
      } catch (supabaseError) {
        console.error("SAP ticket creation failed:", supabaseError);
        result = {
          success: false,
          action: action,
          glpi_api_called: false,
          sap_ticket: true,
          solman_ticket: true,
          error: supabaseError.message,
          fallback_message:
            "Failed to create SAP ticket. Please try again or contact support.",
        };
      }
    } else {
      // GLPI actions - generate request and call API
      // Pass source parameter: 'chat' for chat interface, 'email' for email, 'glpi' for direct
      requestBody = await generateGLPIRequestBody(
        userMessage,
        action,
        source,
        userEmail
      );
      console.log("Generated request body:", requestBody);

      console.log("⚡ PART 3: Executing GLPI API call for action:", action);

      // REAL GLPI API CALLS
      try {
        let glpiResponse;

        switch (action) {
          case "create":
            glpiResponse = await glpi.createTicket(requestBody);
            break;
          case "update":
            if (!requestBody.id) {
              throw new Error("Ticket ID required for update");
            }
            const { id, ...updateFields } = requestBody;
            glpiResponse = await glpi.updateTicket(id, updateFields);
            break;
          case "list":
            glpiResponse = await glpi.searchTickets(requestBody);
            break;
          default:
            throw new Error(`Unknown GLPI action: ${action}`);
        }

        if (glpiResponse && action !== "list") {
          // Initialize assignment info for create actions
          let assignmentInfo = {
            assignedTo: null,
            assignedToName: null,
            assignmentMethod: null,
          };

          // Try to sync to Supabase first
          try {
            const supabasePayload = {
              ...requestBody,
              ...(glpiResponse?.id ? { id: glpiResponse.id } : {}),
            };
            await executeTicketAction(action, supabasePayload);

            // Initialize SLA tracking for new tickets
            if (action === "create" && glpiResponse?.id) {
              try {
                console.log(
                  "🎯 Initializing SLA tracking for new ticket:",
                  glpiResponse.id
                );
                await slaEngine.initializeSlaTracking(
                  glpiResponse.id,
                  supabasePayload
                );
              } catch (slaError) {
                console.error(
                  "SLA initialization failed (non-critical):",
                  slaError
                );
              }
            }

            // Update SLA tracking for ticket updates
            if (action === "update" && requestBody.id) {
              try {
                console.log(
                  "🔄 Updating SLA tracking for ticket:",
                  requestBody.id
                );
                await slaEngine.processTicketSla(requestBody.id);
              } catch (slaError) {
                console.error("SLA update failed (non-critical):", slaError);
              }
            }
          } catch (supabaseError) {
            console.error("Supabase ticket sync failed:", supabaseError);
            // Continue with assignment even if Supabase sync fails
          }

          // Assign ticket to team member (if team is assigned) - RUNS EVEN IF SUPABASE SYNC FAILED
          // This uses workload calculation to find the least busy support employee
          if (action === "create" && glpiResponse?.id) {
            if (
              requestBody._groups_id_assign ||
              requestBody._groups_assign_id
            ) {
              try {
                const teamId =
                  requestBody._groups_id_assign ||
                  requestBody._groups_assign_id;
                console.log(
                  `👤 Calculating workload and assigning ticket ${glpiResponse.id} to team ${teamId} member...`
                );
                const assignmentResult =
                  await ticketAssignment.assignTicketToMember(
                    glpiResponse.id,
                    teamId
                  );
                console.log(
                  `✅ Ticket ${glpiResponse.id} assigned to support employee ${assignmentResult.assignedTo} (workload-based assignment)`
                );

                // Store assignment info for result
                assignmentInfo = {
                  assignedTo: assignmentResult.assignedTo,
                  assignedToName: assignmentResult.assignedToName,
                  assignmentMethod: "workload_based",
                };
              } catch (assignmentError) {
                console.error(
                  "Ticket assignment failed (non-critical):",
                  assignmentError
                );
                // Don't fail ticket creation if assignment fails
              }
            } else {
              console.log(
                `⚠️ Ticket ${glpiResponse.id} has no team assignment - skipping auto-assignment`
              );
            }

            // Create result with assignment info
            result = {
              success: true,
              action: action,
              glpi_api_called: true,
              data: glpiResponse,
              glpi_response: glpiResponse,
              ticket_created: action === "create", // Mark that ticket was created
              ticket_id: glpiResponse?.id || glpiResponse?.data?.id,
              assigned_to: assignmentInfo.assignedTo,
              assigned_to_name: assignmentInfo.assignedToName,
              assignedTo: assignmentInfo.assignedTo,
              assignedToName: assignmentInfo.assignedToName,
              assignmentMethod: assignmentInfo.assignmentMethod,
            };
          } else {
            // For non-create actions, create result without assignment info
            result = {
              success: true,
              action: action,
              glpi_api_called: true,
              data: glpiResponse,
              glpi_response: glpiResponse,
              ticket_created: false,
            };
          }
        } else {
          // If no Supabase sync, still create result
          result = {
            success: true,
            action: action,
            glpi_api_called: true,
            data: glpiResponse,
            glpi_response: glpiResponse,
            ticket_created: action === "create",
            ticket_id: glpiResponse?.id || glpiResponse?.data?.id,
          };
        }
      } catch (glpiError) {
        console.error("GLPI API call failed:", glpiError);
        result = {
          success: false,
          action: action,
          glpi_api_called: true,
          error: glpiError.message,
          fallback_message: `GLPI ${action} action failed. Please try again or contact support.`,
        };
      }
    }

    console.log("Pipeline result:", result);
    return { action, requestBody, result };
  } catch (error) {
    console.error("Pipeline error:", error);
    // Fallback to self-service on error
    const fallbackResponse = await handleGeneralQuery(userMessage);
    return {
      action: "general",
      requestBody: null,
      result: {
        success: false,
        message: fallbackResponse,
        error: error.message,
        glpi_api_called: false,
      },
    };
  }
}
