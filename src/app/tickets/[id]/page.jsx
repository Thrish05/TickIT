"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Target,
  Clock,
  Activity,
  User,
  Tag,
  Calendar,
  FileText,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Users,
  Mail,
  MessageSquare,
  Globe,
  BarChart3,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { getUser } from "@/lib/auth";
import { getUserTeamId, canUserViewTicket } from "@/utils/team-filtering";
import Header from "@/components/Header";
import {
  TicketTimelineChart,
  SLAProgressChart,
  ResponseTimeMetrics,
} from "@/components/tickets/TicketDetailCharts";
import SlaStatusCard from "@/components/sla/SlaStatusCard";
import ReactMarkdown from "react-markdown";
import ResolutionFormModal from "@/components/tickets/ResolutionFormModal";
import CreateKBFromTicketModal from "@/components/tickets/CreateKBFromTicketModal";
import { CheckCircle } from "lucide-react";

// Check if user can resolve a ticket
// User can resolve if:
// 1. User exists
// 2. Ticket is assigned to the user (via _users_id_assign or assigned_to_user_id)
// 3. User is a support employee (only support employees can resolve tickets)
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
    const assignedUserIdStr = assignedUserId ? String(assignedUserId).trim() : null;
    const userUserIdStr = user.user_id ? String(user.user_id).trim() : null;
    const userEmailStr = user.email ? String(user.email).trim().toLowerCase() : null;
    const userUsernameStr = user.username ? String(user.username).trim() : null;
    
    // Also check the original values in case they match without conversion
    const matches = 
      (assignedUserIdStr && userUserIdStr === assignedUserIdStr) ||
      (assignedUserIdStr && userEmailStr && assignedUserIdStr.toLowerCase() === userEmailStr) ||
      (assignedUserIdStr && userUsernameStr && assignedUserIdStr.toLowerCase() === userUsernameStr.toLowerCase()) ||
      (assignedUserId && user.user_id && String(assignedUserId) === String(user.user_id)) ||
      (assignedUserId && user.email && String(assignedUserId).toLowerCase() === String(user.email).toLowerCase()) ||
      (assignedUserId && user.username && String(assignedUserId).toLowerCase() === String(user.username).toLowerCase());
    
    return matches;
  }

  return false;
};

const getStatusBadgeClass = (status) => {
  const normalized = (status || "").toLowerCase();
  if (normalized.includes("new") || normalized.includes("open")) {
    return "bg-gradient-to-r from-blue-500 to-blue-600 text-white";
  } else if (
    normalized.includes("progress") ||
    normalized.includes("processing") ||
    normalized.includes("assigned")
  ) {
    return "bg-gradient-to-r from-amber-500 to-amber-600 text-white";
  } else if (normalized.includes("solved") || normalized.includes("resolved")) {
    return "bg-gradient-to-r from-emerald-500 to-emerald-600 text-white";
  } else if (normalized.includes("closed")) {
    return "bg-gradient-to-r from-gray-500 to-gray-600 text-white";
  } else if (normalized.includes("pending")) {
    return "bg-gradient-to-r from-violet-500 to-violet-600 text-white";
  }
  return "bg-gradient-to-r from-gray-400 to-gray-500 text-white";
};

const getPriorityBadgeClass = (priority) => {
  if (priority >= 5) {
    return "bg-gradient-to-r from-red-500 to-red-600 text-white";
  } else if (priority >= 4) {
    return "bg-gradient-to-r from-orange-500 to-orange-600 text-white";
  } else if (priority >= 3) {
    return "bg-gradient-to-r from-yellow-500 to-yellow-600 text-white";
  }
  return "bg-gradient-to-r from-green-500 to-green-600 text-white";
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

const InfoCard = ({ title, icon: Icon, children, className = "", gradient = "from-blue-50 to-indigo-50" }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    className={`bg-gradient-to-br ${gradient} backdrop-blur-xl rounded-xl border border-white/60 shadow-lg p-5 ${className}`}
  >
    <div className="flex items-center gap-2 mb-4 pb-3 border-b border-white/40">
      {Icon && <Icon className="w-5 h-5 text-indigo-600" />}
      <h3 className="font-semibold text-gray-900 text-sm">{title}</h3>
    </div>
    {children}
  </motion.div>
);

const InfoRow = ({ label, value, icon: Icon, className = "" }) => (
  <div className={`flex items-center justify-between py-2.5 border-b border-white/30 last:border-0 ${className}`}>
    <div className="flex items-center gap-2">
      {Icon && <Icon className="w-4 h-4 text-gray-500" />}
      <span className="text-sm font-medium text-gray-600">{label}</span>
    </div>
    <span className="text-sm text-gray-900 font-semibold text-right">{value || "N/A"}</span>
  </div>
);

export default function TicketDetailPage() {
  const router = useRouter();
  const params = useParams();
  const ticketId = params?.id;
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [slaTracking, setSlaTracking] = useState(null);
  const [ticketHistory, setTicketHistory] = useState([]);
  const [showResolutionModal, setShowResolutionModal] = useState(false);
  const [showKBModal, setShowKBModal] = useState(false);
  const [kbTicket, setKbTicket] = useState(null);
  const [localTicketStatus, setLocalTicketStatus] = useState(null);
  const hasFetchedRef = useRef(false);
  const lastTicketIdRef = useRef(null);

  const user = getUser();
  const userTeamId = useMemo(() => {
    if (!user) return null;
    return getUserTeamId(user);
  }, [user?.user_id, user?.team_id]);

  const userGroupId = useMemo(() => {
    if (!user?.group_id) return null;
    const groupId = Number(user.group_id);
    return isNaN(groupId) ? null : groupId;
  }, [user?.group_id]);

  const userRole = useMemo(() => user?.role, [user?.role]);

  const normalizeSolmanTicket = (ticket) => {
    const statusMap = {
      New: { id: 1, label: "New" },
      new: { id: 1, label: "New" },
      Processing: { id: 2, label: "Processing (assigned)" },
      processing: { id: 2, label: "Processing (assigned)" },
      "In Progress": { id: 2, label: "Processing (assigned)" },
      "in progress": { id: 2, label: "Processing (assigned)" },
      Pending: { id: 4, label: "Pending" },
      pending: { id: 4, label: "Pending" },
      Solved: { id: 5, label: "Solved" },
      solved: { id: 5, label: "Solved" },
      Resolved: { id: 5, label: "Solved" },
      resolved: { id: 5, label: "Solved" },
      Closed: { id: 6, label: "Closed" },
      closed: { id: 6, label: "Closed" },
    };
    const statusInfo = statusMap[ticket.status] || { id: 1, label: "New" };

    const priorityMap = {
      "Very High": { id: 5, label: "Very High" },
      "very high": { id: 5, label: "Very High" },
      High: { id: 4, label: "High" },
      high: { id: 4, label: "High" },
      Medium: { id: 3, label: "Medium" },
      medium: { id: 3, label: "Medium" },
      Low: { id: 2, label: "Low" },
      low: { id: 2, label: "Low" },
      "Very Low": { id: 1, label: "Very Low" },
      "very low": { id: 1, label: "Very Low" },
    };
    const priorityInfo = priorityMap[ticket.priority] || {
      id: 3,
      label: "Medium",
    };

    const categoryLabel =
      ticket.category || ticket.incident_type || "Uncategorized";
    const itilcategoryId = 12;
    const requesterLabel =
      ticket.requester_name || ticket.requester_email || "Unknown";

    return {
      ...ticket,
      id: ticket.id,
      name: ticket.title || ticket.name || `Solman Ticket #${ticket.id}`,
      content: ticket.description || ticket.content || ticket.title || "",
      status_id: statusInfo.id,
      status_label: statusInfo.label,
      requesttypes_id: 8,
      requesttypes_label: "Solman",
      urgency_id: 3,
      urgency_label: "Medium",
      impact_id: 3,
      impact_label: "Medium",
      priority_id: priorityInfo.id,
      priority_label: priorityInfo.label,
      itilcategory_id: itilcategoryId,
      itilcategory_label: categoryLabel,
      _users_requester_id: null,
      _users_requester_label: requesterLabel,
      _groups_assign_id: ticket.group_assigned_id || null,
      _groups_assign_label: null,
      type_id: 1,
      type_label: "Incident",
      created_at: ticket.created_at || new Date().toISOString(),
      updated_at:
        ticket.updated_at || ticket.created_at || new Date().toISOString(),
      _users_id_assign: ticket.assigned_to || null,
      users:
        ticket.requester_name || ticket.requester_email
          ? {
              full_name: ticket.requester_name || ticket.requester_email,
              email: ticket.requester_email || null,
            }
          : null,
      _source: "solman",
      _is_solman: true,
    };
  };

  const getSourceFromRequestType = (requesttypesId) => {
    const sourceMap = {
      1: "Helpdesk",
      2: "Email",
      7: "Chat",
      8: "GLPI",
    };
    return sourceMap[requesttypesId] || "GLPI";
  };

  const getSourceIcon = (source) => {
    const sourceLower = source?.toLowerCase() || "";
    if (sourceLower === "email") return Mail;
    if (sourceLower === "chat") return MessageSquare;
    if (sourceLower === "glpi" || sourceLower === "helpdesk") return Globe;
    return Globe;
  };

  const transformTicketForDetail = (ticket) => {
    return {
      ...ticket,
      id: ticket.id,
      title: ticket.name,
      description: ticket.content || ticket.name,
      status: ticket.status_label || "New",
      category: ticket.itilcategory_label || "Uncategorized",
      priority: ticket.priority_id || ticket.priority || 3,
      date: ticket.created_at || new Date().toISOString(),
      requester:
        ticket.users?.full_name || ticket._users_requester_label || "Unknown",
      _originalTicket: ticket,
    };
  };

  const fetchTicket = useCallback(async () => {
    if (!ticketId || !supabase) {
      setLoading(false);
      return;
    }

    if (hasFetchedRef.current && lastTicketIdRef.current === ticketId) {
      return;
    }

    try {
      setLoading(true);
      setError(null);
      hasFetchedRef.current = true;
      lastTicketIdRef.current = ticketId;

      const { data: ticketDetailsData, error: ticketDetailsError } =
        await supabase
          .from("ticket_details")
          .select(
            `
            *,
            users: _users_requester_id ( full_name, email )
          `
          )
          .eq("id", ticketId)
          .maybeSingle();

      if (ticketDetailsData && !ticketDetailsError) {
        const sourceMapForId = {
          1: "helpdesk",
          2: "email",
          7: "chat",
          8: "glpi",
        };
        const ticketWithSource = {
          ...ticketDetailsData,
          _source: sourceMapForId[ticketDetailsData.requesttypes_id] || "glpi",
          _is_solman: false,
        };

        const shouldFilterByTeam = userTeamId !== null;
        const shouldFilterByGroup =
          userGroupId !== null &&
          userRole !== "super admin" &&
          userRole !== "super_admin";

        if (shouldFilterByGroup) {
          if (ticketWithSource._groups_assign_id !== userGroupId) {
            setError("You don't have permission to view this ticket");
            setLoading(false);
            return;
          }
        }

        if (shouldFilterByTeam) {
          const currentUser = getUser();
          if (!canUserViewTicket(currentUser, ticketWithSource)) {
            setError("You don't have permission to view this ticket");
            setLoading(false);
            return;
          }
        }

        const transformedTicket = transformTicketForDetail(ticketWithSource);
        setTicket(transformedTicket);

        const { data: slaData } = await supabase
          .from("sla_tracking")
          .select("*")
          .eq("ticket_id", ticketId)
          .maybeSingle();
        if (slaData) {
          setSlaTracking(slaData);
        }

        const { data: historyData } = await supabase
          .from("ticket_history")
          .select("*")
          .eq("ticket_id", ticketId)
          .order("created_at", { ascending: true });
        if (historyData) {
          setTicketHistory(historyData);
        }

        setLoading(false);
        return;
      }

      const { data: solmanData, error: solmanError } = await supabase
        .from("solman_tickets")
        .select("*")
        .eq("id", ticketId)
        .maybeSingle();

      if (solmanData && !solmanError) {
        let groupsMap = {};
        try {
          const { data: allGroupsData } = await supabase
            .from("groups")
            .select("group_id, group_label");
          if (allGroupsData) {
            allGroupsData.forEach((group) => {
              groupsMap[group.group_id] = group.group_label;
            });
          }
        } catch (err) {
          console.error("Error fetching groups:", err);
        }

        const normalized = normalizeSolmanTicket(solmanData);
        if (
          normalized._groups_assign_id &&
          groupsMap[normalized._groups_assign_id]
        ) {
          normalized._groups_assign_label =
            groupsMap[normalized._groups_assign_id];
        }

        const transformedTicket = transformTicketForDetail(normalized);
        setTicket(transformedTicket);

        const { data: slaData } = await supabase
          .from("sla_tracking")
          .select("*")
          .eq("ticket_id", ticketId)
          .maybeSingle();
        if (slaData) {
          setSlaTracking(slaData);
        }

        setLoading(false);
        return;
      }

      setError("Ticket not found");
      setLoading(false);
    } catch (err) {
      console.error("Error fetching ticket:", err);
      setError("Error loading ticket");
      setLoading(false);
    }
  }, [ticketId, supabase, userTeamId, userGroupId, userRole]);

  useEffect(() => {
    if (lastTicketIdRef.current !== ticketId) {
      hasFetchedRef.current = false;
    }
    fetchTicket();
  }, [ticketId, fetchTicket]);

  const handleTicketUpdated = () => {
    fetchTicket();
  };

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

  // Update local ticket status when ticket is loaded
  useEffect(() => {
    if (ticket) {
      setLocalTicketStatus(ticket.status_label || ticket.status);
    }
  }, [ticket]);

  const handleResolveClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    console.log("Resolve button clicked, opening resolution modal");
    setShowResolutionModal(true);
  };

  const handleResolutionSuccess = (updatedTicket) => {
    setShowResolutionModal(false);

    // Update local status immediately so resolve button disappears right away
    const resolvedStatus = updatedTicket.status || updatedTicket.status_label || "Solved";
    setLocalTicketStatus(resolvedStatus);

    // Refresh ticket data
    handleTicketUpdated();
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

    // Refresh ticket data
    handleTicketUpdated();

    // Optionally redirect to tickets list after a short delay
    setTimeout(() => {
      router.push("/tickets");
    }, 500);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20">
        <Header />
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
            <p className="mt-2 text-gray-500">Loading ticket...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20">
        <Header />
        <div className="p-6">
          <button
            onClick={() => router.push("/tickets")}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm font-medium">Back to Tickets</span>
          </button>
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
            <p className="text-red-800 font-medium">{error || "Ticket not found"}</p>
            <button
              onClick={() => router.push("/tickets")}
              className="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              Return to Tickets
            </button>
          </div>
        </div>
      </div>
    );
  }

  const originalTicket = ticket._originalTicket || ticket;
  const source = originalTicket._source
    ? getSourceFromRequestType(originalTicket.requesttypes_id) || originalTicket._source.toUpperCase()
    : "GLPI";
  const SourceIcon = getSourceIcon(source);
  const ticketStatus = ticket.status_label || ticket.status || "New";
  const ticketPriority = ticket.priority_label || "Medium";
  const ticketCategory = ticket.category || originalTicket.itilcategory_label || "Uncategorized";
  const ticketRequester = ticket.requester || originalTicket.users?.full_name || originalTicket._users_requester_label || "Unknown";
  const ticketRequesterEmail = originalTicket.users?.email || originalTicket._users_requester_id || "";
  const ticketCreatedAt = ticket.created_at || ticket.date;
  const ticketUpdatedAt = originalTicket.updated_at;
  const assignedGroup = originalTicket._groups_assign_label || "Unassigned";
  const assignedUser = originalTicket._users_id_assign || "Unassigned";
  const urgency = originalTicket.urgency_label || "Medium";
  const impact = originalTicket.impact_label || "Medium";
  const type = originalTicket.type_label || "Incident";

  // Use the canUserResolveTicket function with the original ticket
  const canResolve = canUserResolveTicket(user, originalTicket);
  
  // Check if ticket is already resolved (use local status if updated)
  const currentStatus = localTicketStatus || ticketStatus;
  const isResolved =
    currentStatus?.toLowerCase().includes("solved") ||
    currentStatus?.toLowerCase().includes("resolved") ||
    currentStatus?.toLowerCase().includes("closed");

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 via-indigo-50/20 to-purple-50/10">
      <Header />
      <div className="pt-20 pb-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        {/* Back Button & Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <button
            onClick={() => router.push("/tickets")}
            className="flex items-center gap-2 px-4 py-2 bg-white/80 backdrop-blur-xl rounded-lg border border-gray-200/60 text-gray-700 hover:text-gray-900 hover:bg-white/90 transition-all shadow-sm hover:shadow-md mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm font-medium">Back to Tickets</span>
          </button>

          {/* Ticket Header */}
          <div className="bg-gradient-to-br from-white via-blue-50/30 to-indigo-50/20 backdrop-blur-xl rounded-2xl border border-white/60 shadow-xl p-6 mb-6">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3 flex-wrap">
                  <span className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-md">
                    {source} #{ticket.id}
                  </span>
                  <span className={`px-3 py-1.5 rounded-lg text-xs font-semibold shadow-md ${getStatusBadgeClass(ticketStatus)}`}>
                    {ticketStatus}
                  </span>
                  <span className={`px-3 py-1.5 rounded-lg text-xs font-semibold shadow-md ${getPriorityBadgeClass(ticket.priority || 3)}`}>
                    {ticketPriority}
                  </span>
                </div>
                <h1 className="text-3xl font-bold text-gray-900 mb-2">
                  {ticket.title || ticket.name || `Ticket #${ticket.id}`}
                </h1>
                <p className="text-gray-600 text-lg">{ticketCategory}</p>
              </div>
              {!isResolved && canResolve && (
                <div className="flex gap-2">
                  <button
                    onClick={handleResolveClick}
                    className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-lg hover:from-emerald-600 hover:to-emerald-700 transition-all shadow-md hover:shadow-lg font-medium flex items-center gap-2"
                  >
                    <CheckCircle className="w-4 h-4" />
                    Resolve Ticket
                  </button>
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Ticket Information */}
          <div className="lg:col-span-1 space-y-6">
            {/* Quick Info */}
            <InfoCard title="Quick Information" icon={FileText} gradient="from-blue-50 to-indigo-50">
              <div className="space-y-1">
                <InfoRow label="Ticket ID" value={`#${ticket.id}`} icon={Tag} />
                <InfoRow label="Status" value={ticketStatus} icon={Activity} />
                <InfoRow label="Priority" value={ticketPriority} icon={AlertCircle} />
                <InfoRow label="Category" value={ticketCategory} icon={Tag} />
                <InfoRow label="Type" value={type} icon={FileText} />
                <InfoRow label="Source" value={source} icon={SourceIcon} />
              </div>
            </InfoCard>

            {/* Requester Information */}
            <InfoCard title="Requester Details" icon={User} gradient="from-purple-50 to-pink-50">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-400 to-pink-500 flex items-center justify-center text-white font-bold text-lg shadow-md">
                    {ticketRequester?.[0]?.toUpperCase() || "?"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 truncate">
                      {ticketRequester?.split("@")[0]?.replace(/\./g, " ") || ticketRequester || "Unknown"}
                    </p>
                    {ticketRequesterEmail && (
                      <p className="text-xs text-gray-500 truncate">{ticketRequesterEmail}</p>
                    )}
                  </div>
                </div>
              </div>
            </InfoCard>

            {/* Assignment & Classification */}
            <InfoCard title="Assignment & Classification" icon={Users} gradient="from-amber-50 to-orange-50">
              <div className="space-y-1">
                <InfoRow label="Assigned Group" value={assignedGroup} icon={Users} />
                <InfoRow label="Assigned To" value={assignedUser !== "Unassigned" ? String(assignedUser) : "Unassigned"} icon={User} />
                <InfoRow label="Urgency" value={urgency} icon={AlertCircle} />
                <InfoRow label="Impact" value={impact} icon={TrendingUp} />
              </div>
            </InfoCard>

            {/* Timeline */}
            <InfoCard title="Timeline" icon={Calendar} gradient="from-teal-50 to-cyan-50">
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Created</p>
                  <p className="text-sm font-semibold text-gray-900">{formatDate(ticketCreatedAt)}</p>
                </div>
                {ticketUpdatedAt && (
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Last Updated</p>
                    <p className="text-sm font-semibold text-gray-900">{formatDate(ticketUpdatedAt)}</p>
                  </div>
                )}
                <div>
                  <p className="text-xs text-gray-500 mb-1">Age</p>
                  <p className="text-sm font-semibold text-gray-900">
                    {ticketCreatedAt
                      ? Math.floor((new Date() - new Date(ticketCreatedAt)) / (1000 * 60 * 60 * 24))
                      : 0}{" "}
                    days
                  </p>
                </div>
              </div>
            </InfoCard>

            {/* SLA Status */}
            {source !== "Solman" && source !== "solman" && (
              <SlaStatusCard ticketId={ticket.id} />
            )}
          </div>

          {/* Middle Column - Description & Details */}
          <div className="lg:col-span-1 space-y-6">
            {/* Description */}
            <InfoCard title="Description" icon={FileText} gradient="from-indigo-50 to-purple-50">
              <div className="prose prose-sm max-w-none">
                {ticket.description && ticket.description !== "No description provided" ? (
                  <ReactMarkdown
                    components={{
                      p: ({ children }) => <p className="text-gray-700 mb-3 leading-relaxed">{children}</p>,
                      strong: ({ children }) => <strong className="text-gray-900 font-semibold">{children}</strong>,
                      ul: ({ children }) => <ul className="list-disc list-inside text-gray-700 space-y-1 mb-3">{children}</ul>,
                      ol: ({ children }) => <ol className="list-decimal list-inside text-gray-700 space-y-1 mb-3">{children}</ol>,
                      li: ({ children }) => <li className="text-gray-700">{children}</li>,
                      code: ({ children }) => <code className="bg-gray-100 px-1.5 py-0.5 rounded text-sm">{children}</code>,
                    }}
                  >
                    {ticket.description}
                  </ReactMarkdown>
                ) : (
                  <p className="text-gray-400 italic">No description provided</p>
                )}
              </div>
            </InfoCard>

            {/* Key Metrics Cards */}
            <div className="grid grid-cols-2 gap-3">
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-gradient-to-br from-blue-50 to-blue-100/50 backdrop-blur-xl rounded-xl border border-blue-200/50 shadow-md p-4"
              >
                <div className="text-xs text-gray-600 mb-1">Status</div>
                <div className="text-lg font-bold text-gray-900">{ticketStatus}</div>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.1 }}
                className="bg-gradient-to-br from-amber-50 to-amber-100/50 backdrop-blur-xl rounded-xl border border-amber-200/50 shadow-md p-4"
              >
                <div className="text-xs text-gray-600 mb-1">Priority</div>
                <div className="text-lg font-bold text-gray-900">{ticketPriority}</div>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.2 }}
                className="bg-gradient-to-br from-purple-50 to-purple-100/50 backdrop-blur-xl rounded-xl border border-purple-200/50 shadow-md p-4"
              >
                <div className="text-xs text-gray-600 mb-1">Age</div>
                <div className="text-lg font-bold text-gray-900">
                  {ticketCreatedAt
                    ? Math.floor((new Date() - new Date(ticketCreatedAt)) / (1000 * 60 * 60 * 24))
                    : 0}{" "}
                  d
                </div>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 }}
                className={`backdrop-blur-xl rounded-xl border shadow-md p-4 ${
                  slaTracking?.resolution_status === "breached"
                    ? "bg-gradient-to-br from-red-50 to-red-100/50 border-red-200/50"
                    : slaTracking?.resolution_status === "met"
                    ? "bg-gradient-to-br from-emerald-50 to-emerald-100/50 border-emerald-200/50"
                    : "bg-gradient-to-br from-amber-50 to-amber-100/50 border-amber-200/50"
                }`}
              >
                <div className="text-xs text-gray-600 mb-1">SLA</div>
                <div className="text-lg font-bold text-gray-900">
                  {slaTracking?.resolution_status === "breached"
                    ? "Breached"
                    : slaTracking?.resolution_status === "met"
                    ? "Met"
                    : "Pending"}
                </div>
              </motion.div>
            </div>
          </div>

          {/* Right Column - Analytics & Charts */}
          <div className="lg:col-span-1 space-y-6">
            {/* SLA Progress Chart */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative bg-gradient-to-br from-indigo-50/50 via-white to-indigo-50/30 backdrop-blur-xl rounded-xl border border-indigo-200/50 shadow-lg p-4 hover:shadow-xl transition-all overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-400/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2"></div>
              <div className="relative">
                <div className="mb-3 flex items-center gap-2">
                  <Target className="w-4 h-4 text-indigo-600" />
                  <h3 className="text-sm font-semibold text-gray-900">SLA Progress</h3>
                </div>
                <div className="h-64">
                  <SLAProgressChart ticket={ticket} slaTracking={slaTracking} />
                </div>
              </div>
            </motion.div>

            {/* Response Time Metrics */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="relative bg-gradient-to-br from-blue-50/50 via-white to-blue-50/30 backdrop-blur-xl rounded-xl border border-blue-200/50 shadow-lg p-4 hover:shadow-xl transition-all overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-400/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2"></div>
              <div className="relative">
                <div className="mb-3 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  <h3 className="text-sm font-semibold text-gray-900">Time Metrics</h3>
                </div>
                <div className="h-64">
                  <ResponseTimeMetrics ticket={ticket} slaTracking={slaTracking} />
                </div>
              </div>
            </motion.div>

            {/* Ticket Timeline Chart */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="relative bg-gradient-to-br from-purple-50/50 via-white to-purple-50/30 backdrop-blur-xl rounded-xl border border-purple-200/50 shadow-lg p-4 hover:shadow-xl transition-all overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-purple-400/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2"></div>
              <div className="relative">
                <div className="mb-3 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-purple-600" />
                  <h3 className="text-sm font-semibold text-gray-900">Timeline</h3>
                </div>
                <div className="h-64">
                  <TicketTimelineChart ticket={ticket} history={ticketHistory} />
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Resolution Form Modal */}
      {showResolutionModal && (
        <ResolutionFormModal
          ticket={originalTicket}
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
    </div>
  );
}
