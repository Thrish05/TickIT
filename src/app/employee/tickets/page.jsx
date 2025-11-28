"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Ticket,
  Mail,
  MessageSquare,
  Globe,
  Activity,
  CheckCircle2,
  AlertCircle,
  Clock,
  Calendar,
  User,
  RefreshCw,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { getUser } from "@/lib/auth";

// Helper functions
const getStatusColor = (statusLabel) => {
  const normalized = (statusLabel || "").toLowerCase();
  if (normalized.includes("processing") || normalized.includes("assigned")) {
    return "bg-orange-100 text-orange-700 border-orange-200";
  } else if (normalized.includes("pending")) {
    return "bg-orange-100 text-orange-700 border-orange-200";
  } else if (normalized.includes("solved")) {
    return "bg-green-100 text-green-700 border-green-200";
  } else if (normalized.includes("closed")) {
    return "bg-gray-100 text-gray-700 border-gray-200";
  } else if (normalized.includes("new")) {
    return "bg-blue-100 text-blue-700 border-blue-200";
  }
  return "bg-gray-100 text-gray-700 border-gray-200";
};

const getStatusIcon = (statusLabel) => {
  const normalized = (statusLabel || "").toLowerCase();
  if (normalized.includes("solved") || normalized.includes("closed")) {
    return CheckCircle2;
  } else if (
    normalized.includes("processing") ||
    normalized.includes("assigned") ||
    normalized.includes("pending")
  ) {
    return Clock;
  }
  return AlertCircle;
};

const getSourceIcon = (requesttypesId, requesttypesLabel) => {
  const label = (requesttypesLabel || "").toLowerCase();
  if (label.includes("solman")) return Activity;
  if (label.includes("chat")) return MessageSquare;
  if (label.includes("email")) return Mail;
  if (label.includes("glpi")) return Globe;

  const icons = {
    2: Mail,
    7: MessageSquare,
    8: Globe,
    9: Activity,
  };
  return icons[requesttypesId] || Globe;
};

const getSourceLabel = (requesttypesId, requesttypesLabel) => {
  if (requesttypesLabel) {
    // Handle "GLPI Website" -> "GLPI"
    if (requesttypesLabel === "GLPI Website") return "GLPI Website";
    return requesttypesLabel;
  }

  const sources = {
    2: "Email",
    7: "Chat",
    8: "GLPI Website",
    9: "Solman",
  };
  return sources[requesttypesId] || "Unknown";
};

const getPriorityLabel = (priorityId, priorityLabel) => {
  if (priorityLabel) return priorityLabel;

  const priorities = {
    1: "Very Low",
    2: "Low",
    3: "Medium",
    4: "High",
    5: "Very High",
  };
  return priorities[priorityId] || "Medium";
};

export default function EmployeeTicketsPage() {
  const router = useRouter();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const currentUser = getUser();
    setUser(currentUser);
  }, []);

  const fetchTickets = useCallback(async () => {
    const currentUser = getUser();
    if (!currentUser) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      const userGlpiId = currentUser.glpi_id;
      const userEmail = currentUser.email?.toLowerCase() || "";
      const userName = currentUser.full_name || currentUser.username || "";

      // Fetch tickets from ticket_details table - only tickets requested by this user
      const { data: ticketDetailsData, error: fetchError } = await supabase
        .from("ticket_details")
        .select(
          `
          *,
          users: _users_requester_id (
            user_id,
            username,
            email,
            full_name
          )
        `
        )
        .eq("_users_requester_id", userGlpiId)
        .order("created_at", { ascending: false });

      if (fetchError) {
        console.error("Supabase error fetching ticket_details:", fetchError);
      }

      // Fetch Solman tickets raised by this user
      const { data: solmanTicketsData, error: solmanError } = await supabase
        .from("solman_tickets")
        .select("*")
        .order("created_at", { ascending: false });

      if (solmanError) {
        console.error("Error fetching solman_tickets:", solmanError);
      }

      // Filter Solman tickets by requester
      const userSolmanTickets = (solmanTicketsData || []).filter((ticket) => {
        const ticketRequesterEmail = (
          ticket.requester_email || ""
        ).toLowerCase();
        const ticketRequesterName = (ticket.requester_name || "").toLowerCase();
        return (
          (userEmail && ticketRequesterEmail === userEmail) ||
          (userName && ticketRequesterName === userName.toLowerCase())
        );
      });

      // Normalize Solman tickets to match ticket_details structure
      const normalizedSolmanTickets = userSolmanTickets.map((ticket) => ({
        ...ticket,
        id: ticket.id,
        name: ticket.title || ticket.name,
        content: ticket.description || ticket.content || ticket.title,
        status_id:
          ticket.status === "New"
            ? 1
            : ticket.status === "Processing"
            ? 2
            : ticket.status === "Pending"
            ? 4
            : ticket.status === "Solved"
            ? 5
            : ticket.status === "Closed"
            ? 6
            : 1,
        status_label: ticket.status || "New",
        requesttypes_id: 9,
        requesttypes_label: "Solman",
        priority_id:
          ticket.priority === "Very High" || ticket.priority === "Critical"
            ? 5
            : ticket.priority === "High"
            ? 4
            : ticket.priority === "Medium"
            ? 3
            : ticket.priority === "Low"
            ? 2
            : ticket.priority === "Very Low"
            ? 1
            : 3,
        priority_label: ticket.priority || "Medium",
        itilcategory_label:
          ticket.category || ticket.incident_type || "Uncategorized",
        _users_id_assign: ticket.assigned_to,
        _users_requester_id: null,
        _users_requester_label:
          ticket.requester_name || ticket.requester_email || "Unknown",
        users:
          ticket.requester_name || ticket.requester_email
            ? {
                full_name: ticket.requester_name || ticket.requester_email,
                email: ticket.requester_email || null,
              }
            : null,
        _source: "solman",
        _is_solman: true,
      }));

      // Merge both ticket sources
      const allTickets = [
        ...(ticketDetailsData || []),
        ...normalizedSolmanTickets,
      ];

      // Sort by created_at (most recent first)
      allTickets.sort((a, b) => {
        const dateA = new Date(a.created_at);
        const dateB = new Date(b.created_at);
        return dateB - dateA;
      });

      setTickets(allTickets);
    } catch (error) {
      console.error("Error fetching tickets:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mounted && user) {
      fetchTickets();
    }
  }, [mounted, user, fetchTickets]);

  const handleTicketClick = (ticket) => {
    router.push(`/employee/tickets/${ticket.id}`);
  };

  if (!mounted || loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          <p className="mt-2 text-gray-500">Loading tickets...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col p-6 gap-4 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">My Tickets</h1>
          <p className="text-muted-foreground mt-1">
            View all your support tickets
          </p>
        </div>
        <button
          onClick={fetchTickets}
          disabled={loading}
          className="px-4 py-2 bg-muted hover:bg-muted/80 text-foreground rounded-lg transition-all text-sm font-medium flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Tickets List */}
      <div className="flex-1 overflow-y-auto">
        {tickets.length === 0 ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <Ticket className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">No tickets found</p>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-gray-200 divide-y divide-gray-200">
            {tickets.map((ticket, index) => {
              const StatusIcon = getStatusIcon(ticket.status_label);
              const SourceIcon = getSourceIcon(
                ticket.requesttypes_id,
                ticket.requesttypes_label
              );
              const sourceLabel = getSourceLabel(
                ticket.requesttypes_id,
                ticket.requesttypes_label
              );
              const priorityLabel = getPriorityLabel(
                ticket.priority_id,
                ticket.priority_label
              );

              const ticketDescription =
                ticket.content ||
                ticket.description ||
                ticket.content_text ||
                ticket.body ||
                "No description provided";

              return (
                <motion.div
                  key={ticket.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  onClick={() => handleTicketClick(ticket)}
                  className="p-5 hover:bg-gray-50 cursor-pointer transition-colors"
                >
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-base font-semibold text-gray-900">
                        #{ticket.id}
                      </span>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold border flex items-center gap-1.5 ${getStatusColor(
                          ticket.status_label
                        )}`}
                      >
                        <StatusIcon className="w-3.5 h-3.5" />
                        {ticket.status_label || "Unknown"}
                      </span>
                      <span className="px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200 flex items-center gap-1.5">
                        <SourceIcon className="w-3.5 h-3.5" />
                        {sourceLabel}
                      </span>
                    </div>
                  </div>

                  <h3 className="text-base font-semibold text-gray-900 mb-2">
                    {ticket.name || ticket.title || "Untitled Ticket"}
                  </h3>

                  {/* Only show issue description - extract from structured content */}
                  <div className="text-sm text-gray-600 leading-relaxed">
                    {(() => {
                      // Try to extract just the issue description if content is structured
                      const description = ticketDescription;

                      // Check if content has structured format
                      if (description.includes("ISSUE DESCRIPTION:")) {
                        const match = description.match(
                          /ISSUE DESCRIPTION:\s*(.+?)(?=SYMPTOMS:|IMPACT:|TROUBLESHOOTING ATTEMPTED:|SYSTEM DETAILS:|REQUESTED ACTION:|$)/is
                        );
                        if (match && match[1]) {
                          return match[1].trim();
                        }
                      }

                      // If not structured, show first 150 characters
                      return description.length > 150
                        ? description.substring(0, 150) + "..."
                        : description;
                    })()}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
