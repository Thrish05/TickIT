import { NextResponse } from "next/server";
import { emailService } from "@/services/email-pipeline.service";

/**
 * POST /api/email/send
 * Send an email notification
 *
 * Body:
 * - to: Recipient email address
 * - subject: Email subject
 * - body: Email body (plain text)
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { to, subject, body: emailBody } = body;

    if (!to || !subject || !emailBody) {
      return NextResponse.json(
        { error: "Missing required fields: to, subject, body" },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(to)) {
      return NextResponse.json(
        { error: "Invalid email address" },
        { status: 400 }
      );
    }

    try {
      await emailService.sendEmail(to, subject, emailBody);
      return NextResponse.json({
        success: true,
        message: "Email sent successfully",
      });
    } catch (emailError) {
      console.error("Error sending email:", emailError);
      return NextResponse.json(
        {
          error: "Failed to send email",
          details: emailError.message,
        },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("Error in email send API:", error);
    return NextResponse.json(
      {
        error: "Failed to send email",
        details: error.message,
      },
      { status: 500 }
    );
  }
}


