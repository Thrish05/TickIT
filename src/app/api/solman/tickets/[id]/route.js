import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Server-side Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

const SOLMAN_TABLE = 'solman_tickets';

// GET /api/solman/tickets/[id] - Fetch ticket details by ID
export async function GET(request, { params }) {
  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: 'Ticket ID is required' },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from(SOLMAN_TABLE)
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Ticket not found' },
          { status: 404 }
        );
      }
      console.error('Error fetching Solman ticket:', error);
      return NextResponse.json(
        { error: 'Failed to fetch ticket', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      ticket: data
    });
  } catch (error) {
    console.error('Solman ticket GET error:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error.message },
      { status: 500 }
    );
  }
}

// PUT /api/solman/tickets/[id] - Update ticket
export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();

    if (!id) {
      return NextResponse.json(
        { error: 'Ticket ID is required' },
        { status: 400 }
      );
    }

    // Build update object (only include provided fields)
    // Always update the updated_at timestamp dynamically
    const currentTimestamp = new Date().toISOString();
    const updateData = {
      updated_at: currentTimestamp
    };

    // Allowed fields to update
    const allowedFields = [
      'title',
      'description',
      'status',
      'priority',
      'incident_type',
      'assigned_to',
      'category',
      'system_id',
      'component',
      'resolution',
      'resolution_notes',
      'comments'
    ];

    allowedFields.forEach(field => {
      if (body[field] !== undefined) {
        updateData[field] = typeof body[field] === 'string' 
          ? body[field].trim() 
          : body[field];
      }
    });

    // If no valid fields to update
    if (Object.keys(updateData).length === 1) {
      return NextResponse.json(
        { error: 'No valid fields to update' },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from(SOLMAN_TABLE)
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Ticket not found' },
          { status: 404 }
        );
      }
      console.error('Error updating Solman ticket:', error);
      return NextResponse.json(
        { error: 'Failed to update ticket', details: error.message },
        { status: 500 }
      );
    }

    // Send SMS notification to ticket requester when ticket is resolved (status = "Solved")
    if (updateData.status === "Solved" || data?.status === "Solved") {
      try {
        const ticketTitle = data.title || `Ticket #${id}`;
        let requesterPhone = null;
        let requesterName = null;

        // Get requester email from ticket
        const requesterEmail = data.requester_email;

        // Try to get phone number from users table by email
        if (requesterEmail) {
          const { data: user } = await supabase
            .from("users")
            .select("phone_number, full_name")
            .eq("email", requesterEmail)
            .single();

          if (user) {
            requesterPhone = user.phone_number;
            requesterName = user.full_name || requesterEmail;
          }
        }

        // Also try requester_name if phone wasn't found
        if (!requesterPhone && data.requester_name) {
          // Try to find by name (less reliable)
          const { data: userByName } = await supabase
            .from("users")
            .select("phone_number, full_name")
            .ilike("full_name", `%${data.requester_name}%`)
            .single();
          
          if (userByName?.phone_number) {
            requesterPhone = userByName.phone_number;
            requesterName = userByName.full_name || data.requester_name;
          }
        }

        if (requesterPhone) {
          // Send SMS to requester
          const smsMessage = `Your ticket "${ticketTitle}" (Ticket #${id}) has been resolved. Thank you for using our support service.`;
          
          const smsResult = await fast2smsService.sendSMS(
            requesterPhone,
            smsMessage,
            { route: "q" } // Quick transactional route
          );

          if (smsResult.success) {
            console.log(
              `📱 Resolution SMS sent to requester ${requesterName || requesterEmail || "Unknown"} (${requesterPhone}) for ticket ${id}`
            );
          } else {
            console.error(
              `❌ Failed to send resolution SMS: ${smsResult.error}`
            );
          }
        } else {
          console.warn(
            `⚠️ Skipping resolution SMS - requester has no phone number for ticket ${id}`
          );
        }
      } catch (smsError) {
        // Don't fail the ticket resolution if SMS fails
        console.error(
          `❌ Error sending resolution SMS (non-critical):`,
          smsError.message
        );
      }
    }

    return NextResponse.json({
      success: true,
      ticket: data,
      message: 'Ticket updated successfully'
    });
  } catch (error) {
    console.error('Solman ticket PUT error:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error.message },
      { status: 500 }
    );
  }
}

