"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter, usePathname } from "next/navigation";
import {
  Ticket,
  CheckCircle2,
  AlertCircle,
  User,
  Search,
  LayoutDashboard,
  ArrowRight,
  Clock,
  Activity,
  X,
  Trash2,
  BookCopy,
  RefreshCw,
  AlertTriangle,
  CircleDot,
  Calendar,
  Mail,
  MessageSquare,
  Globe,
  Send,
  Maximize2,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { clearUser, getUser } from "@/lib/auth";
import NotificationBell from "./NotificationBell";
import ResolutionFormModal from "./tickets/ResolutionFormModal";
import CreateKBFromTicketModal from "./tickets/CreateKBFromTicketModal";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./ui/card";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./ui/chart";
import EnhancedTicketDetail from "./tickets/EnhancedTicketDetail";
import {
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  BarChart,
  PieChart,
  Pie,
  RadarChart,
  RadialBarChart,
  RadialBar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  AreaChart,
  Area,
  Treemap,
  Cell,
  Legend,
} from "recharts";

const COLORS = {
  new: "#3b82f6",
  processing: "#f59e0b",
  pending: "#f97316",
  solved: "#10b981",
  closed: "#6b7280",
};

const CHART_COLORS = [
  "#3b82f6",
  "#f59e0b",
  "#f97316",
  "#10b981",
  "#6b7280",
  "#8b5cf6",
];

const gridStyle = {
  gridTemplateColumns: "35% 65%",
};

export default function SupportEmployeeDashboard() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [myTickets, setMyTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all"); // all, new, processing, pending, solved, closed
  const [filterSource, setFilterSource] = useState("all"); // all, chat, email, glpi
  const [filterDateRange, setFilterDateRange] = useState("all"); // all, 24h, 7days, 30days
  const [openTabs, setOpenTabs] = useState([]);
  const [activeTabId, setActiveTabId] = useState(null);
  const [mounted, setMounted] = useState(false);
  const [trendMode, setTrendMode] = useState("activity");
  const [conversations, setConversations] = useState({}); // Store conversations by ticket ID
  const [newMessages, setNewMessages] = useState({}); // Store message input by ticket ID
  const [sendingMessage, setSendingMessage] = useState(false);
  const inputRefs = useRef({}); // Store refs by ticket ID
  const [suggestedActions, setSuggestedActions] = useState({}); // Store suggested actions by ticket ID
  const [resolving, setResolving] = useState(false);
  const [slaDeadlines, setSlaDeadlines] = useState({}); // Store SLA deadlines by ticket ID
  const [showFullScreenConversation, setShowFullScreenConversation] =
    useState(null); // Ticket ID for full screen conversation
  const isFetchingRef = useRef(false); // Prevent concurrent fetches
  const lastFetchTimeRef = useRef(0); // Track last fetch time to debounce
  const [showResolutionModal, setShowResolutionModal] = useState(false); // Show resolution modal
  const [showKBModal, setShowKBModal] = useState(false); // Show KB creation modal
  const [currentTicketForResolution, setCurrentTicketForResolution] = useState(null); // Ticket being resolved
  const [aiGeneratedSummary, setAiGeneratedSummary] = useState(null); // AI-generated resolution summary
  const [aiResolutionSteps, setAiResolutionSteps] = useState(null); // AI-extracted resolution steps

  useEffect(() => {
    if (openTabs.length === 0) {
      setActiveTabId(null);
      return;
    }
    if (!openTabs.some((tab) => tab.id === activeTabId)) {
      setActiveTabId(openTabs[openTabs.length - 1].id);
    }
  }, [openTabs, activeTabId]);

  // Sync openTabs with myTickets after tickets are fetched (but preserve manual updates)
  useEffect(() => {
    if (myTickets.length > 0 && openTabs.length > 0) {
      setOpenTabs((prev) =>
        prev.map((tab) => {
          const updatedTicket = myTickets.find((t) => t.id === tab.id);
          if (updatedTicket) {
            // Merge: keep any manually set fields (like resolution_notes) but update others
            return {
              ...tab,
              ticket: {
                ...updatedTicket,
                // Preserve resolution_notes if it exists in tab.ticket but not in updatedTicket
                resolution_notes: tab.ticket?.resolution_notes || updatedTicket.resolution_notes,
                resolution: tab.ticket?.resolution || updatedTicket.resolution,
              },
            };
          }
          return tab;
        })
      );
    }
  }, [myTickets]);

  // Handle client-side only operations
  useEffect(() => {
    setMounted(true);
    const currentUser = getUser();

    if (!currentUser) {
      router.push("/login");
      return;
    }

    // Verify user is a support employee
    const userRole = (currentUser.role || "").toLowerCase();
    if (userRole !== "support employee") {
      console.warn("User is not a support employee, redirecting...");
      router.push("/login");
      return;
    }

    setUser(currentUser);
  }, [router]);

  // Fetch my assigned tickets - made available as a function for manual refresh
  const fetchTickets = useCallback(async () => {
    if (!user) return;

    // Prevent concurrent fetches
    if (isFetchingRef.current) {
      return;
    }

    // Debounce: don't fetch if last fetch was less than 2 seconds ago
    const now = Date.now();
    if (now - lastFetchTimeRef.current < 2000) {
      return;
    }

    isFetchingRef.current = true;
    lastFetchTimeRef.current = now;

    try {
      setLoading(true);

      const userId = user.user_id;
      const userEmail = user.email;
      const username = user.username;

      console.log(
        "SupportEmployeeDashboard: Fetching tickets for user:",
        userId
      );

      // Fetch tickets from ticket_details table assigned to this user
      // Note: _users_id_assign might be bigint (GLPI ID) or text (user_id)
      // To avoid glpi_id dependency, fetch all tickets and filter client-side
      let allTicketDetails = [];
      let ticketsError = null;

      try {
        const result = await supabase
          .from("ticket_details")
          .select("*")
          .order("created_at", { ascending: false });

        allTicketDetails = result.data || [];
        ticketsError = result.error;
      } catch (err) {
        console.error("Error fetching ticket_details:", err);
        ticketsError = err;
      }

      // Filter tickets client-side to match user_id, email, or username
      // This avoids glpi_id dependency and works with both bigint and text assignments
      const myAssignedTickets = (allTicketDetails || []).filter((ticket) => {
        const assignedTo = ticket._users_id_assign;
        // Match by user_id (string), email, or username
        // Convert to string for comparison to handle both bigint and text
        const assignedToStr = String(assignedTo || "");
        return (
          assignedToStr === String(userId) ||
          assignedToStr === String(userEmail) ||
          assignedToStr === String(username)
        );
      });

      if (ticketsError) {
        console.error("Error fetching ticket_details:", ticketsError);
        // Continue execution even if there's an error - we'll just have an empty array
      }

      // Fetch all tickets from solman_tickets table
      const { data: allSolmanTickets, error: solmanError } = await supabase
        .from("solman_tickets")
        .select("*")
        .order("created_at", { ascending: false });

      if (solmanError) {
        console.error("Error fetching solman_tickets:", solmanError);
      }

      // Filter Solman tickets by assigned_to matching current user
      // assigned_to is text, so match against user_id, email, username, or glpi_id
      const userGlpiId = user.glpi_id ? String(user.glpi_id) : null;
      const solmanTickets = (allSolmanTickets || []).filter((ticket) => {
        const assignedTo = ticket.assigned_to;
        if (!assignedTo) return false; // Skip unassigned tickets

        const assignedToStr = String(assignedTo).toLowerCase();
        return (
          assignedToStr === String(userId).toLowerCase() ||
          assignedToStr === String(userEmail).toLowerCase() ||
          assignedToStr === String(username).toLowerCase() ||
          (userGlpiId && assignedToStr === userGlpiId.toLowerCase())
        );
      });

      // Normalize solman tickets to match ticket_details structure
      const normalizedSolmanTickets = (solmanTickets || []).map((ticket) => ({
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
          ticket.priority === "Very High"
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
        itilcategory_label: ticket.category || "Uncategorized",
        _users_id_assign: ticket.assigned_to,
        _users_requester_label:
          ticket.requester_name || ticket.requester_email || "Unknown",
        users:
          ticket.requester_name || ticket.requester_email
            ? {
              full_name: ticket.requester_name || ticket.requester_email,
              email: ticket.requester_email || null,
            }
            : null,
      }));

      // Merge both ticket sources
      const allTickets = [
        ...(myAssignedTickets || []),
        ...normalizedSolmanTickets,
      ];

      // Sort by created_at (most recent first)
      allTickets.sort((a, b) => {
        const dateA = new Date(a.created_at);
        const dateB = new Date(b.created_at);
        return dateB - dateA;
      });

      setMyTickets(allTickets);
      console.log(
        `SupportEmployeeDashboard: Loaded ${myAssignedTickets?.length || 0
        } ticket_details (assigned to user) and ${normalizedSolmanTickets.length
        } solman_tickets (assigned to user, filtered from ${allSolmanTickets?.length || 0
        } total) (total: ${allTickets.length} tickets)`
      );

      // Fetch conversations for all tickets (inline to avoid dependency issues)
      if (allTickets.length > 0) {
        try {
          const conversationMap = {};
          const actionsMap = {};

          for (const ticket of allTickets) {
            const ticketId = ticket.id;
            // Determine ticket type: SAP tickets have requesttypes_id === 9
            const ticketType = ticket.requesttypes_id === 9 ? 'sap' : 'glpi';

            const { data: messages, error } = await supabase
              .from('ticket_conversations')
              .select('*')
              .eq('ticket_id', ticketId)
              .eq('ticket_type', ticketType)
              .order('created_at', { ascending: true });

            if (!error && messages) {
              conversationMap[ticketId] = messages.map((msg) => ({
                message: msg.message,
                senderType: msg.sender_type,
                senderName: msg.sender_name || (msg.sender_type === 'team' ? user?.full_name : 'Requester'),
                senderId: msg.sender_id,
                timestamp: msg.created_at,
              }));

              // Also fetch suggested actions for this ticket
              const { data: actions, error: actionsError } = await supabase
                .from('ticket_suggested_actions')
                .select('*')
                .eq('ticket_id', ticketId)
                .eq('ticket_type', ticketType)
                .eq('is_completed', false)
                .order('action_order', { ascending: true });

              if (!actionsError && actions && actions.length > 0) {
                actionsMap[ticketId] = actions.map(a => a.action_text);
              }
            }
          }

          setConversations((prev) => ({ ...prev, ...conversationMap }));
          if (Object.keys(actionsMap).length > 0) {
            setSuggestedActions((prev) => ({ ...prev, ...actionsMap }));
          }
        } catch (convError) {
          console.error('Error fetching conversations:', convError);
        }
      }
    } catch (error) {
      console.error("Error:", error);
      setMyTickets([]);
    } finally {
      setLoading(false);
      isFetchingRef.current = false;
    }
  }, [user, supabase]);


  // Set up auto-refresh and real-time subscriptions
  useEffect(() => {
    if (!mounted || !user) {
      return;
    }

    let isSubscribed = true;

    // Initial fetch
    fetchTickets();

    // Auto-refresh every 30 seconds
    const interval = setInterval(() => {
      if (isSubscribed) {
        fetchTickets();
      }
    }, 30000);

    // Real-time subscription for ticket_details updates
    // Listen to all events (*) to catch INSERT, UPDATE, DELETE
    const ticketDetailsSubscription = supabase
      .channel(`ticket-details-updates-${user.user_id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "ticket_details",
          filter: `_users_id_assign=eq.${user.user_id}`,
        },
        (payload) => {
          if (isSubscribed && !isFetchingRef.current) {
            console.log("Ticket details updated (real-time):", payload);
            // Debounce: wait a bit before fetching
            setTimeout(() => {
              if (isSubscribed) {
                fetchTickets();
              }
            }, 1000);
          }
        }
      )
      .subscribe();

    // Real-time subscription for solman_tickets updates
    // Since assigned_to is text and might match user_id, email, username, or glpi_id,
    // we listen to all changes and filter client-side in fetchTickets
    const solmanSubscription = supabase
      .channel(`solman-tickets-updates-${user.user_id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "solman_tickets",
        },
        (payload) => {
          // Listen to all Solman ticket changes and refresh (fetchTickets will filter by assignment)
          if (isSubscribed && !isFetchingRef.current) {
            console.log("Solman ticket updated (real-time):", payload);
            // Debounce: wait a bit before fetching
            setTimeout(() => {
              if (isSubscribed) {
                fetchTickets();
              }
            }, 1000);
          }
        }
      )
      .subscribe();

    // Real-time subscription for ticket_conversations
    // Listen for new messages on tickets assigned to this user
    console.log("Setting up conversations subscription for user:", user.user_id);

    let conversationsSubscription;
    try {
      conversationsSubscription = supabase
        .channel(`ticket-conversations-${user.user_id}-${Date.now()}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "ticket_conversations",
            // No filter - listen to all messages, we'll filter by ticket ownership client-side
          },
          (payload) => {
            console.log("📨 Raw INSERT event received:", payload);

            if (!isSubscribed) {
              console.log("⚠️ Subscription not active, ignoring message");
              return;
            }

            const newMessage = payload.new;
            if (!newMessage) {
              console.error("❌ No message data in payload");
              return;
            }

            const ticketId = newMessage.ticket_id;

            console.log("New conversation message received (real-time):", {
              ticketId,
              ticketType: newMessage.ticket_type,
              senderType: newMessage.sender_type,
              senderId: newMessage.sender_id,
              messagePreview: newMessage.message?.substring(0, 50),
            });

            // Update conversations state with new message immediately
            // We'll update regardless of ticket ownership since the user might have the ticket open
            setConversations((prev) => {
              const ticketConversations = prev[ticketId] || [];

              // Avoid duplicates by checking message content, sender, and timestamp
              const messageExists = ticketConversations.some(
                (msg) =>
                  msg.message === newMessage.message &&
                  msg.senderId === newMessage.sender_id &&
                  msg.timestamp === newMessage.created_at
              );

              if (messageExists) {
                console.log("Duplicate message detected, skipping");
                return prev;
              }

              const formattedMessage = {
                message: newMessage.message,
                senderType: newMessage.sender_type,
                senderName: newMessage.sender_name || (newMessage.sender_type === 'team' ? user?.full_name : 'Requester'),
                senderId: newMessage.sender_id,
                timestamp: newMessage.created_at,
              };

              console.log("✅ Adding new message to conversations:", formattedMessage);

              return {
                ...prev,
                [ticketId]: [...ticketConversations, formattedMessage],
              };
            });

            // Also check if this message contains suggested actions
            const messageLower = (newMessage.message || '').toLowerCase();
            const actionKeywords = [
              "action:",
              "suggestion:",
              "recommendation:",
              "step 1",
              "1.",
              "2.",
              "3.",
            ];
            const hasActionKeywords = actionKeywords.some((keyword) =>
              messageLower.includes(keyword)
            );

            if (hasActionKeywords && newMessage.sender_type === 'team') {
              // Extract actions from the message
              const actions = extractActionsFromMessage(newMessage.message);
              if (actions.length > 0) {
                setSuggestedActions((prev) => ({
                  ...prev,
                  [ticketId]: [...(prev[ticketId] || []), ...actions],
                }));
              }
            }
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "ticket_conversations",
          },
          (payload) => {
            console.log("📝 Raw UPDATE event received:", payload);

            if (!isSubscribed) {
              console.log("⚠️ Subscription not active, ignoring update");
              return;
            }

            const updatedMessage = payload.new;
            if (!updatedMessage) {
              console.error("❌ No message data in update payload");
              return;
            }

            const ticketId = updatedMessage.ticket_id;

            console.log("Conversation message updated (real-time):", {
              ticketId,
              messageId: updatedMessage.id,
            });

            // Update the specific message in conversations
            setConversations((prev) => {
              const ticketConversations = prev[ticketId] || [];
              if (!ticketConversations.length) {
                console.log(`⚠️ No conversations found for ticket ${ticketId}, skipping update`);
                return prev;
              }

              const updatedConversations = ticketConversations.map((msg) => {
                // Match by timestamp (created_at) since we don't store message ID
                if (msg.timestamp === updatedMessage.created_at) {
                  console.log("✅ Updating message in conversations");
                  return {
                    ...msg,
                    message: updatedMessage.message,
                    is_edited: updatedMessage.is_edited || false,
                  };
                }
                return msg;
              });

              return {
                ...prev,
                [ticketId]: updatedConversations,
              };
            });
          }
        )
        .subscribe((status, err) => {
          const errorMessage = err?.message || err?.toString() || err || "Unknown error";
          console.log("🔔 Conversations subscription status:", status, err ? errorMessage : "No error");

          if (status === "SUBSCRIBED") {
            console.log("✅ Successfully subscribed to ticket_conversations real-time updates");
            console.log("📋 Channel name:", `ticket-conversations-${user.user_id}-${Date.now()}`);
            console.log("🧪 To test: Send a message from another window and check console logs");
          } else if (status === "CHANNEL_ERROR") {
            console.error("❌ Error subscribing to ticket_conversations:", errorMessage);
            if (err) {
              console.error("Error details:", err);
            }
            console.error("💡 Troubleshooting steps:");
            console.error("   1. Run the migration: 011_enable_realtime_conversations.sql");
            console.error("   2. Check Supabase Dashboard > Database > Replication");
            console.error("   3. Verify ticket_conversations table is enabled for real-time");
            console.error("   4. Check Supabase project settings > API > Realtime is enabled");
          } else if (status === "TIMED_OUT") {
            console.error("⏱️ Subscription timed out - check network connection");
            console.error("   This might indicate a network issue or Supabase Realtime is unavailable");
          } else if (status === "CLOSED") {
            console.warn("⚠️ Subscription closed");
            if (err) {
              console.warn("Close reason:", errorMessage);
            }
          } else {
            console.warn("⚠️ Unknown subscription status:", status);
            if (err) {
              console.warn("Additional info:", errorMessage);
            }
          }
        });
    } catch (subscriptionError) {
      console.error("❌ Failed to create conversations subscription:", subscriptionError);
      console.error("This might indicate a Supabase client configuration issue");
      conversationsSubscription = null;
    }

    return () => {
      isSubscribed = false;
      clearInterval(interval);
      try {
        ticketDetailsSubscription?.unsubscribe();
        solmanSubscription?.unsubscribe();
        conversationsSubscription?.unsubscribe();
      } catch (cleanupError) {
        console.warn("Error cleaning up subscriptions:", cleanupError);
      }
    };
  }, [mounted, user, fetchTickets]); // Keep fetchTickets but use flag to prevent re-execution

  // Filter tickets
  const filteredTickets = useMemo(() => {
    let filtered = myTickets;

    // Always exclude solved tickets from the ticket queue
    filtered = filtered.filter((ticket) => ticket.status_id !== 5);

    // Filter by date range
    if (filterDateRange !== "all") {
      const now = new Date();
      let startDate = new Date();

      switch (filterDateRange) {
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

      filtered = filtered.filter((ticket) => {
        const ticketDate = new Date(ticket.created_at);
        return ticketDate >= startDate;
      });
    }

    // Filter by status
    if (filterStatus !== "all") {
      const statusMap = {
        new: [1],
        processing: [2],
        pending: [4],
        solved: [5],
        closed: [6],
      };
      if (statusMap[filterStatus]) {
        filtered = filtered.filter((t) =>
          statusMap[filterStatus].includes(t.status_id)
        );
      }
    }

    // Filter by source
    if (filterSource !== "all") {
      const sourceMap = {
        chat: 7,
        email: 2,
        glpi: 8,
        solman: 9,
      };
      if (sourceMap[filterSource]) {
        filtered = filtered.filter(
          (t) => t.requesttypes_id === sourceMap[filterSource]
        );
      }
    }

    // Filter by search term
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase().trim();
      filtered = filtered.filter(
        (t) =>
          t.name?.toLowerCase().includes(searchLower) ||
          t.id?.toString().includes(searchLower) ||
          t.content?.toLowerCase().includes(searchLower)
      );
    }

    return filtered;
  }, [myTickets, filterStatus, filterSource, filterDateRange, searchTerm]);

  // Calculate stats
  const stats = useMemo(() => {
    return myTickets.reduce(
      (acc, t) => {
        acc.total++;
        if (t.status_id === 1) acc.new++;
        else if (t.status_id === 2) acc.processing++;
        else if (t.status_id === 4) acc.pending++;
        else if (t.status_id === 5) acc.solved++;
        else if (t.status_id === 6) acc.closed++;
        return acc;
      },
      { total: 0, new: 0, processing: 0, pending: 0, solved: 0, closed: 0 }
    );
  }, [myTickets]);

  const chartData = useMemo(() => {
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - i));
      return date.toISOString().split("T")[0];
    });

    return last7Days.map((date) => {
      const dayTickets = myTickets.filter((t) => {
        const ticketDate = new Date(t.created_at).toISOString().split("T")[0];
        return ticketDate === date;
      });

      return {
        date: new Date(date).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        new: dayTickets.filter((t) => t.status_id === 1).length,
        processing: dayTickets.filter((t) => t.status_id === 2).length,
        pending: dayTickets.filter((t) => t.status_id === 4).length,
        solved: dayTickets.filter((t) => t.status_id === 5).length,
        closed: dayTickets.filter((t) => t.status_id === 6).length,
      };
    });
  }, [myTickets]);

  const radarData = useMemo(() => {
    const total = myTickets.length || 1;
    return [
      { subject: "New", A: (stats.new / total) * 100, fullMark: 100 },
      {
        subject: "Processing",
        A: (stats.processing / total) * 100,
        fullMark: 100,
      },
      { subject: "Pending", A: (stats.pending / total) * 100, fullMark: 100 },
      { subject: "Solved", A: (stats.solved / total) * 100, fullMark: 100 },
      { subject: "Closed", A: (stats.closed / total) * 100, fullMark: 100 },
    ];
  }, [stats, myTickets.length]);

  const treemapData = useMemo(() => {
    if (!myTickets || myTickets.length === 0) {
      return [];
    }

    const categories = myTickets.reduce((acc, t) => {
      // Try multiple possible category field names
      const cat =
        t.itilcategory_label ||
        t.itilcategory ||
        t.category ||
        t._itilcategories_id ||
        (t.itilcategories_id ? `Category ${t.itilcategories_id}` : null) ||
        "Uncategorized";

      const catName = (cat && typeof cat === 'string') ? cat.trim() : "Uncategorized";

      // Always add to accumulator, even if Uncategorized
      if (catName) {
        acc[catName] = (acc[catName] || 0) + 1;
      }
      return acc;
    }, {});

    const result = Object.entries(categories)
      .filter(([name, value]) => name && name.trim() && value > 0) // Ensure name is not empty and value > 0
      .map(([name, value], index) => ({
        name: name.trim(),
        value,
        color: CHART_COLORS[index % CHART_COLORS.length],
        fill: CHART_COLORS[index % CHART_COLORS.length], // Also add fill for Treemap
      }))
      .sort((a, b) => b.value - a.value); // Sort by value descending

    return result;
  }, [myTickets]);

  const composedData = useMemo(() => {
    return chartData.map((day) => ({
      ...day,
      total: day.new + day.processing + day.pending + day.solved + day.closed,
      avg: Math.round(
        (day.new + day.processing + day.pending + day.solved + day.closed) / 5
      ),
    }));
  }, [chartData]);

  const statusChartData = useMemo(() => {
    return [
      { subject: "New", value: stats.new, color: COLORS.new },
      {
        subject: "Processing",
        value: stats.processing,
        color: COLORS.processing,
      },
      { subject: "Pending", value: stats.pending, color: COLORS.pending },
      { subject: "Solved", value: stats.solved, color: COLORS.solved },
      { subject: "Closed", value: stats.closed, color: COLORS.closed },
    ];
  }, [stats]);

  const trendOptions = [
    { id: "activity", label: "Activity" },
    { id: "status", label: "Status" },
    { id: "category", label: "Categories" },
  ];

  const activeTab = openTabs.find((tab) => tab.id === activeTabId) || null;

  const handleTicketClick = useCallback((ticket) => {
    setOpenTabs((prev) => {
      const alreadyOpen = prev.some((tab) => tab.id === ticket.id);
      if (alreadyOpen) {
        return prev;
      }
      return [...prev, { id: ticket.id, title: `#${ticket.id}`, ticket }];
    });
    setActiveTabId(ticket.id);
  }, []);

  const closeTab = useCallback(
    (ticketId) => {
      setOpenTabs((prev) => {
        const remaining = prev.filter((tab) => tab.id !== ticketId);
        if (activeTabId === ticketId) {
          const nextTab = remaining[remaining.length - 1];
          setActiveTabId(nextTab ? nextTab.id : null);
        }
        return remaining;
      });
    },
    [activeTabId]
  );

  const getStatusColor = (statusId) => {
    const colors = {
      1: "bg-chart-1/10 text-chart-1 border border-chart-1/20", // New
      2: "bg-chart-2/10 text-chart-2 border border-chart-2/20", // Processing
      3: "bg-chart-3/10 text-chart-3 border border-chart-3/20", // Planned
      4: "bg-chart-4/10 text-chart-4 border border-chart-4/20", // Pending
      5: "bg-chart-5/10 text-chart-5 border border-chart-5/20", // Solved
      6: "bg-muted text-muted-foreground border border-border", // Closed
    };
    return (
      colors[statusId] || "bg-muted text-muted-foreground border border-border"
    );
  };

  const getStatusIcon = (statusId) => {
    const icons = {
      1: AlertCircle,
      2: Clock,
      3: CircleDot,
      4: AlertTriangle,
      5: CheckCircle2,
      6: CheckCircle2,
    };
    return icons[statusId] || CircleDot;
  };

  const getPriorityColor = (priorityId) => {
    const colors = {
      5: "bg-destructive/10 text-destructive border border-destructive/20",
      4: "bg-chart-4/10 text-chart-4 border border-chart-4/20",
      3: "bg-chart-2/10 text-chart-2 border border-chart-2/20",
      2: "bg-chart-1/10 text-chart-1 border border-chart-1/20",
      1: "bg-muted text-muted-foreground border border-border",
    };
    return (
      colors[priorityId] ||
      "bg-muted text-muted-foreground border border-border"
    );
  };

  const getPriorityLabel = (priorityId) => {
    const labels = {
      5: "Very High",
      4: "High",
      3: "Medium",
      2: "Low",
      1: "Very Low",
    };
    return labels[priorityId] || "Medium";
  };

  const getSourceLabel = (requesttypesId) => {
    const sources = {
      2: "Email",
      7: "Chat",
      8: "GLPI",
      9: "Solman",
    };
    return sources[requesttypesId] || "Unknown";
  };

  const getSourceIcon = (requesttypesId) => {
    const icons = {
      2: Mail,
      7: MessageSquare,
      8: Globe,
      9: Activity,
    };
    return icons[requesttypesId] || Ticket;
  };

  // Fetch SLA deadlines for tickets
  useEffect(() => {
    if (!myTickets.length) return;

    const fetchSlaDeadlines = async () => {
      const ticketIds = myTickets
        .filter((t) => !t._is_solman && t.id)
        .map((t) => t.id);

      if (ticketIds.length === 0) return;

      try {
        const { data, error } = await supabase
          .from("sla_tracking")
          .select("ticket_id, resolution_deadline")
          .in("ticket_id", ticketIds);

        if (!error && data) {
          const deadlineMap = {};
          data.forEach((record) => {
            if (record.resolution_deadline) {
              deadlineMap[record.ticket_id] = record.resolution_deadline;
            }
          });
          setSlaDeadlines(deadlineMap);
        }
      } catch (err) {
        console.error("Error fetching SLA deadlines:", err);
      }
    };

    fetchSlaDeadlines();
  }, [myTickets]);

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    try {
      const date = new Date(dateString);
      return date.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateString;
    }
  };

  const InlineTicketDetail = ({ ticket }) => {
    if (!ticket) {
      return null;
    }

    const isResolved = ticket.status_id === 5 || ticket.status_id === 6;
    const ticketId = ticket.id;
    const newMessage = newMessages[ticketId] || "";

    // Use callback ref to maintain focus
    const inputRefCallback = (node) => {
      if (node) {
        inputRefs.current[ticketId] = node;
      }
    };
    const StatusIcon = getStatusIcon(ticket.status_id);
    const SourceIcon = getSourceIcon(ticket.requesttypes_id);
    const priorityId = ticket.priority_id || 3;
    const priorityLabel = ticket.priority_label || getPriorityLabel(priorityId);
    const created = ticket.created_at
      ? new Date(ticket.created_at).toLocaleString()
      : "N/A";
    const updated = ticket.updated_at
      ? new Date(ticket.updated_at).toLocaleString()
      : "N/A";
    const slaDeadline = slaDeadlines[ticket.id];

    return (
      <div className="flex h-full flex-col gap-4 overflow-hidden">
        {/* Ticket Details Section - 50% */}
        <div className="flex flex-col flex-[0.5] min-h-0 overflow-hidden">
          <div className="border-b border-border pb-4 space-y-3 shrink-0">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">
                  Ticket {ticket.requesttypes_label || "GLPI"}
                </p>
                <h2 className="text-xl font-semibold text-foreground line-clamp-2">
                  {ticket.name || ticket.title}
                </h2>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <Badge
                  variant="outline"
                  className={getStatusColor(ticket.status_id)}
                >
                  <StatusIcon className="w-3 h-3" />
                  {ticket.status_label || "Unknown"}
                </Badge>
                <Badge
                  variant="outline"
                  className="bg-muted text-muted-foreground border-border"
                >
                  <Activity className="w-3 h-3" />
                  {ticket.requesttypes_label || "Source"}
                </Badge>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
              <span className="inline-flex items-center gap-1">
                <CircleDot className="w-3 h-3" />
                Priority: {priorityLabel}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                Created: {created}
              </span>
              <span className="inline-flex items-center gap-1">
                <RefreshCw className="w-3 h-3" />
                Updated: {updated}
              </span>
              {slaDeadline && !ticket._is_solman && (
                <span className="inline-flex items-center gap-1 text-primary font-medium">
                  <Clock className="w-3 h-3" />
                  SLA Deadline: {formatDate(slaDeadline)}
                </span>
              )}
            </div>
          </div>

          <div className="space-y-4 flex-1 overflow-y-auto min-h-0">
            {/* SLA Deadline Section - Prominent Display */}
            {slaDeadline && !ticket._is_solman && (
              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">
                  SLA Deadline
                </h3>
                <div className="bg-primary/10 border border-primary/20 rounded-lg p-3">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-primary" />
                    <p className="text-sm font-semibold text-primary">
                      {formatDate(slaDeadline)}
                    </p>
                  </div>
                </div>
              </section>
            )}

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">
                Issue Description
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {ticket.issue_description ||
                  "No issue description available."}
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">
                Troubleshooting Attempts
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {ticket.troubleshooting_attempted ||
                  "No troubleshooting attempts recorded."}
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">
                System Details
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {ticket.system_details ||
                  "No system details available."}
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">
                Requester
              </h3>
              <p className="text-sm text-muted-foreground">
                {ticket.users?.full_name ||
                  ticket.users?.email ||
                  ticket._users_requester_label ||
                  "Unknown"}
              </p>
            </section>
          </div>
        </div>

        {/* Conversation Section - 50% */}
        <div className="border-t border-border pt-3 flex flex-col flex-[0.5] min-h-0 overflow-hidden">
          <div className="flex items-center justify-between mb-2 shrink-0">
            <h3 className="text-sm font-semibold text-foreground">
              Conversation
            </h3>
            <div className="flex items-center gap-2">
              <Button
                onClick={() => setShowFullScreenConversation(ticket.id)}
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs"
                title="View in full screen"
              >
                <Maximize2 className="w-3.5 h-3.5 mr-1" />
                Full Screen
              </Button>
              {ticket.status_id !== 5 && ticket.status_id !== 6 && (
                <Button
                  onClick={() => handleResolveTicket(ticket)}
                  disabled={
                    resolving || (conversations[ticket.id]?.length || 0) === 0
                  }
                  variant="default"
                  size="sm"
                >
                  {resolving ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Resolving...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Resolve
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>

          {/* Chat Container */}
          <div className="flex-1 flex flex-col border border-border rounded-lg bg-card overflow-hidden min-h-0 relative">
            {/* Suggested Actions Section (overlay at top, doesn't shrink chat) */}
            {user &&
              suggestedActions[ticket.id] &&
              suggestedActions[ticket.id].length > 0 && (
                <div className="absolute top-0 left-0 right-0 z-10 max-h-[30%] overflow-y-auto p-2 bg-muted/95 backdrop-blur-sm border-b border-border rounded-t-lg">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-3.5 h-3.5 text-primary" />
                      <h4 className="text-xs font-semibold text-foreground">
                        Suggested Actions
                      </h4>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {suggestedActions[ticket.id].map((action, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2 p-1.5 bg-background rounded border border-border group"
                      >
                        <span className="text-xs font-medium text-primary shrink-0 mt-0.5">
                          {idx + 1}.
                        </span>
                        <span className="text-xs text-foreground flex-1">{action}</span>
                        <button
                          onClick={async () => {
                            // Remove from UI state
                            setSuggestedActions((prev) => {
                              const ticketActions = prev[ticket.id] || [];
                              const removedAction = ticketActions[idx];
                              const updated = ticketActions.filter((_, i) => i !== idx);

                              // Also remove from database if it exists
                              const ticketType = ticket.requesttypes_id === 9 ? 'sap' : 'glpi';
                              supabase
                                .from('ticket_suggested_actions')
                                .delete()
                                .eq('ticket_id', ticket.id)
                                .eq('ticket_type', ticketType)
                                .eq('action_text', removedAction)
                                .catch((err) => {
                                  console.error('Error removing suggested action from database:', err);
                                });

                              return {
                                ...prev,
                                [ticket.id]: updated.length > 0 ? updated : undefined,
                              };
                            });
                          }}
                          className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 hover:bg-destructive/10 rounded text-destructive hover:text-destructive shrink-0"
                          title="Remove action"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            {/* Messages Area - Add padding top if suggested actions exist */}
            <div
              className={`flex-1 overflow-y-auto p-3 space-y-3 bg-muted/30 min-h-0 ${user &&
                suggestedActions[ticket.id] &&
                suggestedActions[ticket.id].length > 0
                ? "pt-20"
                : ""
                }`}
              data-conversation-container
            >
              {conversations[ticket.id] &&
                conversations[ticket.id].length > 0 ? (
                conversations[ticket.id].map((msg, idx) => {
                  const isTeam = msg.senderType === "team";
                  const showDateSeparator =
                    idx === 0 ||
                    new Date(msg.timestamp).toDateString() !==
                    new Date(
                      conversations[ticket.id][idx - 1].timestamp
                    ).toDateString();

                  return (
                    <div key={idx} className="w-full">
                      {/* Date Separator */}
                      {showDateSeparator && (
                        <div className="flex items-center justify-center my-2">
                          <div className="text-xs text-muted-foreground bg-background px-2 py-0.5 rounded-full border border-border">
                            {new Date(msg.timestamp).toLocaleDateString(
                              "en-US",
                              {
                                weekday: "long",
                                year: "numeric",
                                month: "long",
                                day: "numeric",
                              }
                            )}
                          </div>
                        </div>
                      )}

                      {/* Message Bubble */}
                      <div
                        className={`flex gap-3 ${isTeam ? "justify-end" : "justify-start"
                          }`}
                      >
                        {!isTeam && (
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                            <User className="w-4 h-4 text-primary" />
                          </div>
                        )}
                        <div
                          className={`flex flex-col max-w-[70%] ${isTeam ? "items-end" : "items-start"
                            }`}
                        >
                          <div className="flex items-center gap-2 mb-1 px-1">
                            <span className="text-xs font-medium text-foreground">
                              {msg.senderName ||
                                (isTeam
                                  ? user?.full_name || "Team Member"
                                  : "Requester")}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {new Date(msg.timestamp).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                          <div
                            className={`rounded-2xl px-4 py-2.5 shadow-sm ${isTeam
                              ? "bg-primary text-primary-foreground rounded-tr-sm"
                              : "bg-background text-foreground border border-border rounded-tl-sm"
                              }`}
                          >
                            <p className="text-sm whitespace-pre-wrap leading-relaxed">
                              {msg.message}
                            </p>
                          </div>
                        </div>
                        {isTeam && (
                          <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                            <User className="w-4 h-4 text-primary" />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="flex items-center justify-center h-full min-h-[150px]">
                  <div className="text-center">
                    <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-2">
                      <MessageSquare className="w-6 h-6 text-muted-foreground" />
                    </div>
                    <p className="text-xs font-medium text-foreground mb-0.5">
                      No messages yet
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Start a conversation with the requester
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Message Input Bar */}
            <div className="border-t border-border bg-background p-2 shrink-0">
              {isResolved ? (
                <div className="flex items-center justify-center p-3 bg-muted rounded-lg border border-border">
                  <CheckCircle2 className="w-4 h-4 text-green-600 mr-2" />
                  <p className="text-sm text-muted-foreground">
                    Ticket already resolved
                  </p>
                </div>
              ) : (
                <div className="flex gap-2 items-center">
                  <input
                    key={`input-${ticketId}`}
                    ref={inputRefCallback}
                    type="text"
                    placeholder="Type a message..."
                    value={newMessage}
                    onChange={(e) => {
                      const input = e.target;
                      const cursorPosition = input.selectionStart;
                      const value = input.value;

                      setNewMessages((prev) => ({
                        ...prev,
                        [ticketId]: value,
                      }));

                      // Restore cursor position after state update
                      setTimeout(() => {
                        if (inputRefs.current[ticketId]) {
                          inputRefs.current[ticketId].setSelectionRange(
                            cursorPosition,
                            cursorPosition
                          );
                          inputRefs.current[ticketId].focus();
                        }
                      }, 0);
                    }}
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" &&
                        !e.shiftKey &&
                        newMessage.trim()
                      ) {
                        e.preventDefault();
                        handleSendMessage(ticket);
                      }
                    }}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 flex-1"
                    disabled={sendingMessage || isResolved}
                    autoComplete="off"
                  />
                  <Button
                    onClick={() => handleSendMessage(ticket)}
                    disabled={
                      !newMessage.trim() || sendingMessage || isResolved
                    }
                    size="default"
                    className="shrink-0"
                  >
                    {sendingMessage ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <Send className="w-4 h-4 mr-2" />
                        Send
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const handleSendMessage = useCallback(
    async (ticket) => {
      const ticketId = ticket.id;
      const newMessage = newMessages[ticketId] || "";

      if (!newMessage.trim() || !ticket || !user) return;

      setSendingMessage(true);

      // Determine ticket type: SAP tickets have requesttypes_id === 9
      const ticketType = ticket.requesttypes_id === 9 ? 'sap' : 'glpi';

      const messageContent = newMessage.trim();
      const messageData = {
        message: messageContent,
        senderType: "team",
        senderName: user.full_name || user.email,
        senderId: user.user_id,
        timestamp: new Date().toISOString(),
      };

      // Update local state immediately for optimistic UI
      setConversations((prev) => ({
        ...prev,
        [ticketId]: [...(prev[ticketId] || []), messageData],
      }));

      try {
        // Save message to database
        const { data: savedMessage, error: saveError } = await supabase
          .from('ticket_conversations')
          .insert({
            ticket_id: ticketId,
            ticket_type: ticketType,
            sender_id: String(user.user_id),
            sender_type: 'team',
            sender_name: user.full_name || user.email,
            sender_email: user.email,
            message: messageContent,
            message_type: 'text',
          })
          .select()
          .single();

        if (saveError) {
          console.error('Error saving message to database:', saveError);
          // Revert optimistic update on error
          setConversations((prev) => {
            const ticketConversations = prev[ticketId] || [];
            return {
              ...prev,
              [ticketId]: ticketConversations.slice(0, -1), // Remove last message
            };
          });
          alert('Failed to send message. Please try again.');
          setSendingMessage(false);
          return;
        }

        // Update local state with saved message data
        if (savedMessage) {
          setConversations((prev) => {
            const ticketConversations = prev[ticketId] || [];
            // Replace the last message (optimistic) with the saved one
            const updated = [...ticketConversations];
            updated[updated.length - 1] = {
              message: savedMessage.message,
              senderType: savedMessage.sender_type,
              senderName: savedMessage.sender_name || messageData.senderName,
              senderId: savedMessage.sender_id,
              timestamp: savedMessage.created_at,
            };
            return {
              ...prev,
              [ticketId]: updated,
            };
          });

          // Send notifications to ticket raiser (team member sent message)
          // This runs asynchronously, don't wait for it
          fetch("/api/conversations/notify", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              ticket_id: ticketId,
              ticket_type: ticketType,
              sender_type: "team",
              sender_name: user.full_name || user.email,
              message: messageContent,
            }),
          }).catch((error) => {
            console.error("Error sending conversation notifications:", error);
            // Don't show error to user - notification failure shouldn't block message sending
          });
        }
      } catch (error) {
        console.error('Error sending message:', error);
        // Revert optimistic update on error
        setConversations((prev) => {
          const ticketConversations = prev[ticketId] || [];
          return {
            ...prev,
            [ticketId]: ticketConversations.slice(0, -1),
          };
        });
        alert('Failed to send message. Please try again.');
        setSendingMessage(false);
        return;
      }

      // Check if message contains suggested actions (starting with "Action:" or numbered list)
      const actionKeywords = [
        "action:",
        "suggestion:",
        "recommendation:",
        "step 1",
        "1.",
        "2.",
        "3.",
      ];
      const messageLower = messageContent.toLowerCase();
      const hasActionKeywords = actionKeywords.some((keyword) =>
        messageLower.includes(keyword)
      );

      // If message looks like a suggested action, extract and store it
      if (hasActionKeywords) {
        const actions = extractActionsFromMessage(messageContent);
        if (actions.length > 0) {
          // Save suggested actions to database
          try {
            const actionInserts = actions.map((action, index) => ({
              ticket_id: ticketId,
              ticket_type: ticketType,
              action_text: action,
              action_order: index + 1,
              source_message_id: savedMessage?.id,
            }));

            const { error: actionError } = await supabase
              .from('ticket_suggested_actions')
              .insert(actionInserts);

            if (!actionError) {
              setSuggestedActions((prev) => ({
                ...prev,
                [ticketId]: [...(prev[ticketId] || []), ...actions],
              }));
            }
          } catch (error) {
            console.error('Error saving suggested actions:', error);
          }
        }
      }

      // Clear message for this ticket
      setNewMessages((prev) => ({
        ...prev,
        [ticketId]: "",
      }));
      setSendingMessage(false);

      // Refocus input after sending
      setTimeout(() => {
        const inputRef = inputRefs.current[ticketId];
        if (inputRef?.current) {
          inputRef.current.focus();
        }
        // Scroll to bottom after sending
        const conversationContainers = document.querySelectorAll(
          ".flex-1.overflow-y-auto.p-3"
        );
        conversationContainers.forEach((container) => {
          container.scrollTop = container.scrollHeight;
        });
      }, 100);
    },
    [newMessages, user]
  );

  const extractActionsFromMessage = (message) => {
    // Extract actions from message (numbered lists, action: format, etc.)
    const actions = [];
    const lines = message.split("\n");

    for (const line of lines) {
      const trimmed = line.trim();
      // Match numbered lists (1., 2., etc.) or action: format
      if (
        /^\d+\.\s/.test(trimmed) ||
        /^action:\s*/i.test(trimmed) ||
        /^suggestion:\s*/i.test(trimmed)
      ) {
        const action = trimmed
          .replace(/^\d+\.\s*/, "")
          .replace(/^action:\s*/i, "")
          .replace(/^suggestion:\s*/i, "")
          .trim();
        if (action) actions.push(action);
      }
    }

    return actions;
  };

  // Generate AI summary and open resolution modal
  const handleResolveTicket = async (ticket) => {
    if (!ticket || !user || resolving) return;

    const ticketConversations = conversations[ticket.id] || [];
    if (ticketConversations.length === 0) {
      alert("Please have at least one conversation message before resolving.");
      return;
    }

    setResolving(true);
    setCurrentTicketForResolution(ticket);

    try {
      // Build conversation context for AI summarization
      const conversationText = ticketConversations
        .map((msg) => `${msg.senderName}: ${msg.message}`)
        .join("\n\n");

      const ticketContext = `
Ticket Title: ${ticket.name || ticket.title}
Ticket Description: ${ticket.content || ticket.description}
Requester: ${ticket.users?.full_name || ticket._users_requester_label || "Unknown"
        }

Conversation History:
${conversationText}

Suggested Actions:
${(suggestedActions[ticket.id] || []).join("\n")}
`;

      // Call dedicated API endpoint for resolution summarization
      // This bypasses the pipeline and avoids KB/vector search
      const response = await fetch("/api/tickets/summarize-resolution", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ticketContext: ticketContext,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || "Failed to generate resolution summary"
        );
      }

      const aiResponse = await response.json();
      let resolutionData = null;

      // Parse AI response (could be JSON or text)
      try {
        const responseText = aiResponse.response || "";

        if (!responseText || typeof responseText !== "string") {
          throw new Error("Empty or invalid AI response");
        }

        // Try to extract JSON from response
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          try {
            resolutionData = JSON.parse(jsonMatch[0]);
            // Validate that resolutionData is an object
            if (typeof resolutionData !== "object" || resolutionData === null) {
              throw new Error("Parsed data is not an object");
            }
          } catch (parseErr) {
            console.error("Error parsing JSON from AI response:", parseErr);
            // If JSON parse fails, create structure from text
            resolutionData = {
              summary: responseText.substring(0, 500),
              resolution_steps: [
                {
                  step: 1,
                  description: "Resolution completed",
                  action_taken: responseText,
                },
              ],
              root_cause: "See conversation history",
              key_findings: [],
            };
          }
        } else {
          // If no JSON, create structure from text
          resolutionData = {
            summary: responseText.substring(0, 500),
            resolution_steps: [
              {
                step: 1,
                description: "Resolution completed",
                action_taken: responseText,
              },
            ],
            root_cause: "See conversation history",
            key_findings: [],
          };
        }
      } catch (parseError) {
        console.error("Error parsing AI response:", parseError);
        // Fallback structure
        resolutionData = {
          summary: "Ticket resolution steps - please edit as needed",
          resolution_steps: [
            {
              step: 1,
              description: "Review conversation history",
              action_taken: conversationText.substring(0, 200),
            },
          ],
          root_cause: "See conversation history",
          key_findings: [],
        };
      }

      // Ensure resolutionData exists and is an object
      if (!resolutionData || typeof resolutionData !== "object") {
        resolutionData = {
          summary: conversationText.substring(0, 500),
          resolution_steps: [
            {
              step: 1,
              description: "Resolution completed",
              action_taken: conversationText,
            },
          ],
          root_cause: "See conversation history",
          key_findings: [],
        };
      }

      // Ensure resolution_steps exists and is an array
      if (!resolutionData.resolution_steps || !Array.isArray(resolutionData.resolution_steps)) {
        resolutionData.resolution_steps = [
          {
            step: 1,
            description: resolutionData.summary || "Resolution completed",
            action_taken: conversationText,
          },
        ];
      }

      // Ensure all required fields exist
      if (!resolutionData.summary) {
        resolutionData.summary = conversationText.substring(0, 500);
      }
      if (!resolutionData.root_cause) {
        resolutionData.root_cause = "See conversation history";
      }
      if (!resolutionData.key_findings || !Array.isArray(resolutionData.key_findings)) {
        resolutionData.key_findings = [];
      }

      // Format resolution steps as text for the modal
      const formattedSteps = resolutionData.resolution_steps && resolutionData.resolution_steps.length > 0
        ? resolutionData.resolution_steps
          .map((step, idx) => {
            const stepNum = step.step || idx + 1;
            const desc = step.description || step.action_taken || "";
            const action = step.action_taken || "";
            return `${stepNum}. ${desc}${action && action !== desc ? `\n   ${action}` : ""}`;
          })
          .join("\n\n")
        : resolutionData.summary || conversationText;

      // Set AI-generated data
      setAiGeneratedSummary(formattedSteps);
      setAiResolutionSteps(resolutionData.resolution_steps || []);

      // Open resolution modal with AI-generated summary
      setShowResolutionModal(true);
    } catch (error) {
      console.error("Error generating resolution summary:", error);
      alert(`Error generating resolution summary: ${error.message}`);
      // Still open modal with empty summary so user can manually enter
      setAiGeneratedSummary("");
      setAiResolutionSteps([]);
      setShowResolutionModal(true);
    } finally {
      setResolving(false);
    }
  };

  // Handle resolution modal success
  const handleResolutionSuccess = useCallback(async (updatedTicket, createKB, resolutionNotes) => {
    setShowResolutionModal(false);

    // Save resolution summary to database if we have AI data
    if (currentTicketForResolution && aiResolutionSteps && user) {
      try {
        const ticketType = currentTicketForResolution.requesttypes_id === 9 ? 'sap' : 'glpi';
        await supabase
          .from('ticket_resolution_summaries')
          .insert({
            ticket_id: currentTicketForResolution.id,
            ticket_type: ticketType,
            conversation_summary: aiGeneratedSummary || resolutionNotes || '',
            resolution_steps: aiResolutionSteps,
            root_cause: "See conversation history",
            key_findings: [],
            resolved_by: String(user.user_id),
            resolved_at: new Date().toISOString(),
            ai_model: 'gpt-4',
            ai_confidence_score: 0.9,
            status: 'approved',
          });
      } catch (error) {
        console.error('Error saving resolution summary:', error);
      }
    }

    // Update the ticket in openTabs immediately with resolved status
    const resolvedTicketId = currentTicketForResolution?.id || updatedTicket?.id;
    if (resolvedTicketId) {
      setOpenTabs((prev) =>
        prev.map((tab) => {
          if (tab.id === resolvedTicketId) {
            return {
              ...tab,
              ticket: {
                ...tab.ticket,
                ...updatedTicket,
                status: "Solved",
                status_id: 5,
                status_label: "Solved",
                resolution_notes: resolutionNotes || updatedTicket.resolution_notes,
                resolution: resolutionNotes || updatedTicket.resolution,
              },
            };
          }
          return tab;
        })
      );
    }

    // Preserve ticket and AI data before fetchTickets (in case it affects state)
    const preservedTicket = currentTicketForResolution;
    const preservedSummary = aiGeneratedSummary;
    const preservedSteps = aiResolutionSteps;
    const shouldOpenKB = createKB && preservedTicket;

    // Refresh tickets to reflect status change
    await fetchTickets();

    // If user checked "Create Knowledge Base", open KB modal
    // Use preserved values to ensure they're available
    if (shouldOpenKB) {
      // Use the updated ticket with preserved resolution data
      const ticketForKB = {
        ...preservedTicket,
        ...updatedTicket,
        status: "Solved",
        status_id: 5,
        status_label: "Solved",
        resolution_notes: resolutionNotes || updatedTicket.resolution_notes,
        resolution: resolutionNotes || updatedTicket.resolution,
      };
      setCurrentTicketForResolution(ticketForKB);
      setAiGeneratedSummary(preservedSummary);
      setAiResolutionSteps(preservedSteps);
      // Use setTimeout to ensure resolution modal is fully closed before opening KB modal
      setTimeout(() => {
        setShowKBModal(true);
      }, 100);
    } else {
      // Reset state only if not creating KB
      setCurrentTicketForResolution(null);
      setAiGeneratedSummary(null);
      setAiResolutionSteps(null);
    }
  }, [currentTicketForResolution, aiGeneratedSummary, aiResolutionSteps, user, fetchTickets]);

  // Handle KB creation callback from resolution modal
  const handleCreateKB = useCallback((resolvedTicket, resolutionNotes) => {
    // This is called from ResolutionFormModal when checkbox is checked
    // We'll handle opening KB modal in handleResolutionSuccess instead
  }, []);

  // Handle KB modal close
  const handleKBModalClose = useCallback(() => {
    setShowKBModal(false);
    setCurrentTicketForResolution(null);
    setAiGeneratedSummary(null);
    setAiResolutionSteps(null);
  }, []);

  // Handle KB creation success
  const handleKBSuccess = useCallback(() => {
    setShowKBModal(false);
    setCurrentTicketForResolution(null);
    setAiGeneratedSummary(null);
    setAiResolutionSteps(null);
  }, []);

  // Auto-scroll to bottom when conversations change
  useEffect(() => {
    if (activeTabId && conversations[activeTabId]) {
      setTimeout(() => {
        // Scroll inline conversation containers
        const conversationContainers = document.querySelectorAll(
          ".flex-1.overflow-y-auto.p-3"
        );
        conversationContainers.forEach((container) => {
          container.scrollTop = container.scrollHeight;
        });

        // Scroll full-screen conversation modal if open
        const fullScreenContainers = document.querySelectorAll(
          "[data-conversation-container]"
        );
        fullScreenContainers.forEach((container) => {
          container.scrollTop = container.scrollHeight;
        });
      }, 100);
    }
  }, [conversations, activeTabId]);

  // Calculate additional stats
  const additionalStats = useMemo(() => {
    const activeTickets = myTickets.filter(
      (t) => t.status_id !== 5 && t.status_id !== 6
    ).length;
    const highPriorityCount = myTickets.filter(
      (t) => t.priority_id >= 4
    ).length;
    const todayCount = myTickets.filter((t) => {
      const today = new Date();
      const ticketDate = new Date(t.created_at);
      return ticketDate.toDateString() === today.toDateString();
    }).length;

    return { activeTickets, highPriorityCount, todayCount };
  }, [myTickets]);

  // Get current page title based on pathname
  const getCurrentPageTitle = () => {
    if (pathname === "/support/team" || pathname?.includes("/team")) {
      return "Team";
    } else if (
      pathname === "/support/analytics" ||
      pathname?.includes("/analytics")
    ) {
      return "Analytics";
    } else if (
      pathname === "/support/reports" ||
      pathname?.includes("/reports")
    ) {
      return "Reports";
    } else if (pathname === "/kb" || pathname?.startsWith("/kb")) {
      return "Knowledge Base";
    } else if (pathname === "/support" || pathname?.startsWith("/support")) {
      return "Dashboard";
    }
    return "Dashboard";
  };

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="inline-block h-10 w-10 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
          <p className="mt-4 text-muted-foreground font-medium">
            Loading dashboard...
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="h-screen bg-background flex flex-col overflow-hidden">
        <div className="bg-card text-foreground border-b border-border shrink-0">
          <div className="flex items-center justify-between px-4 py-2 gap-4">
            <div className="flex items-center gap-3">
              <div className="text-lg font-semibold text-black uppercase tracking-wider">
                {getCurrentPageTitle()}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={fetchTickets}
                disabled={loading}
                className="text-xs"
              >
                <RefreshCw
                  className={`w-3 h-3 ${loading ? "animate-spin" : ""}`}
                />
                Refresh
              </Button>
              {user?.user_id && <NotificationBell userId={user.user_id} />}
            </div>
          </div>
        </div>

        <div
          className="flex-1 min-h-0 overflow-hidden grid gap-0"
          style={gridStyle}
        >
          <div className="flex flex-col gap-0 h-full overflow-hidden">
            <section className="flex-[0.5] bg-card border border-border rounded-2xl shadow flex flex-col min-h-0 overflow-hidden pb-2">
              <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
                <div>
                  <p className="text-[11px] uppercase tracking-widest text-muted-foreground">
                    Assigned Tickets
                  </p>
                  <h2 className="text-lg font-semibold text-foreground">
                    Ticket Queue
                  </h2>
                </div>
                <span className="text-xs text-muted-foreground">
                  Showing {filteredTickets.length} of {myTickets.length}
                </span>
              </div>
              <div className="flex-1 overflow-y-auto px-3 py-4 space-y-3 min-h-0">
                {loading ? (
                  <div className="flex h-full items-center justify-center">
                    <div className="inline-block h-10 w-10 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent" />
                  </div>
                ) : filteredTickets.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground space-y-2">
                    <Ticket className="w-10 h-10 text-muted-foreground" />
                    <p>
                      {myTickets.length === 0
                        ? "No tickets assigned yet."
                        : "No tickets match the current filters."}
                    </p>
                    <Button
                      variant="default"
                      size="sm"
                      onClick={() => {
                        setFilterStatus("all");
                        setFilterSource("all");
                        setFilterDateRange("all");
                        setSearchTerm("");
                      }}
                    >
                      Clear Filters
                    </Button>
                  </div>
                ) : (
                  filteredTickets.map((ticket, index) => {
                    const StatusIcon = getStatusIcon(ticket.status_id);
                    const SourceIcon = getSourceIcon(ticket.requesttypes_id);
                    const priorityId = ticket.priority_id || 3;

                    return (
                      <motion.div
                        key={ticket.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.02 }}
                        className="border border-border rounded-2xl p-4 space-y-2 bg-card hover:shadow-lg cursor-pointer"
                        onClick={() => handleTicketClick(ticket)}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-semibold text-foreground">
                              #{ticket.id}
                            </h3>
                            <p className="text-sm text-muted-foreground line-clamp-1">
                              {ticket.name || "Untitled Ticket"}
                            </p>
                          </div>
                          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                            {ticket.requesttypes_label || "Source"}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <Badge
                            variant="outline"
                            className={getStatusColor(ticket.status_id)}
                          >
                            <StatusIcon className="w-3 h-3" />
                            {ticket.status_label || "Unknown"}
                          </Badge>
                          <Badge
                            variant="outline"
                            className={getPriorityColor(priorityId)}
                          >
                            <AlertTriangle className="w-3 h-3" />
                            {getPriorityLabel(priorityId)}
                          </Badge>
                          <span className="flex items-center gap-1">
                            <SourceIcon className="w-3 h-3" />
                            {getSourceLabel(ticket.requesttypes_id)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {new Date(ticket.created_at).toLocaleDateString(
                              "en-US",
                              {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              }
                            )}
                          </span>
                          {ticket.users && (
                            <span className="flex items-center gap-1">
                              <User className="w-3 h-3" />
                              {ticket.users.full_name ||
                                ticket.users.email ||
                                "Unknown"}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {ticket.issue_description || ticket.content || "No description available"}
                        </p>
                      </motion.div>
                    );
                  })
                )}
              </div>
            </section>

            <section className="flex-[0.5] bg-card border border-border rounded-2xl shadow flex flex-col min-h-0 overflow-hidden">
              <div className="px-5 py-3 border-b border-border shrink-0">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] uppercase tracking-widest text-muted-foreground">
                      Insights
                    </p>
                    <h2 className="text-lg font-semibold text-foreground">
                      Ticket Trends
                    </h2>
                  </div>
                  <div className="flex gap-2">
                    {trendOptions.map((option) => (
                      <Button
                        key={option.id}
                        variant={
                          trendMode === option.id ? "default" : "outline"
                        }
                        size="sm"
                        onClick={() => setTrendMode(option.id)}
                        className="text-xs"
                      >
                        {option.label}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex-1 p-3 min-h-0 overflow-hidden">
                <Card className="h-full shadow-none border-0">
                  <CardContent className="h-full p-0">
                    <ChartContainer config={{}} className="h-full w-full">
                      {trendMode === "activity" && (
                        <LineChart
                          data={composedData}
                          margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} />
                          <ChartTooltip content={<ChartTooltipContent />} />
                          <Line
                            dataKey="total"
                            stroke="#3b82f6"
                            strokeWidth={2}
                            dot={{ r: 3 }}
                          />
                          <Line
                            dataKey="avg"
                            stroke="#10b981"
                            strokeWidth={2}
                            dot={{ r: 3 }}
                          />
                        </LineChart>
                      )}
                      {trendMode === "status" && (
                        <BarChart
                          data={statusChartData}
                          margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="subject" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} />
                          <ChartTooltip content={<ChartTooltipContent />} />
                          <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                            {statusChartData.map((entry) => (
                              <Cell key={entry.subject} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      )}
                      {trendMode === "category" && (
                        <AreaChart
                          data={treemapData}
                          margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                        >
                          <defs>
                            {treemapData.map((entry, index) => (
                              <linearGradient
                                key={`gradient-${index}`}
                                id={`color${index}`}
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                              >
                                <stop
                                  offset="5%"
                                  stopColor={entry.color || entry.fill || CHART_COLORS[index % CHART_COLORS.length]}
                                  stopOpacity={0.8}
                                />
                                <stop
                                  offset="95%"
                                  stopColor={entry.color || entry.fill || CHART_COLORS[index % CHART_COLORS.length]}
                                  stopOpacity={0}
                                />
                              </linearGradient>
                            ))}
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} />
                          <XAxis
                            dataKey="name"
                            tick={{ fontSize: 10 }}
                            angle={-45}
                            textAnchor="end"
                            height={80}
                          />
                          <YAxis tick={{ fontSize: 10 }} />
                          <ChartTooltip content={<ChartTooltipContent />} />
                          <Area
                            type="monotone"
                            dataKey="value"
                            stroke={CHART_COLORS[0]}
                            fill={`url(#color0)`}
                            strokeWidth={2}
                          />
                        </AreaChart>
                      )}
                    </ChartContainer>
                  </CardContent>
                </Card>
              </div>
              <div className="px-5 pb-4">
                {trendMode === "activity" && (
                  <div className="text-xs text-muted-foreground flex gap-6">
                    <span>
                      Total this week:{" "}
                      <strong className="text-foreground">
                        {stats.total}
                      </strong>
                    </span>
                    <span>
                      New:{" "}
                      <strong className="text-chart-1">{stats.new}</strong>
                    </span>
                    <span>
                      Solved:{" "}
                      <strong className="text-chart-5">{stats.solved}</strong>
                    </span>
                  </div>
                )}
                {trendMode === "category" && (
                  <div className="text-xs text-muted-foreground grid grid-cols-2 gap-2">
                    {treemapData.slice(0, 4).map((entry) => (
                      <div
                        key={entry.name}
                        className="flex items-center justify-between bg-muted px-3 py-2 rounded-xl"
                      >
                        <span className="truncate">{entry.name}</span>
                        <strong className="text-foreground">
                          {entry.value}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>

          <section className="bg-card border border-border rounded-2xl shadow flex flex-col min-h-0 overflow-hidden">
            <div className="flex items-center gap-2 border-b border-border px-3 py-2 overflow-x-auto shrink-0">
              {openTabs.length === 0 ? (
                <span className="text-xs text-muted-foreground">
                  Open a ticket to begin.
                </span>
              ) : (
                openTabs.map((tab) => {
                  const isActive = tab.id === activeTabId;
                  return (
                    <div
                      key={tab.id}
                      className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${isActive
                        ? "bg-secondary text-secondary-foreground"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                        }`}
                    >
                      <button
                        onClick={() => setActiveTabId(tab.id)}
                        className="flex-1 text-left"
                      >
                        <span>{tab.title}</span>
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          closeTab(tab.id);
                        }}
                        className="ml-1 p-0.5 hover:bg-background/50 rounded transition-colors"
                        aria-label="Close tab"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-4 min-h-0">
              {activeTab ? (
                <InlineTicketDetail ticket={activeTab.ticket} />
              ) : (
                <div className="flex h-full flex-col items-center justify-center text-sm text-muted-foreground">
                  <p className="text-sm">No ticket open.</p>
                  <p className="text-xs">
                    Click a ticket from the list to open it in a tab.
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Full Screen Conversation Modal */}
      <AnimatePresence>
        {showFullScreenConversation &&
          (() => {
            const ticket = myTickets.find(
              (t) => t.id === showFullScreenConversation
            );
            if (!ticket) return null;

            return (
              <motion.div
                className="fixed inset-0 z-[100] bg-background/95 backdrop-blur-sm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowFullScreenConversation(null)}
              >
                <motion.div
                  className="absolute inset-4 bg-card border border-border rounded-lg shadow-2xl flex flex-col overflow-hidden"
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.95, opacity: 0 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Header */}
                  <div className="border-b border-border px-6 py-4 flex items-center justify-between bg-card">
                    <div>
                      <h2 className="text-xl font-bold text-foreground">
                        Conversation - Ticket #{ticket.id}
                      </h2>
                      <p className="text-sm text-muted-foreground mt-1">
                        {ticket.name || ticket.title}
                      </p>
                    </div>
                    <button
                      onClick={() => setShowFullScreenConversation(null)}
                      className="p-2 hover:bg-muted rounded-lg transition-colors"
                      title="Close"
                    >
                      <X className="w-5 h-5 text-foreground" />
                    </button>
                  </div>

                  {/* Suggested Actions - Overlay style */}
                  {user &&
                    suggestedActions[ticket.id] &&
                    suggestedActions[ticket.id].length > 0 && (
                      <div className="border-b border-border p-4 bg-muted/50 relative">
                        <div className="flex items-center gap-2 mb-2">
                          <AlertCircle className="w-4 h-4 text-primary" />
                          <h4 className="text-sm font-semibold text-foreground">
                            Suggested Actions
                          </h4>
                        </div>
                        <div className="space-y-2 max-h-[200px] overflow-y-auto">
                          {suggestedActions[ticket.id].map((action, idx) => (
                            <div
                              key={idx}
                              className="flex items-start gap-2 p-2 bg-background rounded border border-border group"
                            >
                              <span className="text-sm font-medium text-primary shrink-0 mt-0.5">
                                {idx + 1}.
                              </span>
                              <span className="text-sm text-foreground flex-1">
                                {action}
                              </span>
                              <button
                                onClick={async () => {
                                  // Remove from UI state
                                  setSuggestedActions((prev) => {
                                    const ticketActions = prev[ticket.id] || [];
                                    const removedAction = ticketActions[idx];
                                    const updated = ticketActions.filter((_, i) => i !== idx);

                                    // Also remove from database if it exists
                                    const ticketType = ticket.requesttypes_id === 9 ? 'sap' : 'glpi';
                                    supabase
                                      .from('ticket_suggested_actions')
                                      .delete()
                                      .eq('ticket_id', ticket.id)
                                      .eq('ticket_type', ticketType)
                                      .eq('action_text', removedAction)
                                      .catch((err) => {
                                        console.error('Error removing suggested action from database:', err);
                                      });

                                    return {
                                      ...prev,
                                      [ticket.id]: updated.length > 0 ? updated : undefined,
                                    };
                                  });
                                }}
                                className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-destructive/10 rounded text-destructive hover:text-destructive shrink-0"
                                title="Remove action"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Messages Area */}
                  <div
                    className="flex-1 overflow-y-auto p-6 bg-muted/30"
                    data-conversation-container
                  >
                    {conversations[ticket.id] &&
                      conversations[ticket.id].length > 0 ? (
                      <div className="space-y-4 max-w-4xl mx-auto">
                        {conversations[ticket.id].map((msg, idx) => {
                          const isTeam = msg.senderType === "team";
                          const showDateSeparator =
                            idx === 0 ||
                            new Date(msg.timestamp).toDateString() !==
                            new Date(
                              conversations[ticket.id][idx - 1].timestamp
                            ).toDateString();

                          return (
                            <div key={idx} className="w-full">
                              {/* Date Separator */}
                              {showDateSeparator && (
                                <div className="flex items-center justify-center my-4">
                                  <div className="text-sm text-muted-foreground bg-background px-3 py-1 rounded-full border border-border">
                                    {new Date(msg.timestamp).toLocaleDateString(
                                      "en-US",
                                      {
                                        weekday: "long",
                                        year: "numeric",
                                        month: "long",
                                        day: "numeric",
                                      }
                                    )}
                                  </div>
                                </div>
                              )}

                              {/* Message Bubble */}
                              <div
                                className={`flex gap-4 ${isTeam ? "justify-end" : "justify-start"
                                  }`}
                              >
                                {!isTeam && (
                                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                                    <User className="w-5 h-5 text-primary" />
                                  </div>
                                )}
                                <div
                                  className={`flex flex-col max-w-[70%] ${isTeam ? "items-end" : "items-start"
                                    }`}
                                >
                                  <div className="flex items-center gap-2 mb-2 px-1">
                                    <span className="text-sm font-medium text-foreground">
                                      {msg.senderName ||
                                        (isTeam
                                          ? user?.full_name || "Team Member"
                                          : "Requester")}
                                    </span>
                                    <span className="text-sm text-muted-foreground">
                                      {new Date(
                                        msg.timestamp
                                      ).toLocaleTimeString([], {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      })}
                                    </span>
                                  </div>
                                  <div
                                    className={`rounded-2xl px-5 py-3 shadow-sm ${isTeam
                                      ? "bg-primary text-primary-foreground rounded-tr-sm"
                                      : "bg-background text-foreground border border-border rounded-tl-sm"
                                      }`}
                                  >
                                    <p className="text-base whitespace-pre-wrap leading-relaxed">
                                      {msg.message}
                                    </p>
                                  </div>
                                </div>
                                {isTeam && (
                                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                                    <User className="w-5 h-5 text-primary" />
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex items-center justify-center h-full min-h-[300px]">
                        <div className="text-center">
                          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
                            <MessageSquare className="w-8 h-8 text-muted-foreground" />
                          </div>
                          <p className="text-sm font-medium text-foreground mb-1">
                            No messages yet
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Start a conversation with the requester
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Message Input Bar */}
                  <div className="border-t border-border bg-background p-4 shrink-0">
                    <div className="flex gap-3 items-center max-w-4xl mx-auto">
                      <Input
                        key={`modal-input-${ticket.id}`}
                        type="text"
                        placeholder="Type a message..."
                        value={newMessages[ticket.id] || ""}
                        onChange={(e) => {
                          const { value, selectionStart } = e.target;
                          setNewMessages(prev => ({
                            ...prev,
                            [ticket.id]: value
                          }));
                          // Restore cursor position after state update
                          setTimeout(() => {
                            const input = e.target;
                            if (input) {
                              input.selectionStart = selectionStart;
                              input.selectionEnd = selectionStart;
                              input.focus();
                            }
                          }, 0);
                        }}
                        onKeyDown={(e) => {
                          const currentMessage = newMessages[ticket.id] || "";
                          if (
                            e.key === "Enter" &&
                            !e.shiftKey &&
                            currentMessage.trim()
                          ) {
                            e.preventDefault();
                            handleSendMessage(ticket);
                          }
                        }}
                        className="flex-1"
                        disabled={sendingMessage}
                        autoComplete="off"
                      />
                      <Button
                        onClick={() => handleSendMessage(ticket)}
                        disabled={!newMessages[ticket.id]?.trim() || sendingMessage}
                        size="default"
                        className="shrink-0"
                      >
                        {sendingMessage ? (
                          <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <Send className="w-4 h-4 mr-2" />
                            Send
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            );
          })()}
      </AnimatePresence>

      {/* Resolution Form Modal */}
      {showResolutionModal && currentTicketForResolution && (
        <ResolutionFormModal
          ticket={currentTicketForResolution}
          isOpen={showResolutionModal}
          onClose={() => {
            setShowResolutionModal(false);
            setCurrentTicketForResolution(null);
            setAiGeneratedSummary(null);
            setAiResolutionSteps(null);
          }}
          onSuccess={handleResolutionSuccess}
          onCreateKB={handleCreateKB}
          ticketSource={currentTicketForResolution.requesttypes_label || "glpi"}
          initialResolutionNotes={aiGeneratedSummary || ""}
        />
      )}

      {/* KB Creation Modal */}
      {showKBModal && currentTicketForResolution && (
        <CreateKBFromTicketModal
          ticketId={currentTicketForResolution.id}
          isOpen={showKBModal}
          onClose={handleKBModalClose}
          onSuccess={handleKBSuccess}
          ticketSource={currentTicketForResolution.requesttypes_label || "glpi"}
          ticketData={currentTicketForResolution}
          resolutionSteps={aiResolutionSteps || aiGeneratedSummary || ""}
        />
      )}
    </>
  );
}
