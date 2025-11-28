/**
 * SAP Test Queries for Chatbot
 *
 * Use these queries in the chatbot to test SAP ticket detection and routing
 */

const sapTestQueries = [
  // Basic SAP Issues
  {
    category: "Basic SAP Access",
    queries: [
      "I can't login to SAP system",
      "SAP login is not working",
      "Unable to access SAP",
      "SAP system is down",
      "I'm locked out of SAP",
    ],
  },

  // SAP Module-Specific
  {
    category: "SAP FICO (Finance)",
    queries: [
      "SAP FICO module is showing errors",
      "I can't access financial reports in SAP FICO",
      "SAP FICO transaction is failing",
      "Financial data not loading in SAP FICO",
      "SAP FICO report generation error",
    ],
  },

  {
    category: "SAP MM (Material Management)",
    queries: [
      "SAP MM module not responding",
      "Can't create purchase orders in SAP MM",
      "SAP MM material master data issue",
      "SAP MM transaction code not working",
    ],
  },

  {
    category: "SAP SD (Sales & Distribution)",
    queries: [
      "SAP SD sales order creation error",
      "SAP SD delivery document issue",
      "Can't process sales orders in SAP SD",
      "SAP SD pricing not calculating correctly",
    ],
  },

  {
    category: "SAP HCM (Human Capital Management)",
    queries: [
      "SAP HCM payroll processing error",
      "Employee data not syncing in SAP HCM",
      "SAP HCM attendance module issue",
      "Can't access employee records in SAP HCM",
    ],
  },

  {
    category: "SAP BW (Business Warehouse)",
    queries: [
      "SAP BW reports are not loading",
      "SAP BW data extraction failed",
      "SAP BW query performance is slow",
      "Can't access SAP BW reports",
    ],
  },

  {
    category: "SAP Basis",
    queries: [
      "SAP Basis system configuration issue",
      "SAP Basis user authorization problem",
      "SAP Basis transport request failed",
      "SAP Basis system performance degraded",
    ],
  },

  // SolMan (Solution Manager)
  {
    category: "SolMan / Solution Manager",
    queries: [
      "SolMan is not accessible",
      "Solution Manager login failed",
      "Can't access SolMan dashboard",
      "SolMan system is slow",
      "SolMan reports are not generating",
    ],
  },

  // ERP General
  {
    category: "ERP General",
    queries: [
      "ERP system is down",
      "Can't access ERP application",
      "ERP login credentials not working",
      "ERP system performance is poor",
      "Business software is not responding",
    ],
  },

  // SAP Transactions
  {
    category: "SAP Transactions",
    queries: [
      "SAP transaction code ME21N is not working",
      "Can't execute SAP transaction",
      "SAP transaction is timing out",
      "SAP transaction error message appearing",
      "SAP transaction screen is blank",
    ],
  },

  // SAP Workflows
  {
    category: "SAP Workflows",
    queries: [
      "SAP workflow is stuck",
      "SAP workflow approval not working",
      "Can't complete SAP workflow step",
      "SAP workflow notification not received",
    ],
  },

  // SAP Reports
  {
    category: "SAP Reports",
    queries: [
      "SAP report is not generating",
      "SAP report data is incorrect",
      "Can't export SAP report",
      "SAP report is taking too long to load",
    ],
  },

  // SAP Integration
  {
    category: "SAP Integration",
    queries: [
      "SAP system integration failed",
      "SAP interface is not working",
      "Data not syncing between SAP and other systems",
      "SAP API connection error",
    ],
  },

  // Mixed Scenarios
  {
    category: "Complex SAP Issues",
    queries: [
      "I'm getting error messages in SAP FICO when trying to run financial reports",
      "SAP MM purchase order creation is failing with authorization error",
      "SAP SD sales order workflow is stuck and not processing",
      "SAP HCM employee data is not updating correctly",
      "SolMan dashboard is showing incorrect system status",
    ],
  },

  // Edge Cases (Should still detect as SAP)
  {
    category: "Edge Cases",
    queries: [
      "Having trouble with the SAP system",
      "SAP-related issue affecting my work",
      "Need help with enterprise application access",
      "Business software error preventing work completion",
      "ERP system login credentials expired",
    ],
  },
];

// Display all test queries
console.log("🧪 SAP Test Queries for Chatbot\n");
console.log("=".repeat(60));

sapTestQueries.forEach((category, index) => {
  console.log(`\n${index + 1}. ${category.category}`);
  console.log("-".repeat(60));
  category.queries.forEach((query, qIndex) => {
    console.log(`   ${qIndex + 1}. "${query}"`);
  });
});

console.log("\n" + "=".repeat(60));
console.log("\n💡 How to Test:");
console.log("1. Go to chatbot interface");
console.log("2. Copy and paste any query above");
console.log("3. Verify:");
console.log("   ✅ Ticket created with ID >= 90000");
console.log("   ✅ Routed to Software Team");
console.log("   ✅ Assigned to Software Team member");
console.log("   ✅ Appears in assigned employee's 'My Incidents'");
console.log("   ✅ NOT created in GLPI");
console.log("\n📝 Note: These queries should all be detected as SAP tickets");
console.log("   and created directly in Supabase (skipping GLPI).\n");

// Export for use in other scripts
export { sapTestQueries };
