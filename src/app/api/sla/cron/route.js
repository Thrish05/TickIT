import { NextResponse } from "next/server";
import { slaEngine } from "@/services/sla-engine.service";

/**
 * POST /api/sla/cron
 * Cron endpoint to process all active tickets' SLA
 *
 * This should be called periodically (every 5 minutes) via:
 * - Vercel Cron Jobs
 * - External cron service (cron-job.org, etc.)
 * - Scheduled task
 *
 * Configured in vercel.json:
 * {
 *   "crons": [{
 *     "path": "/api/sla/cron",
 *     "schedule": "0,5,10,15,20,25,30,35,40,45,50,55 * * * *"
 *   }]
 * }
 */
export async function POST(request) {
  try {
    // Optional: Add authentication/authorization check
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    // Only require auth if CRON_SECRET is set
    if (cronSecret) {
      if (authHeader !== `Bearer ${cronSecret}`) {
        console.warn("❌ Unauthorized cron request - missing or invalid token");
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    console.log("🔄 Starting SLA cron job...");
    const startTime = Date.now();

    await slaEngine.processAllTicketsSla();

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`✅ SLA cron job completed in ${duration}s`);

    return NextResponse.json({
      success: true,
      message: "SLA cron job completed",
      duration: `${duration}s`,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("❌ SLA cron error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to run SLA cron job",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}

// Allow GET for manual testing
export async function GET(request) {
  return POST(request);
}
