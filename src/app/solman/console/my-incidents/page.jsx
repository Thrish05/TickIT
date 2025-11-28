"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect, Suspense, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  Search,
  RefreshCw,
  User,
  MessageSquare,
  Paperclip,
  Info,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

function MyIncidentsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [activeTab, setActiveTab] = useState("conversation");
  const [searchTerm, setSearchTerm] = useState("");

  // Set up Supabase Realtime subscription and auto-refresh
  useEffect(() => {
    fetchTickets();

    if (!supabase) {
      console.warn(
        "My Incidents: Supabase client not available for realtime subscription"
      );
      // Fallback to polling if realtime is not available
      const interval = setInterval(fetchTickets, 15000);
      return () => clearInterval(interval);
    }

    console.log(
      "My Incidents: Setting up Realtime subscription for all Solman tickets"
    );

    // Set up Supabase Realtime subscription for solman_tickets table
    // Listen for INSERT, UPDATE, and DELETE events for ALL tickets (no filtering)
    const channel = supabase
      .channel(`solman_tickets_all`)
      .on(
        "postgres_changes",
        {
          event: "*", // Listen to all events (INSERT, UPDATE, DELETE)
          schema: "public",
          table: "solman_tickets",
          // No filter - listen to all Solman ticket changes
        },
        (payload) => {
          console.log(
            "My Incidents: Realtime event received:",
            payload.eventType,
            payload
          );

          // Refresh tickets list when changes occur
          if (
            payload.eventType === "INSERT" ||
            payload.eventType === "UPDATE" ||
            payload.eventType === "DELETE"
          ) {
            console.log(
              "My Incidents: Refreshing tickets after",
              payload.eventType
            );
            fetchTickets();

            // If a ticket was updated and it's currently selected, refresh its details
            // Use a closure-safe approach by checking the current selectedTicket state
            setSelectedTicket((current) => {
              if (
                current?.id === payload.new?.id &&
                payload.eventType === "UPDATE"
              ) {
                // Refresh the selected ticket details
                fetchTicketDetails(payload.new.id);
              }
              return current;
            });
          }
        }
      )
      .subscribe((status) => {
        console.log("My Incidents: Realtime subscription status:", status);
      });

    // Fallback: Auto-refresh every 30 seconds (less frequent since we have realtime)
    const interval = setInterval(fetchTickets, 30000);

    // Cleanup: unsubscribe from realtime and clear interval
    return () => {
      console.log("My Incidents: Cleaning up Realtime subscription");
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, []); // Only run once on mount - subscription handles all updates

  // Check if a ticket was just created
  useEffect(() => {
    const createdId = searchParams.get("created");
    if (createdId) {
      fetchTicketDetails(createdId);
    }
  }, [searchParams]);

  const fetchTickets = async () => {
    try {
      setLoading(true);
      // Get logged-in user from localStorage
      const userStr =
        typeof window !== "undefined"
          ? localStorage.getItem("tickit_user")
          : null;
      const user = userStr ? JSON.parse(userStr) : null;

      if (!user || !user.user_id) {
        console.error("User not found, cannot fetch tickets");
        setTickets([]);
        return;
      }

      console.log("My Incidents: Fetching tickets for user_id:", user.user_id);
      console.log("My Incidents: User object:", user);

      // Fetch ALL tickets from solman_tickets table (no filtering by assigned_to)
      // All users can view all Solman tickets in the organization
      const response = await fetch("/api/solman/tickets");
      const result = await response.json();

      console.log("My Incidents: API response:", result);
      console.log("My Incidents: Fetching all Solman tickets (no assigned_to filter)");

      if (response.ok) {
        const tickets = result.tickets || [];
        console.log(`My Incidents: Found ${tickets.length} tickets`);

        setTickets(tickets);
      } else {
        console.error("My Incidents: API error:", result);
        setTickets([]);
      }
    } catch (err) {
      console.error("Error fetching tickets:", err);
      setTickets([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchTicketDetails = async (id) => {
    try {
      const response = await fetch(`/api/solman/tickets/${id}`);
      const result = await response.json();

      if (response.ok) {
        setSelectedTicket(result.ticket);
        setActiveTab("conversation");
      }
    } catch (err) {
      console.error("Error fetching ticket details:", err);
    }
  };

  const filteredTickets = tickets.filter(
    (ticket) =>
      !searchTerm ||
      ticket.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ticket.id?.toString().includes(searchTerm)
  );

  const getStatusColor = (status) => {
    const colors = {
      New: "bg-blue-100 text-blue-800",
      "In Progress": "bg-yellow-100 text-yellow-800",
      Assigned: "bg-purple-100 text-purple-800",
      Resolved: "bg-green-100 text-green-800",
      Closed: "bg-gray-100 text-gray-800",
    };
    return colors[status] || "bg-gray-100 text-gray-800";
  };

  const getPriorityColor = (priority) => {
    const colors = {
      Critical: "bg-red-600 text-white",
      High: "bg-orange-500 text-white",
      Medium: "bg-yellow-500 text-white",
      Low: "bg-green-500 text-white",
    };
    return colors[priority] || "bg-gray-500 text-white";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50/30 to-blue-100">
      {/* SAP Fiori Header */}
      <header className="bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push("/solman/console")}
                className="p-2 hover:bg-white/10 rounded-lg transition"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="text-xl font-bold">SAP</div>
              <div className="flex items-center gap-2 px-3 py-1.5 bg-white/10 rounded-lg">
                <span>
                  My Incidents ({filteredTickets.length}{" "}
                  {filteredTickets.length === 1 ? "ticket" : "tickets"})
                </span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button className="p-2 hover:bg-white/10 rounded-lg transition">
                <Search className="w-5 h-5" />
              </button>
              <button className="p-2 hover:bg-white/10 rounded-lg transition">
                <User className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content - Master Detail Layout */}
      <main className="max-w-7xl mx-auto px-6 py-6">
        <div
          className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden flex"
          style={{ height: "calc(100vh - 200px)" }}
        >
          {/* Left Panel - Master List */}
          <div className="w-1/3 border-r border-gray-200 flex flex-col">
            {/* Search Bar */}
            <div className="p-4 border-b border-gray-200">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-900 placeholder:text-gray-600"
                />
                <button
                  onClick={fetchTickets}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1 hover:bg-gray-100 rounded"
                >
                  <RefreshCw className="w-4 h-4 text-gray-400" />
                </button>
              </div>
            </div>

            {/* Tickets List */}
            <div className="flex-1 overflow-y-auto">
              {loading ? (
                <div className="p-8 text-center text-gray-500">Loading...</div>
              ) : filteredTickets.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  No incidents found
                </div>
              ) : (
                filteredTickets.map((ticket) => (
                  <div
                    key={ticket.id}
                    onClick={() => fetchTicketDetails(ticket.id)}
                    className={`p-4 border-b border-gray-100 cursor-pointer hover:bg-blue-50 transition ${
                      selectedTicket?.id === ticket.id
                        ? "bg-blue-50 border-l-4 border-blue-600"
                        : ""
                    }`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <h3 className="font-medium text-gray-900 text-sm line-clamp-1">
                        {ticket.title || `Ticket #${ticket.id}`}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusColor(
                          ticket.status
                        )}`}
                      >
                        {ticket.status || "New"}
                      </span>
                      {ticket.priority && (
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-medium ${getPriorityColor(
                            ticket.priority
                          )}`}
                        >
                          {ticket.priority}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right Panel - Detail View */}
          <div className="flex-1 flex flex-col">
            {selectedTicket ? (
              <>
                {/* Detail Header */}
                <div className="p-6 border-b border-gray-200">
                  <h2 className="text-xl font-semibold text-gray-900 mb-2">
                    {selectedTicket.title || `Incident #${selectedTicket.id}`}
                  </h2>
                  <div className="flex items-center gap-3">
                    <span
                      className={`px-3 py-1 rounded text-sm font-medium ${getStatusColor(
                        selectedTicket.status
                      )}`}
                    >
                      {selectedTicket.status}
                    </span>
                    {selectedTicket.priority && (
                      <span
                        className={`px-3 py-1 rounded text-sm font-medium ${getPriorityColor(
                          selectedTicket.priority
                        )}`}
                      >
                        {selectedTicket.priority}
                      </span>
                    )}
                  </div>
                </div>

                {/* Tabs */}
                <div className="border-b border-gray-200 flex">
                  <button
                    onClick={() => setActiveTab("conversation")}
                    className={`px-6 py-3 text-sm font-medium border-b-2 transition ${
                      activeTab === "conversation"
                        ? "border-blue-600 text-blue-600"
                        : "border-transparent text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4" />
                      Conversation
                      <span className="bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full text-xs">
                        0
                      </span>
                    </div>
                  </button>
                  <button
                    onClick={() => setActiveTab("attachments")}
                    className={`px-6 py-3 text-sm font-medium border-b-2 transition ${
                      activeTab === "attachments"
                        ? "border-blue-600 text-blue-600"
                        : "border-transparent text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Paperclip className="w-4 h-4" />
                      Attachments
                      <span className="bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full text-xs">
                        0
                      </span>
                    </div>
                  </button>
                  <button
                    onClick={() => setActiveTab("details")}
                    className={`px-6 py-3 text-sm font-medium border-b-2 transition ${
                      activeTab === "details"
                        ? "border-blue-600 text-blue-600"
                        : "border-transparent text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Info className="w-4 h-4" />
                      Details
                    </div>
                  </button>
                </div>

                {/* Tab Content */}
                <div className="flex-1 overflow-y-auto p-6">
                  {activeTab === "conversation" && (
                    <div className="space-y-4">
                      <div className="flex items-start gap-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <User className="w-5 h-5 text-blue-600" />
                        </div>
                        <div className="flex-1">
                          <input
                            type="text"
                            placeholder="Post something here"
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 placeholder:text-gray-600"
                          />
                        </div>
                        <button className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition">
                          <svg
                            className="w-5 h-5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M9 5l7 7-7 7"
                            />
                          </svg>
                        </button>
                      </div>
                      <div className="text-center text-gray-500 py-8">
                        No data
                      </div>
                    </div>
                  )}

                  {activeTab === "attachments" && (
                    <div className="text-center text-gray-500 py-8">
                      No attachments
                    </div>
                  )}

                  {activeTab === "details" && (
                    <div className="space-y-6">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Description
                        </label>
                        <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                          <p className="text-gray-900 whitespace-pre-wrap">
                            {selectedTicket.description ||
                              "No description provided"}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-6">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Incident Type
                          </label>
                          <p className="text-gray-900">
                            {selectedTicket.incident_type || "N/A"}
                          </p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Requester
                          </label>
                          <p className="text-gray-900">
                            {selectedTicket.requester_name ||
                              selectedTicket.requester_email ||
                              "N/A"}
                          </p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Assigned To
                          </label>
                          <p className="text-gray-900">
                            {selectedTicket.assigned_to || "Unassigned"}
                          </p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Created
                          </label>
                          <p className="text-gray-900">
                            {selectedTicket.created_at
                              ? new Date(
                                  selectedTicket.created_at
                                ).toLocaleString()
                              : "N/A"}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-gray-500">
                Select an incident from the list to view details
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default function MyIncidentsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50/30 to-blue-100 flex items-center justify-center">
          <div className="text-gray-600">Loading...</div>
        </div>
      }
    >
      <MyIncidentsContent />
    </Suspense>
  );
}
