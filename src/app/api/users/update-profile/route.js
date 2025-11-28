import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

/**
 * POST /api/users/update-profile
 * Update user profile information (phone number only)
 * Note: Email is read-only and cannot be updated through this endpoint
 *
 * Body:
 * - user_id: User ID to update
 * - phone_number: New phone number (optional, 10 digits)
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { user_id, email, phone_number } = body;

    if (!user_id) {
      return NextResponse.json(
        { error: "user_id is required" },
        { status: 400 }
      );
    }

    // Email is read-only - ignore if provided, but log a warning
    if (email !== undefined) {
      console.warn(`Attempted email update for user ${user_id} - email is read-only`);
      // Don't return error, just ignore the email field
    }

    // Validate phone number if provided
    if (phone_number !== undefined && phone_number !== null) {
      const cleanedPhone = phone_number.trim().replace(/\D/g, "");
      if (cleanedPhone && cleanedPhone.length !== 10) {
        return NextResponse.json(
          { error: "Phone number must be exactly 10 digits" },
          { status: 400 }
        );
      }
    }

    // Check if user exists
    const { data: existingUser, error: fetchError } = await supabase
      .from("users")
      .select("user_id, email")
      .eq("user_id", user_id)
      .single();

    if (fetchError || !existingUser) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    // Build update object (email is read-only, only update phone)
    const updateData = {};
    if (phone_number !== undefined) {
      updateData.phone_number = phone_number
        ? phone_number.trim().replace(/\D/g, "")
        : null;
    }

    // If no valid fields to update, return error
    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: "No valid fields to update" },
        { status: 400 }
      );
    }

    // Update user
    const { data: updatedUser, error: updateError } = await supabase
      .from("users")
      .update(updateData)
      .eq("user_id", user_id)
      .select("user_id, email, phone_number, full_name, role, team_id")
      .single();

    if (updateError) {
      console.error("Error updating user profile:", updateError);
      return NextResponse.json(
        {
          error: "Failed to update profile",
          details: updateError.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Profile updated successfully",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Error in update-profile API:", error);
    return NextResponse.json(
      {
        error: "Failed to update profile",
        details: error.message,
      },
      { status: 500 }
    );
  }
}

