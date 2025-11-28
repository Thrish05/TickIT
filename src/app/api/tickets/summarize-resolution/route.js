import { NextResponse } from "next/server";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(request) {
  try {
    const { ticketContext } = await request.json();

    if (!ticketContext) {
      return NextResponse.json(
        { error: "Ticket context is required" },
        { status: 400 }
      );
    }

    // Directly call OpenAI for resolution summarization
    // This bypasses the pipeline and avoids KB/vector search
    const prompt = `Extract and summarize the resolution steps from the following ticket conversation. Provide a clear, step-by-step resolution summary that can be used as resolution notes:\n\n${ticketContext}\n\nPlease provide:\n1. A brief summary of the issue\n2. Detailed step-by-step resolution instructions\n3. Root cause (if identified)\n4. Key findings\nFormat the response as JSON with: summary, resolution_steps (array of steps with step number, description, and action_taken), root_cause, key_findings (array)`;

    const response = await openai.chat.completions.create({
      model: "gpt-4",
      temperature: 0.3,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 2000,
    });

    const content = response.choices[0].message.content.trim();

    return NextResponse.json({
      success: true,
      response: content,
    });
  } catch (error) {
    console.error("Error generating resolution summary:", error);
    return NextResponse.json(
      {
        error: "Failed to generate resolution summary",
        details: error.message,
      },
      { status: 500 }
    );
  }
}




