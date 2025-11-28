"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import TicketStats from "./dashboard/TicketStats";
import SearchOptions from "./dashboard/SearchOptions";
import TicketOverlay from "./dashboard/TicketOverlay";
import { supabase } from "@/lib/supabaseClient";
import { clearUser, getUser } from "@/lib/auth";
import { BookCopy } from "lucide-react";

/**
 * NOTE:
 * - UI (structure & classNames) preserved exactly.
 * - Internal improvements: useMemo/useCallback, helper utilities, safer guards,
 *   reduced recomputation, clearer variable names.
 */

const user = getUser();
/* -----------------------------
   Helper utilities (keeps logic out of JSX)
   ----------------------------- */
const formatTime = (isoOrString) => {
  try {
    const d = new Date(isoOrString);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
};

const statusToDotClass = (status) => {
  const normalizedStatus = status?.toLowerCase() || "";
  // Map database status labels to UI colors
  if (normalizedStatus.includes("new") || normalizedStatus.includes("open")) {
    return "bg-green-500";
  } else if (
    normalizedStatus.includes("progress") ||
    normalizedStatus.includes("processing") ||
    normalizedStatus.includes("assigned") ||
    normalizedStatus.includes("planned")
  ) {
    return "bg-blue-500";
  } else if (
    normalizedStatus.includes("solved") ||
    normalizedStatus.includes("resolved")
  ) {
    return "bg-gray-500";
  } else if (
    normalizedStatus.includes("closed") ||
    normalizedStatus.includes("pending")
  ) {
    return "bg-purple-500";
  }
  return "bg-gray-500"; // default
};

const urgencyBadgeClass = (urgency) =>
  urgency >= 4
    ? "bg-destructive/10 text-destructive"
    : urgency >= 3
    ? "bg-accent text-accent-foreground"
    : "bg-primary/10 text-primary";

/* -----------------------------
   Main Component
   ----------------------------- */
export default function EmployeeDashboard() {
  const router = useRouter();
  // Tickets state: default to empty array, will be populated from database
  const [tickets, setTickets] = useState([]);

  // Loading state
  const [loading, setLoading] = useState(true);

  // Error state
  const [error, setError] = useState(null);

  // Search results shown in list - initialized from tickets
  const [searchResults, setSearchResults] = useState([]);

  // Selected ticket for overlay

  // Time range filter for stats cards
  const [statsTimeRange, setStatsTimeRange] = useState("all"); // '24h', '7days', '30days', 'all'

  // Time range filter for search section (only filters displayed results)
  const [searchTimeRange, setSearchTimeRange] = useState("all"); // '24h', '7days', '30days', 'all'

  /* -----------------------------
     Helper function to filter tickets by time range
     ----------------------------- */
  const filterTicketsByTimeRange = useCallback((ticketList, range) => {
    if (!ticketList || ticketList.length === 0) return [];

    // If range is "all", return all tickets without date filtering
    if (range === "all") {
      return ticketList;
    }

    const now = new Date();
    let startDate = new Date();
    switch (range) {
      case "24h":
        startDate.setHours(now.getHours() - 24);
        break;
      case "7days":
        startDate.setDate(now.getDate() - 7);
        break;
      case "30days":
        startDate.setDate(now.getDate() - 30);
        break;
      default:
        startDate.setDate(now.getDate() - 7);
    }

    return ticketList.filter((ticket) => {
      const ticketDate = new Date(ticket.created_at);
      return ticketDate >= startDate;
    });
  }, []);

  /* -----------------------------
     Derived stats (memoized to avoid recompute on every render)
     - filtered by statsTimeRange
     ----------------------------- */
  const stats = useMemo(() => {
    const filteredTickets = filterTicketsByTimeRange(tickets, statsTimeRange);
    return filteredTickets.reduce(
      (acc, t) => {
        acc.total++;
        // Support both schema and legacy status fields
        // Map database status labels to UI status categories
        const status = t.status_label || t.status || "";
        const normalizedStatus = status.toLowerCase();
        if (
          normalizedStatus.includes("new") ||
          normalizedStatus.includes("open")
        ) {
          acc.open++;
        } else if (
          normalizedStatus.includes("in-progress") ||
          normalizedStatus.includes("process") ||
          normalizedStatus.includes("assigned") ||
          normalizedStatus.includes("planned")
        ) {
          acc.inProgress++;
        } else if (
          normalizedStatus.includes("solved") ||
          normalizedStatus.includes("resolved")
        ) {
          acc.resolved++;
        } else if (normalizedStatus.includes("closed")) {
          acc.closed++;
        } else if (normalizedStatus.includes("pending")) {
          acc.pending++;
        }
        return acc;
      },
      { open: 0, inProgress: 0, pending: 0, resolved: 0, closed: 0, total: 0 }
    );
  }, [tickets, statsTimeRange, filterTicketsByTimeRange]);

  /* -----------------------------
     recentTickets derived (memoized)
     - preserves original "last 4" behavior (slice 0..4)
     - filtered by statsTimeRange to show recent tickets matching stats view
     ----------------------------- */
  const recentTickets = useMemo(() => {
    const filteredTickets = filterTicketsByTimeRange(tickets, statsTimeRange);
    return filteredTickets.slice(0, 4);
  }, [tickets, statsTimeRange, filterTicketsByTimeRange]);

  /* -----------------------------
     Fetch tickets from Supabase database
     - loads tickets on component mount
     - handles loading and error states
     ----------------------------- */
  useEffect(() => {
    // Get user outside fetchTickets so it's available for cleanup
    const currentUser = getUser();

    const fetchTickets = async () => {
      if (!supabase) {
        console.error("Supabase client not configured");
        setError(
          "Database connection not configured. Please check your environment variables."
        );
        setTickets([]);
        setSearchResults([]);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        if (!currentUser) {
          console.warn("User not available, skipping ticket fetch");
          setTickets([]);
          setSearchResults([]);
          setError(null);
          setLoading(false);
          return;
        }

        // Get user's glpi_id for filtering
        const userGlpiId = currentUser.glpi_id;

        if (!userGlpiId) {
          console.warn("User glpi_id not available, skipping ticket fetch");
          setTickets([]);
          setSearchResults([]);
          setError(null);
          setLoading(false);
          return;
        }

        // Fetch tickets from ticket_details table - only tickets requested by this user
        const { data: ticketDetailsData, error: fetchError } = await supabase
          .from("ticket_details")
          .select(
            `
            *,
            requester: _users_requester_id (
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
          throw fetchError;
        }

        // Fetch Solman tickets raised by this user
        // Match by requester_email or requester_name
        const userEmail = currentUser.email?.toLowerCase() || "";
        const userName = currentUser.full_name || currentUser.username || "";

        const { data: solmanTicketsData, error: solmanError } = await supabase
          .from("solman_tickets")
          .select("*")
          .order("created_at", { ascending: false });

        if (solmanError) {
          console.error("Error fetching solman_tickets:", solmanError);
        }

        // Filter Solman tickets by requester (email or name matching current user)
        const userSolmanTickets = (solmanTicketsData || []).filter((ticket) => {
          const ticketRequesterEmail = (
            ticket.requester_email || ""
          ).toLowerCase();
          const ticketRequesterName = (
            ticket.requester_name || ""
          ).toLowerCase();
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
          requesttypes_id: 8, // GLPI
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
          _users_requester_id: null, // Solman tickets don't have this field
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

        console.log(
          "EmployeeDashboard: Loading tickets for employee (all time)"
        );
        console.log(
          `EmployeeDashboard: Found ${
            ticketDetailsData?.length || 0
          } ticket_details (filtered by requester glpi_id: ${userGlpiId}) and ${
            normalizedSolmanTickets.length
          } solman_tickets (total: ${allTickets.length} tickets)`
        );
        setTickets(allTickets);

        // Log ticket assignments for debugging
        if (allTickets.length > 0) {
          console.log("EmployeeDashboard: Ticket assignments:");
          allTickets.forEach((t) => {
            console.log(
              `  Ticket #${t.id}: ${t.name} (${t._source || "ticket_details"})`
            );
            console.log(
              `    Requester ID: ${
                t._users_requester_id || t._users_requester_label || "N/A"
              }`
            );
            console.log(
              `    Assigned to: ${t._users_id_assign || "Unassigned"}`
            );
            console.log(`    Status: ${t.status_label || t.status_id}`);
            console.log(`    Updated: ${t.updated_at || t.created_at}`);
          });
        } else {
          console.log("EmployeeDashboard: No tickets found");
        }
        // Initialize search results with time filter applied
        const filteredForSearch = filterTicketsByTimeRange(
          allTickets,
          searchTimeRange
        );
        setSearchResults(filteredForSearch);

        if (allTickets.length === 0) {
          setError(null); // No error, just no data
        }
      } catch (err) {
        console.error("Error fetching tickets:", err);
        // Better error message extraction
        const errorMessage =
          err?.message ||
          err?.error_description ||
          err?.code ||
          JSON.stringify(err) ||
          "Unknown error";
        setError(`Failed to load tickets: ${errorMessage}`);
        // Set empty arrays instead of mock data
        setTickets([]);
        setSearchResults([]);
      } finally {
        setLoading(false);
      }
    };

    if (!currentUser) {
      console.warn(
        "User not available, skipping ticket fetch and subscriptions"
      );
      setTickets([]);
      setSearchResults([]);
      setError(null);
      setLoading(false);
      return;
    }

    // Variables to store cleanup functions
    let interval = null;
    let ticketSubscription = null;

    // Fetch tickets and set up subscriptions
    fetchTickets();

    // Auto-refresh every 30 seconds to catch reassignments and status updates
    interval = setInterval(fetchTickets, 30000);

    // Real-time subscription for ticket_details updates
    ticketSubscription = supabase
      .channel(`employee-ticket-updates`)
      .on(
        "postgres_changes",
        {
          event: "*", // Listen to ALL events (INSERT, UPDATE, DELETE)
          schema: "public",
          table: "ticket_details",
        },
        (payload) => {
          console.log(
            "EmployeeDashboard: Real-time ticket_details update detected:",
            {
              event: payload.eventType,
              ticketId: payload.new?.id || payload.old?.id,
            }
          );

          // Force immediate refresh when any change is detected
          console.log(
            "EmployeeDashboard: Refreshing tickets due to real-time update..."
          );
          fetchTickets();
        }
      )
      .subscribe();

    // Real-time subscription for solman_tickets updates
    const solmanSubscription = supabase
      .channel(`employee-solman-ticket-updates`)
      .on(
        "postgres_changes",
        {
          event: "*", // Listen to ALL events (INSERT, UPDATE, DELETE)
          schema: "public",
          table: "solman_tickets",
        },
        (payload) => {
          console.log(
            "EmployeeDashboard: Real-time solman_tickets update detected:",
            {
              event: payload.eventType,
              ticketId: payload.new?.id || payload.old?.id,
            }
          );

          // Force immediate refresh when any change is detected
          console.log(
            "EmployeeDashboard: Refreshing tickets due to Solman ticket update..."
          );
          fetchTickets();
        }
      )
      .subscribe();

    console.log(
      "EmployeeDashboard: Real-time subscription active (listening to all ticket updates)"
    );

    // Cleanup function
    return () => {
      if (interval) {
        clearInterval(interval);
      }
      if (ticketSubscription) {
        ticketSubscription.unsubscribe();
      }
    };
  }, []); // Fetch once on mount, then auto-refresh and real-time updates

  /* -----------------------------
     Update search results when searchTimeRange changes
     ----------------------------- */
  useEffect(() => {
    if (tickets.length > 0) {
      const filtered = filterTicketsByTimeRange(tickets, searchTimeRange);
      setSearchResults(filtered);
    }
  }, [searchTimeRange, tickets, filterTicketsByTimeRange]);
  console.log("Tickets", tickets);
  /* -----------------------------
     Search handler (useCallback)
     - optimized and clearer than many if/else chains
     ----------------------------- */
  const handleSearch = useCallback(
    (searchType, query = "") => {
      setLoading(true);

      if (!tickets || tickets.length === 0) {
        setSearchResults([]);
        setLoading(false);
        return;
      }

      // First filter by searchTimeRange
      let results = filterTicketsByTimeRange(tickets, searchTimeRange);

      const q = (query || "").trim().toLowerCase();

      if (searchType === "all") {
        // Results already filtered by searchTimeRange, no additional filtering needed
      } else if (searchType === "status") {
        if (q === "") {
          // Results already filtered by searchTimeRange
        } else {
          results = results.filter((t) => {
            const status = t.status_label || t.status || "";
            const normalizedStatus = status.toLowerCase();

            // Handle multiple possible status values for each filter
            if (q === "new" || q === "open") {
              return (
                normalizedStatus.includes("new") ||
                normalizedStatus.includes("open")
              );
            } else if (q === "in progress") {
              return (
                normalizedStatus.includes("progress") ||
                normalizedStatus.includes("processing") ||
                normalizedStatus.includes("assigned") ||
                normalizedStatus.includes("planned")
              );
            } else if (q === "solved" || q === "resolved") {
              return (
                normalizedStatus.includes("solved") ||
                normalizedStatus.includes("resolved")
              );
            } else if (q === "closed") {
              return normalizedStatus.includes("closed");
            } else {
              return normalizedStatus === q;
            }
          });
        }
      } else if (q !== "") {
        // Your existing search logic for title, category, requester
        const matchers = {
          title: (t) => t.name?.toLowerCase().includes(q),
          category: (t) => {
            const category = t.itilcategory_label || t.category || "";
            return category.toLowerCase().includes(q);
          },
          requester: (t) => {
            const requester = t._users_requester_label || t.requester || "";
            return requester.toLowerCase().includes(q);
          },
        };

        const fn = matchers[searchType];
        if (fn) {
          results = results.filter(fn);
        } else {
          results = results.filter((t) => {
            const category = t.itilcategory_label || t.category || "";
            const requester = t._users_requester_label || t.requester || "";
            return (
              t.name?.toLowerCase().includes(q) ||
              category.toLowerCase().includes(q) ||
              requester.toLowerCase().includes(q)
            );
          });
        }
      }

      setSearchResults(results);
      setLoading(false);
    },
    [tickets, searchTimeRange, filterTicketsByTimeRange]
  );
  /* -----------------------------
     Small handlers (wrapped in useCallback for stable refs)
     ----------------------------- */
  const handleTicketClick = useCallback(
    (ticket) => {
      router.push(`/employee/tickets/${ticket.id}`);
    },
    [router]
  );

  const handleLogout = async () => {
    try {
      await supabase?.auth?.signOut();
    } catch (error) {
      console.error("Logout error", error);
    } finally {
      // Clear localStorage
      if (typeof window !== "undefined") {
        localStorage.clear();
      }
      router.push("/login");
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 lg:p-6 w-full overflow-hidden">
      {/* Time Range Filter */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">My Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            View and manage your support tickets
          </p>
        </div>
        <select
          value={statsTimeRange}
          onChange={(e) => setStatsTimeRange(e.target.value)}
          className="cursor-pointer text-foreground text-sm bg-card border border-border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
        >
          <option value="all">All Time</option>
          <option value="24h">Last 24 hours</option>
          <option value="7days">Last 7 days</option>
          <option value="30days">Last 30 days</option>
        </select>
      </div>

      {/* Error Message */}
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 p-3 sm:p-4 bg-destructive/10 border border-destructive/20 rounded-lg sm:rounded-xl text-xs sm:text-sm text-destructive-foreground"
        >
          <strong>Error:</strong> {error}
        </motion.div>
      )}

      {/* Empty State Message */}
      {!loading && !error && tickets.length === 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 p-4 sm:p-6 bg-muted border border-border rounded-lg sm:rounded-xl text-center"
        >
          <p className="text-foreground font-medium text-sm sm:text-base">
            No tickets found.
          </p>
          <p className="text-muted-foreground text-xs sm:text-sm mt-2">
            Try selecting a different time range or create a new ticket.
          </p>
        </motion.div>
      )}

      {/* Ticket Stats at the top */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="mb-4 sm:mb-6 md:mb-8"
      >
        <TicketStats stats={stats} loading={loading} />
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
        {/* Left Column - Recent Activity */}
        <div className="lg:col-span-4 order-2 lg:order-1">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="bg-card rounded-xl sm:rounded-2xl border border-border shadow-lg p-4 sm:p-6 h-fit"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm sm:text-base font-semibold text-foreground">
                Recent Activity
              </h3>
              <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-full">
                Last 24h
              </span>
            </div>
            <div className="space-y-3 sm:space-y-4">
              {recentTickets.map((ticket, index) => {
                // Map database schema fields with fallback to legacy fields
                const status = ticket.status_label || ticket.status || "Open";
                const assignedTeam =
                  ticket._groups_assign_label || ticket.assigned_team || "";
                const urgencyId = ticket.urgency_id || ticket.urgency;

                return (
                  <motion.div
                    key={ticket.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 + index * 0.1 }}
                    className="flex items-center gap-2 sm:gap-3 p-2 sm:p-3 hover:bg-muted/50 rounded-lg sm:rounded-xl transition-all duration-200 group cursor-pointer"
                    onClick={() => handleTicketClick(ticket)}
                  >
                    <div
                      className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full flex-shrink-0 ${statusToDotClass(
                        status
                      )}`}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-medium text-foreground truncate group-hover:text-primary transition-colors">
                        {ticket.name}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {assignedTeam || "Unassigned"} •{" "}
                        {formatTime(ticket.created_at)}
                      </p>
                    </div>
                    {urgencyId && (
                      <span
                        className={`px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full text-xs font-medium whitespace-nowrap flex-shrink-0 ${urgencyBadgeClass(
                          urgencyId
                        )}`}
                      >
                        U{urgencyId}
                      </span>
                    )}
                  </motion.div>
                );
              })}
            </div>

            {/* View All Button */}
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="w-full mt-3 sm:mt-4 px-4 py-2 bg-muted hover:bg-muted/80 text-foreground rounded-lg sm:rounded-xl transition-all duration-200 text-xs sm:text-sm font-medium"
            >
              View All Activity
            </motion.button>
          </motion.div>
        </div>

        {/* Right Column - Main Search Interface */}
        <div className="lg:col-span-8 order-1 lg:order-2">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="bg-card rounded-xl sm:rounded-2xl border border-border shadow-lg p-3 sm:p-4 md:p-6 flex flex-col min-h-[500px] max-h-[calc(100vh-12rem)] sm:max-h-[calc(100vh-14rem)] md:max-h-[calc(100vh-16rem)] lg:max-h-[calc(100vh-10rem)] xl:max-h-[calc(100vh-8rem)]"
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-2 sm:mb-3 gap-2 sm:gap-3 flex-shrink-0">
              <div className="flex-1 min-w-0">
                <h2 className="text-base sm:text-lg md:text-xl font-semibold text-foreground">
                  Ticket Search & Management
                </h2>
                <p className="text-muted-foreground text-xs sm:text-sm mt-0.5 hidden sm:block">
                  Find and manage support tickets efficiently
                </p>
              </div>
              <div className="flex w-full sm:w-auto">
                <select
                  value={searchTimeRange}
                  onChange={(e) => setSearchTimeRange(e.target.value)}
                  className="cursor-pointer text-foreground text-xs sm:text-sm bg-card border border-border rounded-lg sm:rounded-xl px-2 sm:px-3 py-1.5 sm:py-2 w-full sm:w-auto focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                >
                  <option value="all">All Time</option>
                  <option value="24h">Last 24 hours</option>
                  <option value="7days">Last 7 days</option>
                  <option value="30days">Last 30 days</option>
                </select>
              </div>
            </div>

            <SearchOptions
              onSearch={handleSearch}
              searchResults={searchResults}
              onTicketClick={handleTicketClick}
              loading={loading}
            />
          </motion.div>
        </div>
      </div>
    </div>
  );
}
