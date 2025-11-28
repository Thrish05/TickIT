import { openai } from "@/lib/openai";

export async function generateGLPIRequestBody(
  userMessage,
  action,
  requestSource = null,
  userEmail = null
) {
  console.log(
    `🛠️ Generating GLPI request for action: ${action}, source: ${requestSource}`
  );

  switch (action) {
    case "create":
      return await generateCreateRequestWithAI(
        userMessage,
        userEmail || "test@gmail.com",
        requestSource
      );

    case "update":
      // Extract ticket ID from message with better pattern matching
      const ticketIdMatch =
        userMessage.match(/#(\d+)/) ||
        userMessage.match(/(?:ticket|issue)[^\d]*(\d+)/i) ||
        userMessage.match(/\b(\d{2,})\b/); // match numbers with 2+ digits
      const ticketId = ticketIdMatch ? parseInt(ticketIdMatch[1]) : null;

      // Smart status detection from message content
      let status = 2; // default to processing
      const messageLower = userMessage.toLowerCase();

      if (messageLower.includes("solve") || messageLower.includes("resolv"))
        status = 4;
      if (messageLower.includes("close") || messageLower.includes("done"))
        status = 5;
      if (messageLower.includes("pending") || messageLower.includes("waiting"))
        status = 3;
      if (messageLower.includes("cancel")) status = 6;
      if (messageLower.includes("new")) status = 1;

      return {
        id: ticketId,
        status: status,
        content: `Update via AI: ${userMessage}`,
      };

    case "list":
      const lower = userMessage.toLowerCase();
      const params = { is_deleted: 0 };

      if (lower.includes("open")) params.status = "notclosed";
      else if (lower.includes("close")) params.status = "5";
      else if (lower.includes("pending")) params.status = "3";
      else params.status = "notclosed"; // default to open tickets

      return params;

    default:
      return { content: userMessage };
  }
}

async function generateCreateRequestWithAI(
  userMessage,
  userEmail,
  requestSource = null
) {
  const prompt = `
    Analyze this support request and extract ALL ticket properties for GLPI API.

    USER REQUEST: "${userMessage}"
    REQUESTER EMAIL: ${userEmail}

    Extract and return JSON with these EXACT field names and values:

    ### TICKET CONTEXT:
    - name: "Descriptive, specific title summarizing the issue (max 80 chars, be precise and informative)"
    - content: "Comprehensive, well-structured description including:
      * Clear problem statement
      * When the issue started
      * Steps to reproduce (if applicable)
      * Error messages or symptoms observed
      * Impact on work/productivity
      * Any troubleshooting steps already attempted
      * System/application details if relevant
      Format with proper paragraphs and bullet points for clarity"
    - status: Number (1=new, 2=processing (assigned), 3=processing (planned), 4=pending, 5=solved, 6=closed)
    - requesttypes_id: Number (request source ID: 2=Email, 7=Chat, 8=GLPI Website) 
    - urgency: Number (1=very low, 2=low, 3=medium, 4=high, 5=very high)
    - impact: Number (1=very low, 2=low, 3=medium, 4=high, 5=very high)
    - priority: Number (1=very low, 2=low, 3=medium, 4=high, 5=very high, 6=major)
    - itilcategories_id: Number (category ID based on content)

    ### ACTORS CONTEXT:
    - _users_id_requester: ${userEmail} (requester email)
    - _groups_id_assign: Number (1=Network Team, 2=Software Team, 3=Hardware Team)
    - _users_id_observer: Number (optional: observer user ID)

    ### TECHNICAL CONTEXT:
    - type: Number (1=incident, 2=request)


    ### CATEGORY MAPPING (itilcategories_id):
    1=VPN Access, 2=Network Issues, 3=Software Installation, 4=Hardware Repair,
    5=Phone/Telecom, 6=Permissions & Access, 7=Database Issues, 8=Server Issues,
    9=Security Incidents, 10=Application Access/Onboarding, 11=System Integration, 12=General IT
    
    ### CATEGORY FOR SAP/SOLMAN:
    - SAP/SolMan issues should use itilcategories_id: 3 (Software Installation) or 10 (Application Access/Onboarding) depending on context
    - For SAP access/login issues: use 10 (Application Access/Onboarding)
    - For SAP functionality/error issues: use 3 (Software Installation) or 11 (System Integration)

    ### GROUP MAPPING (_groups_id_assign):
    1=Network Team (VPN, Network, Internet, WiFi, Servers, Telecom)
    2=Software Team (Software, Applications, Permissions, Database, Security, Integration, SAP, SolMan, ERP systems, Business software, Enterprise applications)
    3=Hardware Team (Laptops, Printers, Monitors, Peripherals, Hardware Repair)
    
    ### IMPORTANT: SAP/SOLMAN DETECTION:
    - If the request mentions SAP, SolMan, SolMan Solution Manager, ERP, business software, enterprise applications, or any SAP-related issues (transactions, modules, reports, workflows, etc.), ALWAYS assign to Software Team (_groups_id_assign: 2)
    - SAP-related keywords: "SAP", "SolMan", "Solution Manager", "ERP", "SAP FICO", "SAP MM", "SAP SD", "SAP HCM", "SAP BW", "SAP Basis", "SAP transaction", "SAP module", "SAP report", "SAP workflow", "SAP system", "SAP access", "SAP login", "SAP error", "SAP issue"

    ### URGENCY/IMPACT/PRIORITY LOGIC:
    - urgency: Analyze time sensitivity carefully:
      * 5 (very high): "urgent", "asap", "immediately", "blocking", "critical work", "deadline"
      * 4 (high): "soon", "today", "important", "affecting productivity"
      * 3 (medium): Standard requests, no time pressure mentioned
      * 2 (low): "whenever", "no rush", "when convenient"
      * 1 (very low): "eventually", "nice to have"
    - impact: Analyze scope and severity:
      * 5 (very high): "entire company", "all users", "system down", "production outage"
      * 4 (high): "entire team/department", "multiple users", "major workflow disruption"
      * 3 (medium): "several users", "moderate impact", "some disruption"
      * 2 (low): "few users", "minor impact", "limited scope"
      * 1 (very low): "only me", "personal", "no business impact"
    - priority: Calculate from urgency + impact (see calculation logic below)
    
    ### ANALYSIS REQUIREMENTS:
    - Read the user message carefully and extract all relevant details
    - Infer missing information from context when possible
    - Be thorough in the content field - expand on the user's description
    - Make the ticket title specific and actionable
    - Ensure all fields are accurately populated based on the request

    Respond with ONLY valid JSON. Example:
    {
      "name": "VPN Authentication Failure - Sales Team Remote Access Blocked",
      "content": "ISSUE DESCRIPTION:\nUser reports inability to connect to VPN for remote work access.\n\nSYMPTOMS:\n- Connection attempts fail with error code 619\n- Authentication appears to succeed but connection drops immediately\n- Issue started this morning (date if available)\n\nIMPACT:\n- Unable to access internal systems remotely\n- Blocking critical sales operations\n- Affecting entire sales team based on user report\n\nTROUBLESHOOTING ATTEMPTED:\n- Verified credentials are correct\n- Restarted Cisco AnyConnect client\n- Checked network connectivity\n\nSYSTEM DETAILS:\n- Client: Cisco AnyConnect\n- Server: vpn.powergrid.com\n- OS: (if mentioned)\n\nREQUESTED ACTION:\nImmediate resolution required to restore remote access capabilities.",
      "status": 1,
      "requesttypes_id": 7,
      "urgency": 5,
      "impact": 4,
      "priority": 6,
      "itilcategories_id": 1,
      "_users_id_requester": "${userEmail}",
      "_groups_id_assign": 1,
      "type": 1
    }
  `;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4", // Use GPT-4 for better understanding
      temperature: 0.1,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 1000,
    });

    const content = response.choices[0].message.content.trim();

    // Extract JSON from the response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      // Sanitize JSON string to remove control characters that break parsing
      let jsonString = jsonMatch[0];
      // Remove only problematic control characters (keep newlines, tabs, carriage returns as they can be valid in JSON strings)
      // Remove: null, bell, backspace, form feed, vertical tab, and other control chars
      jsonString = jsonString.replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, "");

      // Try to parse, with better error handling
      let parsed;
      try {
        parsed = JSON.parse(jsonString);
      } catch (parseError) {
        // If parsing fails, try to fix common issues more carefully
        // Only escape newlines/tabs that are NOT already escaped and are inside string values
        // This is a more conservative approach
        try {
          // Remove any remaining problematic characters
          jsonString = jsonString
            .replace(/\r\n/g, "\\n") // Windows line endings
            .replace(/\r/g, "\\n") // Mac line endings
            .replace(/\n/g, "\\n"); // Unix line endings (but only if not already escaped)

          parsed = JSON.parse(jsonString);
        } catch (secondError) {
          console.error(
            "JSON parsing failed after sanitization:",
            secondError.message
          );
          console.error(
            "Problematic JSON (first 500 chars):",
            jsonString.substring(0, 500)
          );
          throw new Error(
            `Could not parse AI response as JSON: ${secondError.message}`
          );
        }
      }

      // Validate and enhance the ticket data
      parsed = validateAndCompleteTicket(
        parsed,
        userMessage,
        userEmail,
        requestSource
      );
      console.log("✅ AI-generated comprehensive ticket:", parsed);
      return parsed;
    }

    throw new Error("No JSON found in AI response");
  } catch (error) {
    console.error("AI ticket generation failed, using fallback:", error);
    return getFallbackCreateRequest(userMessage, userEmail, requestSource);
  }
}

function validateAndCompleteTicket(
  parsed,
  userMessage,
  userEmail,
  requestSource = null
) {
  // Map request source string to requesttypes_id
  const requestTypeMap = {
    email: 2,
    chat: 7,
    glpi: 8,
  };

  const normalizedSource = requestSource ? requestSource.toLowerCase() : null;
  const requestTypeId = normalizedSource
    ? requestTypeMap[normalizedSource]
    : null;

  // Determine submission text based on source
  let submissionText = "Submitted via AI Chat Interface";
  if (requestSource === "email") {
    submissionText = "Submitted via Email";
  } else if (requestSource === "chat") {
    submissionText = "Submitted via AI Chat Interface";
  } else if (requestSource === "glpi") {
    submissionText = "Submitted via GLPI Website";
  }

  // Determine team assignment
  const teamId = parsed._groups_id_assign || parsed._groups_assign_id || detectGroupFromCategory(parsed.itilcategories_id);
  
  // If ticket has a team assignment, it will be auto-assigned immediately
  // So set status to "Processing (assigned)" (2) instead of "New" (1)
  const initialStatus = teamId ? 2 : 1; // 2 = Processing (assigned), 1 = New

  // Ensure all critical fields are present with sensible defaults
  const defaults = {
    name: `Support Request: ${userMessage.substring(0, 70)}`,
    content: `Original request: "${userMessage}"\n\n${submissionText}`,
    status: initialStatus, // Processing if team assigned, New otherwise
    requesttypes_id: requestTypeId || 1,
    urgency: 3, // medium
    impact: 3, // medium
    priority: calculatePriority(parsed.urgency || 3, parsed.impact || 3),
    itilcategories_id: 12, // General IT
    _users_id_requester: userEmail,
    _groups_id_assign: teamId,
    type: 1, // incident
    actiontime: 30,
    global_validation: 1, // waiting approval
  };

  // Merge AI-generated fields with defaults
  const completed = {
    ...defaults,
    ...parsed,
    // Ensure critical fields are properly set
    name: (parsed.name || defaults.name).substring(0, 80),
    content: parsed.content || defaults.content,
    _users_id_requester: userEmail, // Always use the actual requester
    priority:
      parsed.priority ||
      calculatePriority(parsed.urgency || 3, parsed.impact || 3),
    // Override status if team is assigned (tickets are auto-assigned immediately)
    status: (parsed._groups_id_assign || parsed._groups_assign_id || teamId) ? (parsed.status || 2) : (parsed.status || 1),
    // Ensure team assignment is set
    _groups_id_assign: parsed._groups_id_assign || parsed._groups_assign_id || teamId,
  };

  // Ensure request source is set if provided (override AI if needed)
  if (requestTypeId) {
    completed.requesttypes_id = requestTypeId;
  }

  return completed;
}

function calculatePriority(urgency, impact) {
  // Priority calculation: urgency + impact (both 1-5 scale)
  const score = urgency + impact;

  if (score >= 9) return 6; // major
  if (score >= 8) return 5; // very high
  if (score >= 7) return 4; // high
  if (score >= 5) return 3; // medium
  if (score >= 3) return 2; // low
  return 1; // very low
}

function detectGroupFromCategory(categoryId) {
  // Map categories to appropriate teams
  const groupMapping = {
    1: 1, // VPN Access → Network Team
    2: 1, // Network Issues → Network Team
    3: 2, // Software Installation → Software Team
    4: 3, // Hardware Repair → Hardware Team
    5: 1, // Phone/Telecom → Network Team
    6: 2, // Permissions & Access → Software Team
    7: 2, // Database Issues → Software Team
    8: 1, // Server Issues → Network Team
    9: 2, // Security Incidents → Software Team
    10: 2, // Application Access/Onboarding → Software Team
    11: 2, // System Integration → Software Team
    12: 2, // General IT → Software Team (default)
  };

  return groupMapping[categoryId] || 2; // Default to Software Team
}

// Fallback function when AI generation fails
function getFallbackCreateRequest(
  userMessage,
  userEmail = "user@powergrid.com",
  requestSource = null
) {
  // Map request source string to requesttypes_id
  const requestTypeMap = {
    email: 2,
    chat: 7,
    glpi: 8,
  };

  const normalizedSource = requestSource ? requestSource.toLowerCase() : null;
  const requestTypeId = normalizedSource
    ? requestTypeMap[normalizedSource]
    : null;

  // Determine submission text based on source
  let submissionText = "Submitted via AI Chat Interface";
  if (normalizedSource === "email") {
    submissionText = "Submitted via Email";
  } else if (normalizedSource === "chat") {
    submissionText = "Submitted via AI Chat Interface";
  } else if (normalizedSource === "glpi") {
    submissionText = "Submitted via GLPI Website";
  }

  // Enhanced fallback with all required fields
  const fallback = {
    name: `Support Request: ${userMessage.substring(0, 70)}`,
    content: `Original request: "${userMessage}"\n\n${submissionText}`,
    status: 1,
    requesttypes_id: requestTypeId || 7, // Default to Chat
    urgency: 3,
    impact: 3,
    priority: calculatePriority(3, 3), // Medium urgency + medium impact = medium priority
    itilcategories_id: 12, // General IT
    _users_id_requester: userEmail,
    _groups_id_assign: detectGroupFromCategory(12), // General IT → Software Team
    type: 1,
    actiontime: 30,
    global_validation: 1,
  };

  return fallback;
}
