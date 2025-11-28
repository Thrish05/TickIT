"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import {
  CheckCircle,
  Maximize2,
  X,
  User,
  MessageSquare,
  Send,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";
import SlaStatusCard from "../sla/SlaStatusCard";
import { getUser } from "@/lib/auth";
import ResolutionFormModal from "./ResolutionFormModal";
import CreateKBFromTicketModal from "./CreateKBFromTicketModal";
import { supabase } from "@/lib/supabaseClient";
import { Input } from "../ui/input";
import { Button } from "../ui/button";

const getStatusBadgeClass = (status) => {
  const normalized = (status || "").toLowerCase();

  if (normalized.includes("new") || normalized.includes("open")) {
    return "bg-blue-100 text-blue-700 border border-blue-200";
  } else if (
    normalized.includes("progress") ||
    normalized.includes("processing") ||
    normalized.includes("assigned")
  ) {
    return "bg-amber-100 text-amber-700 border border-amber-200";
  } else if (normalized.includes("solved") || normalized.includes("resolved")) {
    return "bg-green-100 text-green-700 border border-green-200";
  } else if (normalized.includes("closed")) {
    return "bg-gray-100 text-gray-700 border border-gray-200";
  } else if (normalized.includes("pending")) {
    return "bg-violet-100 text-violet-700 border border-violet-200";
  }
  return "bg-gray-100 text-gray-700 border border-gray-200";
};

const getPriorityBadgeClass = (priority) => {
  if (priority >= 5) {
    return "bg-red-100 text-red-700 border border-red-200";
  } else if (priority >= 4) {
    return "bg-orange-100 text-orange-700 border border-orange-200";
  } else if (priority >= 3) {
    return "bg-yellow-100 text-yellow-700 border border-yellow-200";
  }
  return "bg-green-100 text-green-700 border border-green-200";
};

const formatDate = (dateString) => {
  if (!dateString) return "N/A";
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateString;
  }
};

const InfoRow = ({ label, value, className = "" }) => (
  <div
    className={`flex justify-between items-start py-2.5 border-b border-gray-200/50 last:border-0 ${className}`}
  >
    <span className="text-sm font-medium text-gray-600 flex-shrink-0 pr-4">
      {label}
    </span>
    <span className="text-sm text-gray-900 text-right font-semibold flex-1">
      {value || "N/A"}
    </span>
  </div>
);

// Check if user can resolve a ticket
// User can resolve if:
// 1. User exists
// 2. Ticket is assigned to the user (via _users_id_assign or assigned_to_user_id)
// 3. User is a support employee, admin, or super admin
const canUserResolveTicket = (user, ticket) => {
  if (!user || !ticket) return false;

  const userRole = user.role?.toLowerCase();

  // Only support employees can resolve tickets
  if (userRole === "support employee" || userRole === "support_employee") {
    const assignedUserId =
      ticket._users_id_assign ||
      ticket.assigned_to_user_id ||
      ticket.assigned_to;

    // For Solman tickets, assigned_to is a text field that might contain user_id, email, or username
    // Convert all to strings for reliable comparison
    const assignedUserIdStr = assignedUserId
      ? String(assignedUserId).trim()
      : null;
    const userUserIdStr = user.user_id ? String(user.user_id).trim() : null;
    const userEmailStr = user.email
      ? String(user.email).trim().toLowerCase()
      : null;
    const userUsernameStr = user.username ? String(user.username).trim() : null;

    // Also check the original values in case they match without conversion
    const matches =
      (assignedUserIdStr && userUserIdStr === userUserIdStr) ||
      (assignedUserIdStr &&
        userEmailStr &&
        assignedUserIdStr.toLowerCase() === userEmailStr) ||
      (assignedUserIdStr &&
        userUsernameStr &&
        assignedUserIdStr.toLowerCase() === userUsernameStr.toLowerCase()) ||
      (assignedUserId &&
        user.user_id &&
        String(assignedUserId) === String(user.user_id)) ||
      (assignedUserId &&
        user.email &&
        String(assignedUserId).toLowerCase() ===
        String(user.email).toLowerCase()) ||
      (assignedUserId &&
        user.username &&
        String(assignedUserId).toLowerCase() ===
        String(user.username).toLowerCase());

    console.log("canUserResolveTicket - Assignment check:", {
      isSolman: ticket._is_solman || ticket._source === "solman",
      assignedUserId,
      assignedUserIdStr,
      user: {
        user_id: user.user_id,
        user_id_str: userUserIdStr,
        email: user.email,
        email_str: userEmailStr,
        username: user.username,
        username_str: userUsernameStr,
      },
      matches,
    });

    return matches;
  }

  return false;
};

export default function EnhancedTicketDetail({
  ticket,
  onClose,
  source = "GLPI",
  onTicketUpdated,
  isFullPage = false,
}) {
  const [showResolutionModal, setShowResolutionModal] = useState(false);
  const [showKBModal, setShowKBModal] = useState(false);
  const [kbTicket, setKbTicket] = useState(null);
  const [localTicketStatus, setLocalTicketStatus] = useState(
    ticket?.status || ticket?.status_label
  );
  const [slaDeadline, setSlaDeadline] = useState(null);
  const [showFullScreenComments, setShowFullScreenComments] = useState(false);
  // Conversation state
  const [conversations, setConversations] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);
  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);

  // Get user early so it can be used in useEffect hooks
  // Memoize user to prevent infinite re-renders - use specific properties for dependency
  const userData = getUser();
  const userId = userData?.user_id;
  const userFullName = userData?.full_name;
  const userRole = userData?.role;

  // Memoize user object to prevent recreation on every render
  const user = useMemo(() => userData, [userId, userFullName, userRole]);

  // Effect to open KB modal when kbTicket is set
  useEffect(() => {
    if (kbTicket) {
      console.log(
        "useEffect: kbTicket is set, opening KB modal. kbTicket:",
        kbTicket
      );
      setShowKBModal(true);
    } else {
      console.log("useEffect: kbTicket is null, closing KB modal");
      setShowKBModal(false);
    }
  }, [kbTicket]);

  if (!ticket) return null;

  // Fetch SLA deadline
  useEffect(() => {
    const ticketId = ticket?.id;
    if (!ticketId || source === "Solman" || source === "solman") return;

    const fetchSlaDeadline = async () => {
      try {
        const { data, error } = await supabase
          .from("sla_tracking")
          .select("resolution_deadline")
          .eq("ticket_id", ticketId)
          .maybeSingle();

        if (!error && data?.resolution_deadline) {
          setSlaDeadline(data.resolution_deadline);
        }
      } catch (err) {
        console.error("Error fetching SLA deadline:", err);
      }
    };

    fetchSlaDeadline();
  }, [ticket?.id, source]);

  // Fetch conversations from database
  // Use ref to track if conversations have been initialized to prevent re-initialization
  const conversationsInitializedRef = useRef(null);

  useEffect(() => {
    if (!ticket) return;

    // Only fetch conversations once per ticket ID
    const ticketId = ticket.id;
    if (conversationsInitializedRef.current === ticketId) {
      return; // Already initialized for this ticket
    }

    const fetchConversations = async () => {
      try {
        // Determine ticket type: 'glpi' or 'sap'
        const ticketType = ticket._is_solman ? "sap" : "glpi";

        // Fetch conversations from database
        const { data: dbConversations, error } = await supabase
          .from("ticket_conversations")
          .select("*")
          .eq("ticket_id", ticketId)
          .eq("ticket_type", ticketType)
          .eq("is_deleted", false)
          .order("created_at", { ascending: true });

        if (error) {
          console.error("Error fetching conversations:", error);
          return;
        }

        // Transform database conversations to component format and deduplicate
        const seenIds = new Set();
        const seenMessages = new Set();
        let formattedConversations = (dbConversations || [])
          .filter((conv) => {
            // Deduplicate by ID
            if (seenIds.has(conv.id)) {
              return false;
            }
            seenIds.add(conv.id);

            // Also deduplicate by message content and sender within a short time window
            const messageKey = `${conv.message?.substring(0, 100)}_${conv.sender_id
              }_${conv.sender_type}`;
            if (seenMessages.has(messageKey)) {
              return false;
            }
            seenMessages.add(messageKey);

            return true;
          })
          .map((conv) => ({
            id: conv.id,
            message: conv.message,
            senderType:
              conv.sender_type === "requester" ? "user" : conv.sender_type, // Map 'requester' to 'user' for UI
            senderName: conv.sender_name || "Unknown",
            senderId: conv.sender_id,
            sender_email: conv.sender_email, // Include email for user comparison
            timestamp: conv.created_at,
            messageType: conv.message_type,
            isEdited: conv.is_edited,
            editedAt: conv.edited_at,
          }));

        // If no conversations exist, initialize with ticket description as first message
        // Check if a conversation with similar content already exists to avoid duplicates
        if (formattedConversations.length === 0) {
          const description =
            ticket.description ||
            ticket.content ||
            ticket.content_text ||
            ticket.body;
          const requesterName =
            ticket.users?.full_name ||
            ticket.users?.email?.split("@")[0] ||
            ticket._users_requester_label ||
            "Requester";

          if (description && description !== "No description provided") {
            // First check if a message with similar content already exists
            const { data: existingMessages } = await supabase
              .from("ticket_conversations")
              .select("id, message")
              .eq("ticket_id", ticketId)
              .eq("ticket_type", ticketType)
              .eq("is_deleted", false)
              .limit(1);

            // Only insert if no similar message exists
            const hasSimilarMessage = existingMessages?.some((msg) => {
              const msgText = msg.message?.trim() || "";
              const descText = description.trim().substring(0, 100); // Check first 100 chars
              return msgText.includes(descText) || descText.includes(msgText);
            });

            if (!hasSimilarMessage) {
              // Create initial conversation message in database
              const { data: insertedMessage, error: insertError } =
                await supabase
                  .from("ticket_conversations")
                  .insert({
                    ticket_id: ticketId,
                    ticket_type: ticketType,
                    sender_id: ticket._users_requester_id || null,
                    sender_type: "requester",
                    sender_name: requesterName,
                    sender_email: ticket.users?.email || null,
                    message: description,
                    message_type: "text",
                  })
                  .select()
                  .single();

              if (!insertError && insertedMessage) {
                // Add the inserted message with its ID to prevent duplicates
                formattedConversations = [
                  {
                    id: insertedMessage.id,
                    message: insertedMessage.message,
                    senderType: "user",
                    senderName: insertedMessage.sender_name || requesterName,
                    senderId: insertedMessage.sender_id,
                    timestamp: insertedMessage.created_at,
                    messageType: insertedMessage.message_type,
                    isEdited: insertedMessage.is_edited,
                    editedAt: insertedMessage.edited_at,
                  },
                ];
              }
            } else {
              // If similar message exists, refetch to get all conversations
              const { data: refetchedConversations } = await supabase
                .from("ticket_conversations")
                .select("*")
                .eq("ticket_id", ticketId)
                .eq("ticket_type", ticketType)
                .eq("is_deleted", false)
                .order("created_at", { ascending: true });

              if (refetchedConversations && refetchedConversations.length > 0) {
                // Deduplicate refetched conversations
                const refetchSeenIds = new Set();
                formattedConversations = refetchedConversations
                  .filter((conv) => {
                    if (refetchSeenIds.has(conv.id)) {
                      return false;
                    }
                    refetchSeenIds.add(conv.id);
                    return true;
                  })
                  .map((conv) => ({
                    id: conv.id,
                    message: conv.message,
                    senderType:
                      conv.sender_type === "requester"
                        ? "user"
                        : conv.sender_type,
                    senderName: conv.sender_name || "Unknown",
                    senderId: conv.sender_id,
                    timestamp: conv.created_at,
                    messageType: conv.message_type,
                    isEdited: conv.is_edited,
                    editedAt: conv.edited_at,
                  }));
              }
            }
          }
        }

        setConversations(formattedConversations);
        conversationsInitializedRef.current = ticketId;
      } catch (error) {
        console.error("Error initializing conversations:", error);
      }
    };

    fetchConversations();

    // Set up real-time subscription for new messages
    const ticketType = ticket._is_solman ? "sap" : "glpi";
    const channelName = `ticket_conversations_${ticketId}_${ticketType}`;

    console.log("Setting up conversations subscription in EnhancedTicketDetail:", {
      ticketId,
      ticketType,
      channelName,
    });

    let channel;
    try {
      channel = supabase
        .channel(channelName)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "ticket_conversations",
            filter: `ticket_id=eq.${ticketId} AND ticket_type=eq.${ticketType}`,
          },
          (payload) => {
            console.log("📨 Raw INSERT event received in EnhancedTicketDetail:", payload);

            const newConv = payload.new;
            if (!newConv) {
              console.error("❌ No message data in payload");
              return;
            }

            console.log(
              "New conversation message received (real-time) in EnhancedTicketDetail:",
              {
                ticketId,
                ticketType: newConv.ticket_type,
                senderType: newConv.sender_type,
                senderId: newConv.sender_id,
                messagePreview: newConv.message?.substring(0, 50),
              }
            );

            // Only add if it's not already in conversations (avoid duplicates)
            setConversations((prev) => {
              // Check for duplicates by ID first (most reliable)
              const existsById = prev.some((c) => c.id === newConv.id);
              if (existsById) {
                console.log("Duplicate message detected by ID, skipping");
                return prev;
              }

              // Also check for duplicates by content and sender within a short time window
              // This prevents duplicate messages that might have been inserted twice
              const timeWindow = 5000; // 5 seconds
              const existsByContent = prev.some((c) => {
                const timeDiff = Math.abs(
                  new Date(c.timestamp).getTime() -
                  new Date(newConv.created_at).getTime()
                );
                return (
                  c.message === newConv.message &&
                  c.senderId === newConv.sender_id &&
                  timeDiff < timeWindow
                );
              });

              if (existsByContent) {
                console.log("Duplicate message detected by content, skipping");
                return prev;
              }

              console.log("Adding new message to conversations");
              return [
                ...prev,
                {
                  id: newConv.id,
                  message: newConv.message,
                  senderType:
                    newConv.sender_type === "requester"
                      ? "user"
                      : newConv.sender_type,
                  senderName: newConv.sender_name || "Unknown",
                  senderId: newConv.sender_id,
                  sender_email: newConv.sender_email, // Add sender email for better identification
                  timestamp: newConv.created_at,
                  messageType: newConv.message_type,
                  isEdited: newConv.is_edited,
                  editedAt: newConv.edited_at,
                },
              ];
            });
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "ticket_conversations",
            filter: `ticket_id=eq.${ticketId} AND ticket_type=eq.${ticketType}`,
          },
          (payload) => {
            console.log("📝 Raw UPDATE event received in EnhancedTicketDetail:", payload);

            const updatedConv = payload.new;
            if (!updatedConv) {
              console.error("❌ No message data in update payload");
              return;
            }

            console.log(
              "Conversation message updated (real-time) in EnhancedTicketDetail:",
              {
                messageId: updatedConv.id,
                ticketId: updatedConv.ticket_id,
              }
            );

            // Update the specific message in conversations
            setConversations((prev) => {
              const updated = prev.map((c) => {
                if (c.id === updatedConv.id) {
                  return {
                    ...c,
                    message: updatedConv.message,
                    messageType: updatedConv.message_type,
                    isEdited: updatedConv.is_edited,
                    editedAt: updatedConv.edited_at,
                  };
                }
                return c;
              });
              return updated;
            });
          }
        )
        .subscribe((status, err) => {
          const errorMessage = err?.message || err?.toString() || err || "Unknown error";
          console.log("🔔 Conversations subscription status in EnhancedTicketDetail:", status, err ? errorMessage : "No error");

          if (status === "SUBSCRIBED") {
            console.log("✅ Successfully subscribed to ticket_conversations real-time updates");
            console.log("📋 Channel name:", channelName);
            console.log("🎫 Ticket ID:", ticketId, "Type:", ticketType);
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
      console.error("❌ Error setting up conversations subscription:", subscriptionError);
    }

    return () => {
      console.log("Cleaning up conversation subscription");
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticket?.id]); // Only depend on ticket ID to initialize once per ticket

  // Auto-scroll to bottom when conversations change
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [conversations]);

  // Handle sending messages
  const handleSendMessage = useCallback(async () => {
    if (!newMessage.trim() || !ticket || !user || sendingMessage) return;

    setSendingMessage(true);
    const messageText = newMessage.trim();

    // Determine ticket type and sender type
    const ticketType = ticket._is_solman ? "sap" : "glpi";
    const isSupportEmployee =
      user.role === "support employee" || user.role === "support_employee";
    const senderType = isSupportEmployee ? "team" : "requester";

    // Check if message contains action keywords
    const actionKeywords = [
      "action:",
      "suggestion:",
      "recommendation:",
      "step 1",
      "1.",
      "2.",
      "3.",
    ];
    const messageLower = messageText.toLowerCase();
    const hasActionKeywords = actionKeywords.some((keyword) =>
      messageLower.includes(keyword)
    );
    const messageType = hasActionKeywords ? "action" : "text";

    // Create optimistic message for immediate UI update
    const optimisticMessage = {
      id: `temp-${Date.now()}`,
      message: messageText,
      senderType: senderType === "requester" ? "user" : senderType,
      senderName: user.full_name || user.email,
      senderId: user.user_id,
      timestamp: new Date().toISOString(),
      messageType: messageType,
    };

    // Update local state immediately for optimistic UI
    setConversations((prev) => [...prev, optimisticMessage]);

    try {
      // Save message to database
      const { data: savedMessage, error } = await supabase
        .from("ticket_conversations")
        .insert({
          ticket_id: ticket.id,
          ticket_type: ticketType,
          sender_id: user.user_id,
          sender_type: senderType,
          sender_name: user.full_name || null,
          sender_email: user.email || null,
          message: messageText,
          message_type: messageType,
        })
        .select()
        .single();

      if (error) {
        console.error("Error saving message:", error);
        // Remove optimistic message on error
        setConversations((prev) =>
          prev.filter((m) => m.id !== optimisticMessage.id)
        );
        alert("Failed to send message. Please try again.");
        setSendingMessage(false);
        return;
      }

      // Replace optimistic message with saved message
      setConversations((prev) =>
        prev.map((m) =>
          m.id === optimisticMessage.id
            ? {
              id: savedMessage.id,
              message: savedMessage.message,
              senderType:
                savedMessage.sender_type === "requester"
                  ? "user"
                  : savedMessage.sender_type,
              senderName: savedMessage.sender_name || "Unknown",
              senderId: savedMessage.sender_id,
              timestamp: savedMessage.created_at,
              messageType: savedMessage.message_type,
              isEdited: savedMessage.is_edited,
              editedAt: savedMessage.edited_at,
            }
            : m
        )
      );

      // Send notifications based on sender type
      // This runs asynchronously, don't wait for it
      fetch("/api/conversations/notify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ticket_id: ticket.id,
          ticket_type: ticketType,
          sender_type: senderType,
          sender_name: user.full_name || user.email,
          message: messageText,
        }),
      }).catch((error) => {
        console.error("Error sending conversation notifications:", error);
        // Don't show error to user - notification failure shouldn't block message sending
      });
    } catch (error) {
      console.error("Error sending message:", error);
      // Remove optimistic message on error
      setConversations((prev) =>
        prev.filter((m) => m.id !== optimisticMessage.id)
      );
      alert("Failed to send message. Please try again.");
    } finally {
      // Clear message input
      setNewMessage("");
      setSendingMessage(false);

      // Refocus input after sending
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
        }
      }, 100);
    }
  }, [newMessage, ticket, user, sendingMessage]);

  const {
    id,
    title,
    name,
    description,
    content,
    content_text,
    body,
    status,
    status_label,
    status_id,
    category,
    itilcategory_label,
    priority,
    priority_label,
    priority_id,
    date,
    created_at,
    updated_at,
    requester,
    users,
    _users_id_assign,
    _groups_assign_id,
    _groups_assign_label,
    urgency_id,
    urgency_label,
    impact_id,
    impact_label,
    requesttypes_label,
    type_label,
    resolution,
    resolution_notes,
    comments,
    system_id,
    component,
    assigned_to,
  } = ticket;

  // Use correct field for description (try multiple possible fields)
  const ticketDescription =
    description ||
    content ||
    content_text ||
    body ||
    name ||
    title ||
    "No description provided";

  // Use correct field names from ticket object
  const ticketStatus =
    localTicketStatus ||
    status ||
    status_label ||
    (status_id === 1
      ? "New"
      : status_id === 2
        ? "Processing (assigned)"
        : status_id === 3
          ? "Pending"
          : status_id === 4
            ? "Solved"
            : status_id === 5
              ? "Closed"
              : "Unknown");
  const ticketCategory = category || itilcategory_label || "Uncategorized";
  const ticketPriority = priority || priority_label || "Medium";
  const ticketCreatedAt = created_at || date;
  const ticketUpdatedAt = updated_at;
  const ticketRequester =
    requester || users?.full_name || users?.email || "Unknown";

  const statusBadge = getStatusBadgeClass(ticketStatus);
  const priorityBadge = getPriorityBadgeClass(priority || 3);

  // Check if ticket is already resolved (use local status if updated)
  const currentStatus = ticketStatus;
  const isResolved =
    currentStatus?.toLowerCase().includes("solved") ||
    currentStatus?.toLowerCase().includes("resolved") ||
    currentStatus?.toLowerCase().includes("closed");

  // Check if current user can resolve this ticket
  const canResolve = canUserResolveTicket(user, ticket);

  // Debug logging to help diagnose button visibility
  useEffect(() => {
    const isAssigned =
      ticket._users_id_assign ||
      ticket.assigned_to_user_id ||
      ticket.assigned_to;
    console.log("EnhancedTicketDetail - Button visibility check:", {
      ticketId: id,
      status: currentStatus,
      isResolved,
      canResolve,
      isSolman: ticket._is_solman || ticket._source === "solman",
      user: {
        user_id: user?.user_id,
        role: user?.role,
        team_id: user?.team_id,
        email: user?.email,
        username: user?.username,
      },
      ticket: {
        _groups_assign_id: ticket._groups_assign_id,
        group_assigned_id: ticket.group_assigned_id,
        category: ticket.category,
        itilcategory_id: ticket.itilcategory_id,
        _users_id_assign: ticket._users_id_assign,
        assigned_to_user_id: ticket.assigned_to_user_id,
        assigned_to: ticket.assigned_to,
        isAssigned: isAssigned,
      },
      willShowResolveButton: !isResolved && canResolve,
    });
  }, [id, currentStatus, isResolved, canResolve, user, ticket]);

  const handleResolveClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    console.log("Resolve button clicked, opening resolution modal");
    setShowResolutionModal(true);
  };

  const handleResolutionSuccess = (updatedTicket) => {
    setShowResolutionModal(false);

    // Update local status immediately so resolve button disappears right away
    const resolvedStatus =
      updatedTicket.status || updatedTicket.status_label || "Solved";
    setLocalTicketStatus(resolvedStatus);

    // Update ticket state via callback so parent component is notified
    if (onTicketUpdated) {
      const resolvedTicket = {
        ...ticket,
        ...updatedTicket,
        status: resolvedStatus,
        status_label: resolvedStatus,
      };
      onTicketUpdated(resolvedTicket);
    }
  };

  const handleCreateKB = (resolvedTicket, resolutionSteps) => {
    console.log("handleCreateKB called with:", {
      resolvedTicket,
      resolutionSteps,
    });

    // Store ticket with resolution steps for KB creation FIRST
    const ticketWithResolution = {
      ...resolvedTicket,
      resolution_notes:
        resolutionSteps ||
        resolvedTicket.resolution_notes ||
        resolvedTicket.resolution,
      resolution:
        resolutionSteps ||
        resolvedTicket.resolution ||
        resolvedTicket.resolution_notes,
      status: resolvedTicket.status || resolvedTicket.status_label || "Solved",
    };

    console.log("handleCreateKB: Setting kbTicket to:", ticketWithResolution);

    // Set kbTicket FIRST - this will trigger the useEffect to open the modal
    setKbTicket(ticketWithResolution);

    // Update local ticket status to hide resolve button (without calling onTicketUpdated)
    // This prevents the modal from closing
    setLocalTicketStatus("Solved");

    // DON'T call onTicketUpdated here - it would close the modal
    // We'll update it after KB article is successfully created

    // Close the resolution modal if it's still open
    setShowResolutionModal(false);
  };

  const handleKBSuccess = (article) => {
    setShowKBModal(false);
    setKbTicket(null);
    console.log("KB Article created:", article);

    // Update parent component with resolved ticket status
    if (onTicketUpdated) {
      const resolvedTicket = {
        ...ticket,
        status: ticketStatus || "Solved",
        status_label: ticketStatus || "Solved",
      };
      onTicketUpdated(resolvedTicket);
    }

    // Close the ticket details window after a short delay to allow state updates
    setTimeout(() => {
      onClose();
    }, 300);
  };

  const sourceColors = {
    GLPI: "from-gray-100 to-gray-200",
    Email: "from-gray-100 to-gray-200",
    Chat: "from-gray-100 to-gray-200",
    Solman: "from-gray-100 to-gray-200",
  };

  const sourceColor = sourceColors[source] || sourceColors.GLPI;

  // Build activity timeline
  const timeline = [
    {
      label: "Ticket created",
      detail: `Submitted by ${ticketRequester?.split("@")[0]?.replace(/\./g, " ") ||
        ticketRequester ||
        "Unknown"
        }`,
      timestamp: ticketCreatedAt,
      icon: "📝",
    },
    {
      label: `Status: ${ticketStatus}`,
      detail: "Current ticket status",
      timestamp: ticketCreatedAt,
      icon: "🔄",
    },
    {
      label: `Category: ${ticketCategory}`,
      detail: "Ticket category assigned",
      timestamp: ticketCreatedAt,
      icon: "🏷️",
    },
  ];

  // Full page layout
  if (isFullPage) {
    return (
      <>
        <div className="flex flex-1 flex-col overflow-hidden bg-background">
          {/* Header */}
          <div className="bg-card border-b px-6 py-5 flex-shrink-0">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-xs font-semibold text-muted-foreground bg-muted px-3 py-1 rounded-full border">
                    {source} TICKET #{id}
                  </span>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold border ${statusBadge}`}
                  >
                    {ticketStatus}
                  </span>
                  {ticketPriority && (
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-semibold border ${priorityBadge}`}
                    >
                      Priority {ticketPriority}
                    </span>
                  )}
                </div>
                <div className="flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <h1 className="text-2xl font-bold text-foreground truncate pr-4">
                      {title || name}
                    </h1>
                    {ticketCategory && (
                      <p className="text-muted-foreground text-sm mt-2">
                        {ticketCategory}
                      </p>
                    )}
                  </div>

                  {/* Additional Details Section */}
                  <div className="bg-muted border rounded-lg p-3 flex-shrink-0 w-1/3">
                    <div className="flex items-start gap-2">
                      <div className="flex-shrink-0 w-4 h-4 text-primary mt-0.5">
                        ℹ️
                      </div>
                      <div>
                        <h4 className="font-semibold text-foreground text-xs mb-0.5">
                          Ticket Information
                        </h4>
                        <p className="text-muted-foreground text-xs leading-tight">
                          Imported from {source}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <button
                onClick={onClose}
                className="cursor-pointer flex-shrink-0 w-10 h-10 rounded-full bg-muted hover:bg-muted/80 border flex items-center justify-center text-foreground hover:text-foreground transition-all duration-200 ml-4"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto bg-background">
            <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)]">
              {/* Left Column - Key Information */}
              <div className="border-r border-border p-6">
                <div className="space-y-6">
                  {/* Quick Info Card */}
                  <div className="bg-card border rounded-lg p-4">
                    <h3 className="font-semibold text-foreground text-sm mb-4 pb-2 border-b">
                      Quick Info
                    </h3>
                    <div className="space-y-1">
                      <InfoRow label="Ticket ID" value={`#${id}`} />
                      <InfoRow label="Status" value={ticketStatus} />
                      {ticketPriority && (
                        <InfoRow label="Priority" value={ticketPriority} />
                      )}
                      <InfoRow label="Category" value={ticketCategory} />
                      <InfoRow label="Source" value={source} />
                      {slaDeadline && (
                        <InfoRow
                          label="SLA Deadline"
                          value={formatDate(slaDeadline)}
                        />
                      )}
                    </div>
                  </div>

                  {/* Timeline Card */}
                  <div className="bg-card border rounded-lg p-4">
                    <h3 className="font-semibold text-foreground text-sm mb-4 pb-2 border-b">
                      Timeline
                    </h3>
                    <div className="space-y-3">
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">
                          Created
                        </p>
                        <p className="text-sm font-semibold text-foreground">
                          {formatDate(ticketCreatedAt)}
                        </p>
                      </div>
                      {ticketUpdatedAt &&
                        ticketUpdatedAt !== ticketCreatedAt && (
                          <div>
                            <p className="text-xs text-muted-foreground mb-1">
                              Last Updated
                            </p>
                            <p className="text-sm font-semibold text-foreground">
                              {formatDate(ticketUpdatedAt)}
                            </p>
                          </div>
                        )}
                    </div>
                  </div>

                  {/* Activity Timeline */}
                  <div className="bg-card border rounded-lg p-4">
                    <h3 className="font-semibold text-foreground text-sm mb-4 pb-2 border-b">
                      Activity Timeline
                    </h3>
                    <div className="space-y-3">
                      {timeline.map((event, idx) => (
                        <div key={idx} className="relative flex gap-3">
                          {/* Timeline line */}
                          {idx !== timeline.length - 1 && (
                            <div className="absolute left-4 top-6 bottom-0 w-0.5 bg-border" />
                          )}

                          {/* Icon */}
                          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-muted border flex items-center justify-center text-xs">
                            {event.icon}
                          </div>

                          {/* Content */}
                          <div className="flex-1 min-w-0 pb-3">
                            <h4 className="font-semibold text-foreground text-xs mb-0.5">
                              {event.label}
                            </h4>
                            <p className="text-xs text-muted-foreground mb-1">
                              {event.detail}
                            </p>
                            <span className="text-xs text-muted-foreground">
                              {formatDate(event.timestamp)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* SLA Status Card - Only show for GLPI tickets, not Solman */}
                  {source !== "Solman" && source !== "solman" && (
                    <SlaStatusCard ticketId={id} />
                  )}
                </div>
              </div>

              {/* Right Column - Description & Details */}
              <div className="p-6">
                <div className="space-y-6">
                  {/* Issue Description */}
                  <div>
                    <h3 className="font-semibold text-foreground text-base mb-4 flex items-center gap-2">
                      <span className="w-1 h-5 bg-primary rounded"></span>
                      Issue Description
                    </h3>
                    <div className="bg-card border rounded-lg p-6">
                      {(ticket.issue_description || ticketDescription) &&
                        (ticket.issue_description || ticketDescription) !== "No description provided" ? (
                        <div className="max-w-none">
                          <ReactMarkdown
                            components={{
                              p: ({ children }) => (
                                <p className="text-foreground mb-4 text-base leading-7 font-normal">
                                  {children}
                                </p>
                              ),
                              strong: ({ children }) => (
                                <strong className="text-foreground font-bold text-base">
                                  {children}
                                </strong>
                              ),
                              h1: ({ children }) => (
                                <h1 className="text-foreground font-bold text-xl mb-3 mt-6 first:mt-0">
                                  {children}
                                </h1>
                              ),
                              h2: ({ children }) => (
                                <h2 className="text-foreground font-semibold text-lg mb-2 mt-5 first:mt-0">
                                  {children}
                                </h2>
                              ),
                              h3: ({ children }) => (
                                <h3 className="text-foreground font-semibold text-base mb-2 mt-4 first:mt-0">
                                  {children}
                                </h3>
                              ),
                              ul: ({ children }) => (
                                <ul className="list-disc list-outside text-foreground space-y-2 ml-6 mb-4">
                                  {children}
                                </ul>
                              ),
                              ol: ({ children }) => (
                                <ol className="list-decimal list-outside text-foreground space-y-2 ml-6 mb-4">
                                  {children}
                                </ol>
                              ),
                              li: ({ children }) => (
                                <li className="text-foreground text-base leading-7 pl-2">
                                  {children}
                                </li>
                              ),
                              hr: () => <hr className="border-border my-6" />,
                            }}
                          >
                            {ticket.issue_description || ticketDescription}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        <p className="text-muted-foreground italic text-base">
                          No issue description provided
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Troubleshooting Attempts */}
                  <div>
                    <div>
                      <h3 className="font-semibold text-foreground text-base mb-4 flex items-center gap-2">
                        <span className="w-1 h-5 bg-primary rounded"></span>
                        Troubleshooting Attempts
                      </h3>
                      <div className="bg-card border rounded-lg p-6">
                        {ticket.troubleshooting_attempted ? (
                          <div className="max-w-none">
                            <ReactMarkdown
                              components={{
                                p: ({ children }) => (
                                  <p className="text-foreground mb-4 text-base leading-7 font-normal">
                                    {children}
                                  </p>
                                ),
                                strong: ({ children }) => (
                                  <strong className="text-foreground font-bold text-base">
                                    {children}
                                  </strong>
                                ),
                                ul: ({ children }) => (
                                  <ul className="list-disc list-outside text-foreground space-y-2 ml-6 mb-4">
                                    {children}
                                  </ul>
                                ),
                                ol: ({ children }) => (
                                  <ol className="list-decimal list-outside text-foreground space-y-2 ml-6 mb-4">
                                    {children}
                                  </ol>
                                ),
                                li: ({ children }) => (
                                  <li className="text-foreground text-base leading-7 pl-2">
                                    {children}
                                  </li>
                                ),
                              }}
                            >
                              {ticket.troubleshooting_attempted}
                            </ReactMarkdown>
                          </div>
                        ) : (
                          <p className="text-muted-foreground italic text-base">
                            No troubleshooting attempts recorded
                          </p>
                        )}
                      </div>  
                    </div>
                  </div>

                  {/* System Details */}
                  <div>
                    <h3 className="font-semibold text-foreground text-base mb-4 flex items-center gap-2">
                      <span className="w-1 h-5 bg-primary rounded"></span>
                      System Details
                    </h3>
                    <div className="bg-card border rounded-lg p-6">
                      {ticket.system_details || ticket.system_info ? (
                        <div className="max-w-none">
                          <ReactMarkdown
                            components={{
                              p: ({ children }) => (
                                <p className="text-foreground mb-4 text-base leading-7 font-normal">
                                  {children}
                                </p>
                              ),
                              strong: ({ children }) => (
                                <strong className="text-foreground font-bold text-base">
                                  {children}
                                </strong>
                              ),
                              ul: ({ children }) => (
                                <ul className="list-disc list-outside text-foreground space-y-2 ml-6 mb-4">
                                  {children}
                                </ul>
                              ),
                              li: ({ children }) => (
                                <li className="text-foreground text-base leading-7 pl-2">
                                  {children}
                                </li>
                              ),
                            }}
                          >
                            {ticket.system_details || ticket.system_info}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        <p className="text-muted-foreground italic text-base">
                          No system details available
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Ticket Information */}
                  <div>
                    <h3 className="font-semibold text-foreground text-base mb-3 flex items-center gap-2">
                      <span className="w-1 h-5 bg-primary rounded"></span>
                      Ticket Information
                    </h3>
                    <div className="bg-card border rounded-lg p-4 space-y-4">
                      {/* Assignment Section */}
                      <div>
                        <h4 className="font-semibold text-foreground text-sm mb-2">
                          Assignment
                        </h4>
                        <div className="space-y-1">
                          {(_users_id_assign || assigned_to) && (
                            <div className="flex justify-between items-center py-1.5 border-b border-border last:border-0">
                              <span className="text-sm text-muted-foreground">
                                Assigned To
                              </span>
                              <span className="text-sm font-medium text-foreground">
                                {_users_id_assign ||
                                  assigned_to ||
                                  "Unassigned"}
                              </span>
                            </div>
                          )}
                          {(_groups_assign_label || _groups_assign_id) && (
                            <div className="flex justify-between items-center py-1.5 border-b border-border last:border-0">
                              <span className="text-sm text-muted-foreground">
                                Team/Group
                              </span>
                              <span className="text-sm font-medium text-foreground">
                                {_groups_assign_label ||
                                  `Group #${_groups_assign_id}` ||
                                  "Unassigned"}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Request Details Section */}
                      {(requesttypes_label ||
                        urgency_label ||
                        impact_label ||
                        type_label) && (
                          <div>
                            <h4 className="font-semibold text-foreground text-sm mb-2">
                              Request Details
                            </h4>
                            <div className="space-y-1">
                              {requesttypes_label && (
                                <div className="flex justify-between items-center py-1.5 border-b border-border last:border-0">
                                  <span className="text-sm text-muted-foreground">
                                    Request Type
                                  </span>
                                  <span className="text-sm font-medium text-foreground">
                                    {requesttypes_label}
                                  </span>
                                </div>
                              )}
                              {type_label && (
                                <div className="flex justify-between items-center py-1.5 border-b border-border last:border-0">
                                  <span className="text-sm text-muted-foreground">
                                    Ticket Type
                                  </span>
                                  <span className="text-sm font-medium text-foreground">
                                    {type_label}
                                  </span>
                                </div>
                              )}
                              {urgency_label && (
                                <div className="flex justify-between items-center py-1.5 border-b border-border last:border-0">
                                  <span className="text-sm text-muted-foreground">
                                    Urgency
                                  </span>
                                  <span className="text-sm font-medium text-foreground">
                                    {urgency_label}
                                  </span>
                                </div>
                              )}
                              {impact_label && (
                                <div className="flex justify-between items-center py-1.5 border-b border-border last:border-0">
                                  <span className="text-sm text-muted-foreground">
                                    Impact
                                  </span>
                                  <span className="text-sm font-medium text-foreground">
                                    {impact_label}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                      {/* System Information (for Solman tickets) */}
                      {(system_id || component) && (
                        <div>
                          <h4 className="font-semibold text-foreground text-sm mb-2">
                            System Information
                          </h4>
                          <div className="space-y-1">
                            {system_id && (
                              <div className="flex justify-between items-center py-1.5 border-b border-border last:border-0">
                                <span className="text-sm text-muted-foreground">
                                  System ID
                                </span>
                                <span className="text-sm font-medium text-foreground">
                                  {system_id}
                                </span>
                              </div>
                            )}
                            {component && (
                              <div className="flex justify-between items-center py-1.5 border-b border-border last:border-0">
                                <span className="text-sm text-muted-foreground">
                                  Component
                                </span>
                                <span className="text-sm font-medium text-foreground">
                                  {component}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Resolution Information */}
                      {(resolution || resolution_notes) && (
                        <div>
                          <h4 className="font-semibold text-foreground text-sm mb-2">
                            Resolution
                          </h4>
                          <div className="bg-muted/50 rounded-lg p-3">
                            <p className="text-sm text-foreground leading-5 whitespace-pre-wrap">
                              {resolution_notes || resolution}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Comments */}
                      {comments && (
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-semibold text-foreground text-sm">
                              Comments
                            </h4>
                            <button
                              onClick={() => setShowFullScreenComments(true)}
                              className="flex items-center gap-1.5 px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted rounded transition-colors"
                              title="View in full screen"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
                              Full Screen
                            </button>
                          </div>
                          <div className="bg-muted/50 rounded-lg p-3 max-h-48 overflow-y-auto">
                            <p className="text-sm text-foreground leading-5 whitespace-pre-wrap">
                              {comments}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Conversation Section */}
                <div className="mt-6">
                  <h3 className="font-semibold text-foreground text-base mb-3 flex items-center gap-2">
                    <span className="w-1 h-5 bg-primary rounded"></span>
                    Conversation
                  </h3>
                  <div className="bg-card border rounded-lg flex flex-col overflow-hidden min-h-[500px] max-h-[600px]">
                    {/* Messages Area */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-muted/30 min-h-0">
                      {conversations && conversations.length > 0 ? (
                        <div className="space-y-4">
                          {conversations.map((msg, idx) => {
                            // Check if message is from current user (for alignment)
                            // Messages from current user align right, all others align left
                            // Compare by user_id (string) or email
                            const currentUser = user || getUser();
                            const currentUserIdStr = currentUser?.user_id ? String(currentUser.user_id) : null;
                            const currentUserEmail = currentUser?.email?.toLowerCase() || null;

                            const msgSenderIdStr = msg.senderId ? String(msg.senderId) : null;
                            const msgSenderEmail = msg.sender_email?.toLowerCase() || null;

                            const isFromCurrentUser =
                              (currentUserIdStr && msgSenderIdStr && currentUserIdStr === msgSenderIdStr) ||
                              (currentUserEmail && msgSenderEmail && currentUserEmail === msgSenderEmail);

                            // Only messages from current user should align right
                            // Support team messages align left for ticket raiser, ticket raiser messages align left for support team
                            const isCurrentUserMessage = isFromCurrentUser;
                            const isTeam = msg.senderType === "team"; // Keep for styling purposes
                            const showDateSeparator =
                              idx === 0 ||
                              new Date(msg.timestamp).toDateString() !==
                              new Date(
                                conversations[idx - 1].timestamp
                              ).toDateString();

                            return (
                              <div
                                key={msg.id || `msg-${idx}`}
                                className="w-full"
                              >
                                {/* Date Separator */}
                                {showDateSeparator && (
                                  <div className="flex items-center justify-center my-4">
                                    <div className="text-xs text-muted-foreground bg-background px-3 py-1 rounded-full border border-border">
                                      {new Date(
                                        msg.timestamp
                                      ).toLocaleDateString("en-US", {
                                        weekday: "long",
                                        year: "numeric",
                                        month: "long",
                                        day: "numeric",
                                      })}
                                    </div>
                                  </div>
                                )}

                                {/* Message Bubble */}
                                <div
                                  className={`flex gap-3 ${isCurrentUserMessage ? "justify-end" : "justify-start"
                                    }`}
                                >
                                  {!isCurrentUserMessage && (
                                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                                      <User className="w-4 h-4 text-primary" />
                                    </div>
                                  )}
                                  <div
                                    className={`flex flex-col max-w-[70%] ${isCurrentUserMessage ? "items-end" : "items-start"
                                      }`}
                                  >
                                    <div
                                      className={`flex items-center gap-2 mb-1 px-1 ${isCurrentUserMessage ? "flex-row-reverse" : ""
                                        }`}
                                    >
                                      <span className="text-xs font-medium text-foreground">
                                        {msg.senderName ||
                                          (isTeam
                                            ? "Support Team"
                                            : "Requester")}
                                      </span>
                                      <span className="text-xs text-muted-foreground">
                                        {new Date(
                                          msg.timestamp
                                        ).toLocaleTimeString([], {
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        })}
                                      </span>
                                    </div>
                                    <div
                                      className={`rounded-2xl px-4 py-2.5 shadow-sm ${isCurrentUserMessage
                                          ? "bg-primary text-primary-foreground rounded-tr-sm"
                                          : "bg-background text-foreground border border-border rounded-tl-sm"
                                        }`}
                                    >
                                      <p className="text-sm whitespace-pre-wrap leading-relaxed">
                                        {msg.message}
                                      </p>
                                    </div>
                                  </div>
                                  {isCurrentUserMessage && (
                                    <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                                      <User className="w-4 h-4 text-primary" />
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                          <div ref={messagesEndRef} />
                        </div>
                      ) : (
                        <div className="flex items-center justify-center h-full min-h-[300px]">
                          <div className="text-center">
                            <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-2">
                              <MessageSquare className="w-6 h-6 text-muted-foreground" />
                            </div>
                            <p className="text-xs font-medium text-foreground mb-0.5">
                              No messages yet
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Start a conversation
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Message Input Bar */}
                    <div className="border-t border-border bg-background p-3 shrink-0">
                      {isResolved ? (
                        <div className="flex items-center justify-center p-3 bg-muted rounded-lg border border-border">
                          <CheckCircle2 className="w-4 h-4 text-green-600 mr-2" />
                          <p className="text-sm text-muted-foreground">
                            Ticket already resolved
                          </p>
                        </div>
                      ) : (
                        <div className="flex gap-2 items-center">
                          <Input
                            ref={inputRef}
                            type="text"
                            placeholder="Type a message..."
                            value={newMessage}
                            onChange={(e) => setNewMessage(e.target.value)}
                            onKeyDown={(e) => {
                              if (
                                e.key === "Enter" &&
                                !e.shiftKey &&
                                newMessage.trim()
                              ) {
                                e.preventDefault();
                                handleSendMessage();
                              }
                            }}
                            className="flex-1"
                            disabled={sendingMessage || isResolved}
                            autoComplete="off"
                          />
                          <Button
                            onClick={handleSendMessage}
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
            </div>
          </div>

          {/* Footer Actions */}
          <div className="border-t border-border px-6 py-4 bg-card flex-shrink-0 flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Last updated: {formatDate(ticketUpdatedAt)}
            </p>
            <div className="flex items-center gap-3">
              {!isResolved && canResolve && (
                <button
                  onClick={handleResolveClick}
                  className="px-6 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg transition-all text-sm font-medium flex items-center gap-2"
                >
                  <CheckCircle className="w-4 h-4" />
                  Resolve Ticket
                </button>
              )}
              <button
                onClick={onClose}
                className="px-6 py-2 bg-muted hover:bg-muted/80 text-foreground rounded-lg transition-all text-sm font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>

        {/* Resolution Form Modal */}
        {showResolutionModal && (
          <ResolutionFormModal
            ticket={ticket}
            isOpen={showResolutionModal}
            onClose={() => setShowResolutionModal(false)}
            onSuccess={handleResolutionSuccess}
            onCreateKB={handleCreateKB}
            ticketSource={source}
          />
        )}

        {/* KB Creation Modal */}
        {kbTicket && (
          <CreateKBFromTicketModal
            ticketId={kbTicket.id}
            isOpen={showKBModal}
            onClose={() => {
              console.log("Closing KB modal");
              setKbTicket(null);
            }}
            onSuccess={handleKBSuccess}
            ticketSource={source}
            ticketData={kbTicket}
            resolutionSteps={kbTicket.resolution_notes || kbTicket.resolution}
          />
        )}

        {/* Full Screen Comments Modal */}
        <AnimatePresence>
          {showFullScreenComments && comments && (
            <motion.div
              className="fixed inset-0 z-[100] bg-background/95 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowFullScreenComments(false)}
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
                      Comments - Ticket #{id}
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      {title || name}
                    </p>
                  </div>
                  <button
                    onClick={() => setShowFullScreenComments(false)}
                    className="p-2 hover:bg-muted rounded-lg transition-colors"
                    title="Close"
                  >
                    <X className="w-5 h-5 text-foreground" />
                  </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6">
                  <div className="bg-muted/50 rounded-lg p-6 max-w-4xl mx-auto">
                    <p className="text-base text-foreground leading-7 whitespace-pre-wrap">
                      {comments}
                    </p>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  }

  // Modal layout (original)
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center  backdrop-blur-xl px-4 py-6 overflow-y-auto"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 20 }}
        transition={{ duration: 0.3, type: "spring" }}
        className="w-full max-w-4xl bg-white/25 backdrop-blur-3xl rounded-3xl shadow-2xl border border-white/60 overflow-hidden flex flex-col max-h-[90vh] ring-2 ring-white/40"
        onClick={(e) => e.stopPropagation()}
        style={{
          boxShadow:
            "0 8px 32px 0 rgba(31, 38, 135, 0.37), inset 0 1px 0 0 rgba(255, 255, 255, 0.5)",
        }}
      >
        {/* Header */}
        <div
          className="bg-white/35 backdrop-blur-3xl border-b border-white/40 px-6 py-5 flex-shrink-0 shadow-lg"
          style={{ backdropFilter: "blur(40px)" }}
        >
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-3">
                <span className="text-xs font-semibold text-gray-700 bg-white/60 backdrop-blur-xl px-3 py-1 rounded-full border border-white/50 shadow-sm">
                  {source} TICKET #{id}
                </span>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-sm border ${statusBadge}`}
                >
                  {ticketStatus}
                </span>
                {ticketPriority && (
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-sm border ${priorityBadge}`}
                  >
                    Priority {ticketPriority}
                  </span>
                )}
              </div>
              <div className="flex items-start gap-4">
                <div className="flex-1 min-w-0">
                  <h1 className="text-2xl font-bold text-gray-900 truncate pr-4">
                    {title || name}
                  </h1>
                  {ticketCategory && (
                    <p className="text-gray-600 text-sm mt-2">
                      {ticketCategory}
                    </p>
                  )}
                </div>

                {/* Additional Details Section - Moved to Header */}
                <div
                  className="bg-blue-100/35 backdrop-blur-3xl border border-blue-200/70 rounded-2xl p-3 shadow-xl ring-2 ring-blue-200/40 flex-shrink-0 w-1/3"
                  style={{ backdropFilter: "blur(40px)" }}
                >
                  <div className="flex items-start gap-2">
                    <div className="flex-shrink-0 w-4 h-4 text-blue-600 mt-0.5">
                      ℹ️
                    </div>
                    <div>
                      <h4 className="font-semibold text-blue-900 text-xs mb-0.5">
                        Ticket Information
                      </h4>
                      <p className="text-blue-700 text-xs leading-tight">
                        Imported from {source}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={onClose}
              className="cursor-pointer active:scale-90 flex-shrink-0 w-10 h-10 rounded-full bg-white/50 hover:bg-white/60 backdrop-blur-xl border border-white/60 flex items-center justify-center text-gray-700 hover:text-gray-900 transition-all duration-200 ml-4 shadow-lg ring-1 ring-white/30"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto bg-gradient-to-br from-white/20 to-white/30">
          <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)]">
            {/* Left Column - Key Information */}
            <div className="border-r border-white/30 p-6">
              <div className="space-y-6">
                {/* Quick Info Card */}
                <div
                  className="bg-white/35 backdrop-blur-3xl border border-white/60 rounded-2xl p-4 shadow-xl ring-2 ring-white/30"
                  style={{ backdropFilter: "blur(40px)" }}
                >
                  <h3 className="font-semibold text-gray-900 text-sm mb-4 pb-2 border-b border-gray-200/50">
                    Quick Info
                  </h3>
                  <div className="space-y-1">
                    <InfoRow label="Ticket ID" value={`#${id}`} />
                    <InfoRow label="Status" value={ticketStatus} />
                    {ticketPriority && (
                      <InfoRow label="Priority" value={ticketPriority} />
                    )}
                    <InfoRow label="Category" value={ticketCategory} />
                    <InfoRow label="Source" value={source} />
                    {slaDeadline && (
                      <InfoRow
                        label="SLA Deadline"
                        value={formatDate(slaDeadline)}
                      />
                    )}
                  </div>
                </div>

                {/* Requester Card */}
                {/* <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
                  <h3 className="font-semibold text-gray-900 text-sm mb-4 pb-2 border-b border-gray-100">
                    Requester
                  </h3>
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-100 to-blue-50 border border-blue-200 flex items-center justify-center text-sm font-bold text-blue-700">
                        {requester?.[0]?.toUpperCase() || "?"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {requester?.split("@")[0]?.replace(/\./g, " ") ||
                            requester ||
                            "Unknown"}
                        </p>
                        <p className="text-xs text-gray-500 truncate">
                          {requester}
                        </p>
                      </div>
                    </div>
                  </div>
                </div> */}

                {/* Timeline Card */}
                <div
                  className="bg-white/35 backdrop-blur-3xl border border-white/60 rounded-2xl p-4 shadow-xl ring-2 ring-white/30"
                  style={{ backdropFilter: "blur(40px)" }}
                >
                  <h3 className="font-semibold text-gray-900 text-sm mb-4 pb-2 border-b border-gray-200/50">
                    Timeline
                  </h3>
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Created</p>
                      <p className="text-sm font-semibold text-gray-900">
                        {formatDate(ticketCreatedAt)}
                      </p>
                    </div>
                    {ticketUpdatedAt && ticketUpdatedAt !== ticketCreatedAt && (
                      <div>
                        <p className="text-xs text-gray-500 mb-1">
                          Last Updated
                        </p>
                        <p className="text-sm font-semibold text-gray-900">
                          {formatDate(ticketUpdatedAt)}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Activity Timeline */}
                <div
                  className="bg-white/35 backdrop-blur-3xl border border-white/60 rounded-2xl p-4 shadow-xl ring-2 ring-white/30"
                  style={{ backdropFilter: "blur(40px)" }}
                >
                  <h3 className="font-semibold text-gray-900 text-sm mb-4 pb-2 border-b border-gray-200/50">
                    Activity Timeline
                  </h3>
                  <div className="space-y-3">
                    {timeline.map((event, idx) => (
                      <div key={idx} className="relative flex gap-3">
                        {/* Timeline line */}
                        {idx !== timeline.length - 1 && (
                          <div className="absolute left-4 top-6 bottom-0 w-0.5 bg-gray-300/50" />
                        )}

                        {/* Icon */}
                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-white/50 backdrop-blur-xl border border-white/60 flex items-center justify-center text-xs shadow-lg ring-1 ring-white/30">
                          {event.icon}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0 pb-3">
                          <h4 className="font-semibold text-gray-900 text-xs mb-0.5">
                            {event.label}
                          </h4>
                          <p className="text-xs text-gray-600 mb-1">
                            {event.detail}
                          </p>
                          <span className="text-xs text-gray-500">
                            {formatDate(event.timestamp)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* SLA Status Card - Only show for GLPI tickets, not Solman */}
                {source !== "Solman" && source !== "solman" && (
                  <SlaStatusCard ticketId={id} />
                )}
              </div>
            </div>

            {/* Right Column - Description & Details */}
            <div className="p-6">
              <div className="space-y-6">
                {/* Description */}
                <div>
                  <h3 className="font-semibold text-gray-900 text-base mb-4 flex items-center gap-2">
                    <span className="w-1 h-5 bg-gradient-to-b from-blue-500 to-indigo-600 rounded"></span>
                    Description
                  </h3>
                  <div
                    className="bg-white/35 backdrop-blur-3xl border border-white/60 rounded-2xl p-6 shadow-xl ring-2 ring-white/30"
                    style={{ backdropFilter: "blur(40px)" }}
                  >
                    {ticketDescription &&
                      ticketDescription !== "No description provided" ? (
                      <div className="max-w-none">
                        <ReactMarkdown
                          components={{
                            p: ({ children }) => (
                              <p className="text-gray-900 mb-4 text-base leading-7 font-normal">
                                {children}
                              </p>
                            ),
                            strong: ({ children }) => (
                              <strong className="text-gray-900 font-bold text-base">
                                {children}
                              </strong>
                            ),
                            h1: ({ children }) => (
                              <h1 className="text-gray-900 font-bold text-xl mb-3 mt-6 first:mt-0">
                                {children}
                              </h1>
                            ),
                            h2: ({ children }) => (
                              <h2 className="text-gray-900 font-semibold text-lg mb-2 mt-5 first:mt-0">
                                {children}
                              </h2>
                            ),
                            h3: ({ children }) => (
                              <h3 className="text-gray-900 font-semibold text-base mb-2 mt-4 first:mt-0">
                                {children}
                              </h3>
                            ),
                            ul: ({ children }) => (
                              <ul className="list-disc list-outside text-gray-900 space-y-2 ml-6 mb-4">
                                {children}
                              </ul>
                            ),
                            ol: ({ children }) => (
                              <ol className="list-decimal list-outside text-gray-900 space-y-2 ml-6 mb-4">
                                {children}
                              </ol>
                            ),
                            li: ({ children }) => (
                              <li className="text-gray-900 text-base leading-7 pl-2">
                                {children}
                              </li>
                            ),
                            hr: () => <hr className="border-gray-300 my-6" />,
                          }}
                        >
                          {ticketDescription}
                        </ReactMarkdown>
                      </div>
                    ) : (
                      <p className="text-gray-400 italic text-base">
                        No description provided
                      </p>
                    )}
                  </div>
                </div>

                {/* Ticket Information */}
                <div>
                  <h3 className="font-semibold text-gray-900 text-base mb-3 flex items-center gap-2">
                    <span className="w-1 h-5 bg-gradient-to-b from-blue-500 to-indigo-600 rounded"></span>
                    Ticket Information
                  </h3>
                  <div
                    className="bg-white/35 backdrop-blur-3xl border border-white/60 rounded-2xl p-4 shadow-xl ring-2 ring-white/30 space-y-4"
                    style={{ backdropFilter: "blur(40px)" }}
                  >
                    {/* Assignment Section */}
                    <div>
                      <h4 className="font-semibold text-gray-900 text-sm mb-2">
                        Assignment
                      </h4>
                      <div className="space-y-1">
                        {(_users_id_assign || assigned_to) && (
                          <div className="flex justify-between items-center py-1.5 border-b border-white/30 last:border-0">
                            <span className="text-sm text-gray-600">
                              Assigned To
                            </span>
                            <span className="text-sm font-medium text-gray-900">
                              {_users_id_assign || assigned_to || "Unassigned"}
                            </span>
                          </div>
                        )}
                        {(_groups_assign_label || _groups_assign_id) && (
                          <div className="flex justify-between items-center py-1.5 border-b border-white/30 last:border-0">
                            <span className="text-sm text-gray-600">
                              Team/Group
                            </span>
                            <span className="text-sm font-medium text-gray-900">
                              {_groups_assign_label ||
                                `Group #${_groups_assign_id}` ||
                                "Unassigned"}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Request Details Section */}
                    {(requesttypes_label ||
                      urgency_label ||
                      impact_label ||
                      type_label) && (
                        <div>
                          <h4 className="font-semibold text-gray-900 text-sm mb-2">
                            Request Details
                          </h4>
                          <div className="space-y-1">
                            {requesttypes_label && (
                              <div className="flex justify-between items-center py-1.5 border-b border-white/30 last:border-0">
                                <span className="text-sm text-gray-600">
                                  Request Type
                                </span>
                                <span className="text-sm font-medium text-gray-900">
                                  {requesttypes_label}
                                </span>
                              </div>
                            )}
                            {type_label && (
                              <div className="flex justify-between items-center py-1.5 border-b border-white/30 last:border-0">
                                <span className="text-sm text-gray-600">
                                  Ticket Type
                                </span>
                                <span className="text-sm font-medium text-gray-900">
                                  {type_label}
                                </span>
                              </div>
                            )}
                            {urgency_label && (
                              <div className="flex justify-between items-center py-1.5 border-b border-white/30 last:border-0">
                                <span className="text-sm text-gray-600">
                                  Urgency
                                </span>
                                <span className="text-sm font-medium text-gray-900">
                                  {urgency_label}
                                </span>
                              </div>
                            )}
                            {impact_label && (
                              <div className="flex justify-between items-center py-1.5 border-b border-white/30 last:border-0">
                                <span className="text-sm text-gray-600">
                                  Impact
                                </span>
                                <span className="text-sm font-medium text-gray-900">
                                  {impact_label}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                    {/* System Information (for Solman tickets) */}
                    {(system_id || component) && (
                      <div>
                        <h4 className="font-semibold text-gray-900 text-sm mb-2">
                          System Information
                        </h4>
                        <div className="space-y-1">
                          {system_id && (
                            <div className="flex justify-between items-center py-1.5 border-b border-white/30 last:border-0">
                              <span className="text-sm text-gray-600">
                                System ID
                              </span>
                              <span className="text-sm font-medium text-gray-900">
                                {system_id}
                              </span>
                            </div>
                          )}
                          {component && (
                            <div className="flex justify-between items-center py-1.5 border-b border-white/30 last:border-0">
                              <span className="text-sm text-gray-600">
                                Component
                              </span>
                              <span className="text-sm font-medium text-gray-900">
                                {component}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Resolution Information */}
                    {(resolution || resolution_notes) && (
                      <div>
                        <h4 className="font-semibold text-gray-900 text-sm mb-2">
                          Resolution
                        </h4>
                        <div className="bg-white/20 rounded-lg p-3">
                          <p className="text-sm text-gray-900 leading-5 whitespace-pre-wrap">
                            {resolution_notes || resolution}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Comments */}
                    {comments && (
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="font-semibold text-gray-900 text-sm">
                            Comments
                          </h4>
                          <button
                            onClick={() => setShowFullScreenComments(true)}
                            className="flex items-center gap-1.5 px-2 py-1 text-xs text-gray-600 hover:text-gray-900 hover:bg-white/30 rounded transition-colors"
                            title="View in full screen"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                            Full Screen
                          </button>
                        </div>
                        <div className="bg-white/20 rounded-lg p-3 max-h-48 overflow-y-auto">
                          <p className="text-sm text-gray-900 leading-5 whitespace-pre-wrap">
                            {comments}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className="border-t border-white/40 px-6 py-4 bg-white/30 backdrop-blur-3xl flex-shrink-0 flex items-center justify-between shadow-lg"
          style={{ backdropFilter: "blur(40px)" }}
        >
          <p className="text-xs text-gray-600">
            Last updated: {formatDate(ticketUpdatedAt)}
          </p>
          <div className="flex items-center gap-3">
            {!isResolved && canResolve && (
              <button
                onClick={handleResolveClick}
                className="px-6 py-2 bg-green-600 hover:bg-green-700 backdrop-blur-xl border border-green-700 text-white rounded-xl transition-all text-sm font-medium shadow-xl hover:shadow-2xl ring-2 ring-green-400/40 flex items-center gap-2"
              >
                <CheckCircle className="w-4 h-4" />
                Resolve Ticket
              </button>
            )}
            <button
              onClick={onClose}
              className="px-6 py-2 bg-white/50 hover:bg-white/60 backdrop-blur-xl border border-white/70 text-gray-700 rounded-xl transition-all text-sm font-medium shadow-xl hover:shadow-2xl ring-2 ring-white/40"
            >
              Close
            </button>
          </div>
        </div>
      </motion.div>

      {/* Resolution Form Modal */}
      {showResolutionModal && (
        <ResolutionFormModal
          ticket={ticket}
          isOpen={showResolutionModal}
          onClose={() => setShowResolutionModal(false)}
          onSuccess={handleResolutionSuccess}
          onCreateKB={handleCreateKB}
          ticketSource={source}
        />
      )}

      {/* KB Creation Modal */}
      {kbTicket && (
        <CreateKBFromTicketModal
          ticketId={kbTicket.id}
          isOpen={showKBModal}
          onClose={() => {
            console.log("Closing KB modal");
            setKbTicket(null); // This will trigger useEffect to close the modal
          }}
          onSuccess={handleKBSuccess}
          ticketSource={source}
          ticketData={kbTicket}
          resolutionSteps={kbTicket.resolution_notes || kbTicket.resolution}
        />
      )}

      {/* Full Screen Comments Modal */}
      <AnimatePresence>
        {showFullScreenComments && comments && (
          <motion.div
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowFullScreenComments(false)}
          >
            <motion.div
              className="absolute inset-4 bg-white/95 backdrop-blur-3xl border border-white/60 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                backdropFilter: "blur(40px)",
                boxShadow:
                  "0 8px 32px 0 rgba(31, 38, 135, 0.37), inset 0 1px 0 0 rgba(255, 255, 255, 0.5)",
              }}
            >
              {/* Header */}
              <div className="border-b border-white/40 px-6 py-4 flex items-center justify-between bg-white/35 backdrop-blur-3xl">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    Comments - Ticket #{id}
                  </h2>
                  <p className="text-sm text-gray-600 mt-1">{title || name}</p>
                </div>
                <button
                  onClick={() => setShowFullScreenComments(false)}
                  className="p-2 hover:bg-white/50 rounded-lg transition-colors"
                  title="Close"
                >
                  <X className="w-5 h-5 text-gray-700" />
                </button>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="bg-white/35 backdrop-blur-3xl border border-white/60 rounded-2xl p-6 max-w-4xl mx-auto shadow-xl">
                  <p className="text-base text-gray-900 leading-7 whitespace-pre-wrap">
                    {comments}
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
