"use client";

import { useState, useEffect } from "react";
import { X, User, AlertCircle, Users, ArrowRight } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { getUser } from "@/lib/auth";

/**
 * ReassignModal Component
 *
 * Allows admins to reassign tickets to team members
 *
 * Props:
 * - ticket: Ticket object
 * - isOpen: Whether modal is open
 * - onClose: Callback to close modal
 * - onSuccess: Callback when reassignment succeeds
 */
export default function ReassignModal({ ticket, isOpen, onClose, onSuccess }) {
  const currentAdmin = getUser();
  const [teamMembers, setTeamMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [selectedMember, setSelectedMember] = useState(null);
  const [reason, setReason] = useState("");

  // Get current assignee info (fetch separately since they might be filtered out from teamMembers)
  const [currentAssigneeInfo, setCurrentAssigneeInfo] = useState(null);

  // Fetch team members when modal opens
  useEffect(() => {
    if (!isOpen || !ticket?._groups_assign_id) return;

    const fetchTeamMembers = async () => {
      try {
        setLoading(true);
        const { data: members, error: membersError } = await supabase
          .from("users")
          .select("user_id, full_name, email, is_team_head, is_available")
          .eq("team_id", ticket._groups_assign_id)
          .eq("is_available", true)
          .order("is_team_head", { ascending: false })
          .order("full_name");

        if (membersError) {
          console.error("Error fetching team members:", membersError);
          setTeamMembers([]);
        } else {
          // Filter out: Current admin (admin cannot reassign to themselves)
          // Note: We don't filter out current assignee separately because:
          // - If admin is current assignee, we already filter them out as admin
          // - If someone else is current assignee, we want to allow reassigning to them (in case of mistake)
          const filtered = (members || []).filter(
            (member) =>
              member.user_id && // Ensure user_id exists
              member.user_id !== currentAdmin?.user_id // Not the admin doing the reassignment
          );

          console.log("Team members fetched:", members?.length || 0);
          console.log("After filtering admin:", filtered.length);
          console.log("Current admin user_id:", currentAdmin?.user_id);
          console.log("Ticket assigned to:", ticket._users_id_assign);

          setTeamMembers(filtered);
        }
      } catch (error) {
        console.error("Error:", error);
        setTeamMembers([]);
      } finally {
        setLoading(false);
      }
    };

    fetchTeamMembers();
  }, [
    isOpen,
    ticket?._groups_assign_id,
    ticket?._users_id_assign,
    currentAdmin?.user_id,
  ]);

  // Reset form when modal closes
  useEffect(() => {
    if (!isOpen) {
      setSelectedMember(null);
      setReason("");
      setError(null);
    }
  }, [isOpen]);

  // Fetch current assignee info (fetch separately since they might be filtered out from teamMembers)
  useEffect(() => {
    if (!isOpen || !ticket?._users_id_assign) {
      setCurrentAssigneeInfo(null);
      return;
    }

    // Fetch current assignee info separately
    const fetchCurrentAssignee = async () => {
      try {
        const { data, error } = await supabase
          .from("users")
          .select("user_id, full_name, email")
          .eq("user_id", ticket._users_id_assign)
          .maybeSingle();

        if (!error && data) {
          setCurrentAssigneeInfo(data);
        } else {
          setCurrentAssigneeInfo({
            full_name: "Unknown",
            email: ticket._users_id_assign,
          });
        }
      } catch (error) {
        console.error("Error fetching current assignee:", error);
        setCurrentAssigneeInfo({
          full_name: "Unknown",
          email: ticket._users_id_assign,
        });
      }
    };

    fetchCurrentAssignee();
  }, [isOpen, ticket?._users_id_assign]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!selectedMember || !reason.trim()) {
      setError("Please select a team member and provide a reason");
      return;
    }

    // Additional validation: Prevent admin from reassigning to themselves
    if (selectedMember.user_id === currentAdmin?.user_id) {
      setError(
        "You cannot reassign a ticket to yourself. Please select a teammate."
      );
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      // Prepare request body
      const requestBody = {
        ticket_id: ticket.id,
        from_user_id: currentAdmin?.user_id, // Admin performing the reassignment
        to_user_id: selectedMember.user_id,
        reason: reason.trim(),
      };

      console.log("ReassignModal: Sending reassignment request:", {
        ticket_id: requestBody.ticket_id,
        from_user_id: requestBody.from_user_id,
        to_user_id: requestBody.to_user_id,
        has_reason: !!requestBody.reason,
      });

      // from_user_id should be the admin doing the reassignment, not the current assignee
      const response = await fetch("/api/tickets/reassign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });

      console.log(
        "ReassignModal: Response status:",
        response.status,
        response.statusText
      );

      let data;
      try {
        data = await response.json();
      } catch (jsonError) {
        // If response is not JSON, get text instead
        const text = await response.text();
        console.error("Reassignment API error - non-JSON response:", {
          status: response.status,
          statusText: response.statusText,
          text: text,
        });
        throw new Error(
          `Server error (${response.status}): ${text || response.statusText}`
        );
      }

      if (!response.ok) {
        // Log full error details for debugging
        console.error("Reassignment API error:", {
          status: response.status,
          statusText: response.statusText,
          error: data?.error,
          details: data?.details,
          message: data?.message,
          fullResponse: data,
        });

        // Show detailed error message - check multiple possible error fields
        const errorMessage =
          data?.error ||
          data?.details ||
          data?.message ||
          `Failed to reassign ticket (${response.status})`;
        throw new Error(errorMessage);
      }

      // Check for success field if response is ok
      if (data.success === false) {
        const errorMessage =
          data?.error ||
          data?.details ||
          data?.message ||
          "Failed to reassign ticket";
        throw new Error(errorMessage);
      }

      // Success
      if (onSuccess) {
        onSuccess(data);
      }
      onClose();
    } catch (err) {
      console.error("Error reassigning ticket:", err);
      setError(err.message || "Failed to reassign ticket. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || !ticket) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Users className="w-6 h-6" />
            <div>
              <h2 className="text-2xl font-bold">Reassign Ticket</h2>
              <p className="text-blue-100 text-sm mt-1">
                Ticket #{ticket.id}: {ticket.name?.substring(0, 50)}
                {ticket.name?.length > 50 ? "..." : ""}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-red-800 font-medium">Error</p>
                <p className="text-red-600 text-sm">{error}</p>
              </div>
            </div>
          )}

          {/* Current Assignee */}
          {currentAssigneeInfo && (
            <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
              <p className="text-sm font-medium text-gray-700 mb-2">
                Current Assignee:
              </p>
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-gray-500" />
                <span className="text-gray-900">
                  {currentAssigneeInfo.full_name || currentAssigneeInfo.email}
                </span>
              </div>
            </div>
          )}

          <div className="space-y-6">
            {/* Select Team Member */}
            <div>
              <label
                htmlFor="team_member"
                className="block text-sm font-semibold text-gray-700 mb-2"
              >
                Assign To <span className="text-red-500">*</span>
              </label>
              <p className="text-xs text-gray-500 mb-2">
                Select a team member from{" "}
                {ticket._groups_assign_label || "the team"}
              </p>
              {loading ? (
                <div className="px-4 py-3 border border-gray-300 rounded-lg text-sm text-gray-500">
                  Loading team members...
                </div>
              ) : teamMembers.length === 0 ? (
                <div className="px-4 py-3 border border-gray-300 rounded-lg text-sm text-red-500">
                  <p className="font-medium mb-1">
                    No available team members found
                  </p>
                  <p className="text-xs text-gray-600">
                    {currentAdmin?.user_id === ticket._users_id_assign
                      ? "You are currently assigned to this ticket. Add more team members to reassign it."
                      : "There are no other available team members in this team to reassign to."}
                  </p>
                </div>
              ) : (
                <select
                  id="team_member"
                  value={selectedMember?.user_id || ""}
                  onChange={(e) => {
                    const member = teamMembers.find(
                      (m) => m.user_id === e.target.value
                    );
                    setSelectedMember(member);
                  }}
                  required
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                >
                  <option value="">Select a team member...</option>
                  {teamMembers.map((member) => (
                    <option key={member.user_id} value={member.user_id}>
                      {member.full_name || member.email}
                      {member.is_team_head ? " (Team Head)" : ""}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Reason */}
            <div>
              <label
                htmlFor="reason"
                className="block text-sm font-semibold text-gray-700 mb-2"
              >
                Reason for Reassignment <span className="text-red-500">*</span>
              </label>
              <p className="text-xs text-gray-500 mb-2">
                Explain why this ticket is being reassigned
              </p>
              <textarea
                id="reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={4}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none text-black"
                placeholder="Example: Member has more experience with this type of issue"
              />
              {!reason.trim() && (
                <p className="text-xs text-red-500 mt-1">
                  This field is required
                </p>
              )}
            </div>
          </div>

          {/* Footer - Inside form so submit button works */}
          <div className="border-t border-gray-200 mt-6 pt-6 flex items-center justify-between">
            <p className="text-sm text-gray-600">
              <AlertCircle className="w-4 h-4 inline mr-1" />
              The new assignee will see this ticket in their Support Dashboard
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!selectedMember || !reason.trim() || submitting}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2 font-medium cursor-pointer"
              >
                {submitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Reassigning...
                  </>
                ) : (
                  <>
                    <ArrowRight className="w-4 h-4" />
                    Reassign Ticket
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
