"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  Users,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { getUser } from "@/lib/auth";
import {
  getUserTeamId,
  canUserViewTicket,
} from "@/utils/team-filtering";
import ReassignModal from "./ReassignModal";

export default function TicketsList() {
  const router = useRouter();
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterSource, setFilterSource] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const [allTickets, setAllTickets] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [reassignModalOpen, setReassignModalOpen] = useState(false);
  const [ticketToReassign, setTicketToReassign] = useState(null);
  const [slaTrackingMap, setSlaTrackingMap] = useState({});
  const [breachAlertsMap, setBreachAlertsMap] = useState({});
  const [reassignSuccessMessage, setReassignSuccessMessage] = useState(null);
  const [reassignmentMap, setReassignmentMap] = useState({});

  const lastLoadedUserRef = useRef(null);
  const lastTicketsKeyRef = useRef(null);
  const isFetchingRef = useRef(false);

  const user = getUser();

  const userKey = useMemo(() => {
    if (!user) return null;
    return `${user.user_id}-${user.group_id}-${user.role}`;
  }, [user?.user_id, user?.group_id, user?.role]);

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
  const userId = useMemo(() => user?.user_id, [user?.user_id]);

  const fetchSlaTrackingData = useCallback(
    async (ticketIds) => {
      if (!supabase || !ticketIds || ticketIds.length === 0) return;

      try {
        const batchSize = 100;
        const trackingMap = {};

        for (let i = 0; i < ticketIds.length; i += batchSize) {
          const batch = ticketIds.slice(i, i + batchSize);
          const { data, error } = await supabase
            .from("sla_tracking")
            .select(
              "ticket_id, response_deadline, response_status, responded_at, resolution_deadline, resolution_status, resolved_at"
            )
            .in("ticket_id", batch);

          if (error) {
            console.error(`Error fetching SLA tracking data for batch ${i}:`, error);
            continue;
          }

          if (data) {
            data.forEach((tracking) => {
              trackingMap[tracking.ticket_id] = tracking;
            });
          }
        }

        setSlaTrackingMap((prev) => {
          const prevKeys = Object.keys(prev).sort().join(",");
          const newKeys = Object.keys(trackingMap).sort().join(",");
          if (prevKeys === newKeys) {
            let hasChanges = false;
            for (const key in trackingMap) {
              if (
                JSON.stringify(prev[key]) !== JSON.stringify(trackingMap[key])
              ) {
                hasChanges = true;
                break;
              }
            }
            return hasChanges ? trackingMap : prev;
          }
          return trackingMap;
        });
      } catch (err) {
        console.error("Error fetching SLA tracking:", err);
      }
    },
    [supabase]
  );

  const fetchBreachAlerts = useCallback(
    async (ticketIds) => {
      if (!supabase || !ticketIds || ticketIds.length === 0) return;

      try {
        const batchSize = 100;
        const breachMap = {};

        for (let i = 0; i < ticketIds.length; i += batchSize) {
          const batch = ticketIds.slice(i, i + batchSize);
          const { data, error } = await supabase
            .from("sla_alerts")
            .select("ticket_id")
            .eq("alert_type", "breached")
            .eq("alert_category", "resolution")
            .in("ticket_id", batch);

          if (error) {
            console.error(`Error fetching breach alerts for batch ${i}:`, error);
            continue;
          }

          if (data) {
            data.forEach((alert) => {
              breachMap[alert.ticket_id] = true;
            });
          }
        }

        setBreachAlertsMap((prev) => {
          const prevKeys = Object.keys(prev).sort().join(",");
          const newKeys = Object.keys(breachMap).sort().join(",");
          if (prevKeys === newKeys) {
            let hasChanges = false;
            for (const key in breachMap) {
              if (prev[key] !== breachMap[key]) {
                hasChanges = true;
                break;
              }
            }
            return hasChanges ? breachMap : prev;
          }
          return breachMap;
        });
      } catch (err) {
        console.error("Error fetching breach alerts:", err);
      }
    },
    [supabase]
  );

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

  const fetchTickets = useCallback(
    async (forceRefresh = false) => {
      if (!forceRefresh && lastLoadedUserRef.current === userKey) {
        return;
      }

      if (isFetchingRef.current) {
        return;
      }

      isFetchingRef.current = true;
      setLoading((prevLoading) => {
        if (prevLoading) return prevLoading;
        return true;
      });

      if (!supabase) {
        setLoading(false);
        isFetchingRef.current = false;
        return;
      }

      const currentUser = getUser();
      if (!currentUser || !userKey) {
        setLoading(false);
        isFetchingRef.current = false;
        return;
      }

      try {
        const shouldFilterByTeam = userTeamId !== null;
        const shouldFilterByGroup =
          userGroupId !== null &&
          userRole !== "super admin" &&
          userRole !== "super_admin";

        const now = new Date();
        const startDate = new Date();
        startDate.setDate(now.getDate() - 30);

        let ticketDetailsQuery = supabase.from("ticket_details").select(
          `
          *,
          users: _users_requester_id ( full_name, email )
        `
        );

        if (shouldFilterByGroup) {
          ticketDetailsQuery = ticketDetailsQuery.eq(
            "_groups_assign_id",
            userGroupId
          );
        } else {
          ticketDetailsQuery = ticketDetailsQuery.gte(
            "created_at",
            startDate.toISOString()
          );
        }

        let solmanTicketsQuery = supabase.from("solman_tickets").select("*");
        solmanTicketsQuery = solmanTicketsQuery.gte(
          "created_at",
          startDate.toISOString()
        );

        const [ticketDetailsResult, solmanTicketsResult] = await Promise.all([
          ticketDetailsQuery.order("created_at", { ascending: false }),
          solmanTicketsQuery.order("created_at", { ascending: false }),
        ]);

        let ticketDetailsData = [];
        if (ticketDetailsResult.error) {
          console.error("Error fetching ticket_details:", ticketDetailsResult.error);
        } else {
          ticketDetailsData = ticketDetailsResult.data || [];
        }

        let solmanTicketsData = [];
        if (solmanTicketsResult.error) {
          console.error("Error fetching solman_tickets:", solmanTicketsResult.error);
        } else {
          solmanTicketsData = solmanTicketsResult.data || [];
        }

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
          console.error("Error fetching groups for normalization:", err);
        }

        const normalizedSolmanTickets = solmanTicketsData.map((ticket) => {
          const normalized = normalizeSolmanTicket(ticket);
          if (
            normalized._groups_assign_id &&
            groupsMap[normalized._groups_assign_id]
          ) {
            normalized._groups_assign_label =
              groupsMap[normalized._groups_assign_id];
          }
          return normalized;
        });

        const sourceMapForId = {
          1: "helpdesk",
          2: "email",
          7: "chat",
          8: "glpi",
        };
        const ticketDetailsWithSource = ticketDetailsData.map((ticket) => ({
          ...ticket,
          _source: sourceMapForId[ticket.requesttypes_id] || "glpi",
          _is_solman: false,
        }));

        let allTicketsData = [
          ...ticketDetailsWithSource,
          ...normalizedSolmanTickets,
        ];

        if (shouldFilterByTeam) {
          allTicketsData = allTicketsData.filter((ticket) =>
            canUserViewTicket(currentUser, ticket)
          );
        }

        allTicketsData.sort((a, b) => {
          const dateA = new Date(a.created_at);
          const dateB = new Date(b.created_at);
          return dateB - dateA;
        });

        const ticketsKey =
          allTicketsData.length > 0
            ? `${allTicketsData.length}-${allTicketsData[0]?.id}-${
                allTicketsData[allTicketsData.length - 1]?.id
              }`
            : "empty";

        const dataString = JSON.stringify(
          allTicketsData.map((t) => ({
            id: t.id,
            status_id: t.status_id,
            updated_at: t.updated_at,
          }))
        );
        const lastDataString = lastTicketsKeyRef.current?.dataString;

        if (dataString !== lastDataString) {
          setAllTickets(allTicketsData);
          lastTicketsKeyRef.current = { ticketsKey, dataString };
        }
        lastLoadedUserRef.current = userKey;

        const ticketIds = allTicketsData.map((t) => t.id).filter(Boolean);
        if (ticketIds.length > 0) {
          const { data: allReassignmentData, error: reassignError } =
            await supabase
              .from("escalation_history")
              .select("ticket_id, to_user_id, created_at")
              .eq("escalation_type", "reassign")
              .in("ticket_id", ticketIds);

          if (reassignError) {
            console.error("Error fetching reassignment data:", reassignError);
          } else if (allReassignmentData) {
            const reassignmentMap = {};
            const userIds = new Set();

            allReassignmentData.forEach((record) => {
              if (
                !reassignmentMap[record.ticket_id] ||
                new Date(record.created_at) >
                  new Date(reassignmentMap[record.ticket_id].created_at)
              ) {
                reassignmentMap[record.ticket_id] = {
                  to_user_id: record.to_user_id,
                  created_at: record.created_at,
                };
                if (record.to_user_id) {
                  userIds.add(record.to_user_id);
                }
              }
            });

            if (userIds.size > 0) {
              const { data: usersData, error: usersError } = await supabase
                .from("users")
                .select("user_id, full_name, email")
                .in("user_id", Array.from(userIds));

              if (usersError) {
                console.error("Error fetching reassigned user names:", usersError);
              } else if (usersData) {
                const userNamesMap = usersData.reduce((acc, user) => {
                  acc[user.user_id] = user.full_name || user.email;
                  return acc;
                }, {});

                for (const ticketId in reassignmentMap) {
                  reassignmentMap[ticketId].to_user_name =
                    userNamesMap[reassignmentMap[ticketId].to_user_id] ||
                    "team member";
                }
              }
            }

            setReassignmentMap((prev) => {
              const prevKeys = Object.keys(prev).sort().join(",");
              const newKeys = Object.keys(reassignmentMap).sort().join(",");
              if (prevKeys === newKeys) {
                let hasChanges = false;
                for (const key in reassignmentMap) {
                  if (
                    JSON.stringify(prev[key]) !==
                    JSON.stringify(reassignmentMap[key])
                  ) {
                    hasChanges = true;
                    break;
                  }
                }
                return hasChanges ? reassignmentMap : prev;
              }
              return reassignmentMap;
            });
          }
        }

        if (ticketIds.length > 0) {
          await fetchSlaTrackingData(ticketIds);
          await fetchBreachAlerts(ticketIds);
        }
      } catch (err) {
        console.error("Error loading tickets:", err);
      } finally {
        setLoading(false);
        isFetchingRef.current = false;
      }
    },
    [
      userKey,
      userTeamId,
      userGroupId,
      userRole,
      fetchSlaTrackingData,
      fetchBreachAlerts,
    ]
  );

  useEffect(() => {
    if (userKey && lastLoadedUserRef.current !== userKey && !isFetchingRef.current) {
      fetchTickets();
    }
  }, [userKey, userTeamId, fetchTickets]);

  const slaIntervalRef = useRef(null);
  const ticketsLengthRef = useRef(0);
  const slaSetupRef = useRef(false);

  useEffect(() => {
    if (allTickets.length === ticketsLengthRef.current && slaSetupRef.current) {
      return;
    }

    ticketsLengthRef.current = allTickets.length;

    if (!allTickets || allTickets.length === 0) {
      if (slaIntervalRef.current) {
        clearInterval(slaIntervalRef.current);
        slaIntervalRef.current = null;
        slaSetupRef.current = false;
      }
      return;
    }

    if (slaIntervalRef.current) {
      clearInterval(slaIntervalRef.current);
      slaIntervalRef.current = null;
    }

    slaSetupRef.current = true;

    const refreshAndProcessSLA = async () => {
      const activeTickets = allTickets.filter(
        (t) => t.status_id !== 5 && t.status_id !== 6
      );
      const ticketIds = activeTickets.map((t) => t.id).filter(Boolean);

      if (ticketIds.length > 0) {
        try {
          await fetch("/api/sla/cron", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
          });
        } catch (error) {
          console.error("Error processing SLA:", error);
        }

        await fetchSlaTrackingData(ticketIds);
        await fetchBreachAlerts(ticketIds);
      }
    };

    const initialTimeout = setTimeout(refreshAndProcessSLA, 3000);
    slaIntervalRef.current = setInterval(refreshAndProcessSLA, 30000);

    return () => {
      clearTimeout(initialTimeout);
      if (slaIntervalRef.current) {
        clearInterval(slaIntervalRef.current);
        slaIntervalRef.current = null;
        slaSetupRef.current = false;
      }
    };
  }, [allTickets.length, fetchSlaTrackingData, fetchBreachAlerts]);

  const isResolutionSlaNotMet = (ticket) => {
    const tracking = slaTrackingMap[ticket.id];
    const hasBreachAlert = breachAlertsMap[ticket.id];

    if (tracking) {
      if (tracking.resolution_status === "breached") {
        return true;
      }
      return false;
    }

    if (hasBreachAlert) {
      return true;
    }

    if (ticket.status_id !== 5 && ticket.status_id !== 6) {
      const created = new Date(ticket.created_at);
      const now = new Date();
      const minutesSinceCreation = (now - created) / (1000 * 60);

      if (minutesSinceCreation > 10) {
        return true;
      }
    }

    return false;
  };

  const filteredTickets = useMemo(() => {
    return allTickets;
  }, [allTickets]);

  const displayTickets = useMemo(() => {
    let filtered = filteredTickets;

    if (filterSource !== "all") {
      const sourceMap = {
        glpi: 8,
        email: 2,
        chat: 7,
        solman: null,
      };

      if (filterSource === "solman") {
        filtered = filtered.filter(
          (ticket) => ticket._source === "solman" || ticket._is_solman === true
        );
      } else if (sourceMap[filterSource]) {
        filtered = filtered.filter(
          (ticket) =>
            ticket.requesttypes_id === sourceMap[filterSource] &&
            ticket._source !== "solman" &&
            ticket._is_solman !== true
        );
      }
    }

    if (filterStatus !== "all") {
      const statusMap = {
        new: "New",
        processing: "Processing (assigned)",
        pending: "Pending",
        solved: "Solved",
        closed: "Closed",
      };

      if (statusMap[filterStatus]) {
        filtered = filtered.filter(
          (ticket) => ticket.status_label === statusMap[filterStatus]
        );
      }
    }

    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase().trim();
      filtered = filtered.filter(
        (ticket) =>
          ticket.name?.toLowerCase().includes(searchLower) ||
          ticket.id?.toString().includes(searchLower) ||
          ticket.content?.toLowerCase().includes(searchLower) ||
          ticket.priority_label?.toLowerCase().includes(searchLower) ||
          ticket.status_label?.toLowerCase().includes(searchLower) ||
          ticket.itilcategory_label?.toLowerCase().includes(searchLower) ||
          ticket.users?.full_name?.toLowerCase().includes(searchLower)
      );
    }

    return filtered;
  }, [filteredTickets, filterSource, filterStatus, searchTerm]);

  const getSourceFromRequestType = (requesttypesId) => {
    const sourceMap = {
      1: "Helpdesk",
      2: "Email",
      7: "Chat",
      8: "GLPI",
    };
    return sourceMap[requesttypesId] || "GLPI";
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

  const handleTicketClick = (ticket) => {
    router.push(`/tickets/${ticket.id}`);
  };

  const handleReassignClick = (e, ticket) => {
    e.stopPropagation();
    setTicketToReassign(ticket);
    setReassignModalOpen(true);
  };

  const handleReassignSuccess = async (responseData) => {
    const ticketId = ticketToReassign?.id;
    const assignedToUserId =
      responseData?.assigned_to || responseData?.to_user_id;

    let memberName = "team member";
    if (assignedToUserId) {
      try {
        const { data: memberData } = await supabase
          .from("users")
          .select("full_name, email")
          .eq("user_id", assignedToUserId)
          .maybeSingle();

        if (memberData) {
          memberName =
            memberData.full_name || memberData.email || "team member";
        }
      } catch (err) {
        console.error("Error fetching member name:", err);
      }
    }

    if (ticketId && assignedToUserId) {
      setReassignSuccessMessage(
        `Ticket #${ticketId} has been reassigned to ${memberName}`
      );
    } else if (ticketId) {
      setReassignSuccessMessage(`Ticket #${ticketId} has been reassigned successfully`);
    } else {
      setReassignSuccessMessage("Ticket reassigned successfully");
    }

    if (ticketId && assignedToUserId) {
      setReassignmentMap((prevMap) => ({
        ...prevMap,
        [ticketId]: {
          to_user_id: assignedToUserId,
          to_user_name: memberName,
          created_at: new Date().toISOString(),
        },
      }));
    }

    if (ticketId) {
      setAllTickets((prevTickets) => {
        return prevTickets.map((ticket) => {
          if (ticket.id === ticketId) {
            return {
              ...ticket,
              _users_id_assign: assignedToUserId,
              status_id: 4,
              status_label: "Pending",
              updated_at: new Date().toISOString(),
            };
          }
          return ticket;
        });
      });
    }

    const refreshData = async () => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await fetchTickets(true);
      if (ticketId) {
        await fetchSlaTrackingData([ticketId]);
        await fetchBreachAlerts([ticketId]);
      }
    };
    refreshData();

    setReassignModalOpen(false);
    setTicketToReassign(null);
  };

  const isAdmin = useMemo(() => {
    if (!user) return false;
    const role = user.role?.toLowerCase() || "";
    return role === "admin" || role === "super admin" || role === "super_admin";
  }, [user?.role]);

  return (
    <div className="space-y-4">
      {/* Total Ticket Count Display */}
      <div className="mb-4 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex flex-row items-center gap-2">
              <p className="text-2xl text-gray-600 font-medium">
                Total Tickets:
              </p>
              <p className="text-2xl text-black font-medium">
                {displayTickets.length}
              </p>
            </div>

            <p className="text-xs text-gray-500 mt-1">
              {displayTickets.length === filteredTickets.length
                ? "Showing all tickets"
                : `Filtered from ${filteredTickets.length} tickets`}
            </p>
          </div>
          <div className="text-right">
            {filterSource !== "all" ||
            filterStatus !== "all" ||
            searchTerm ? (
              <div className="space-y-1">
                <p className="text-xs text-gray-600 font-medium">
                  Active Filters:
                </p>
                <div className="flex flex-wrap gap-1 justify-end">
                  {filterSource !== "all" && (
                    <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium">
                      Source: {filterSource}
                    </span>
                  )}
                  {filterStatus !== "all" && (
                    <span className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">
                      Status: {filterStatus}
                    </span>
                  )}
                  {searchTerm && (
                    <span className="px-2 py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-medium">
                      Search: "{searchTerm}"
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-gray-500">No filters applied</p>
            )}
          </div>
        </div>
      </div>

      {/* Filters Section */}
      <div className="mb-4 space-y-3">
        {/* Source Filter Buttons */}
        <div className="flex flex-wrap gap-2 sm:gap-3 items-center">
          <span className="text-sm font-medium text-gray-700">Source:</span>
          <button
            onClick={() => setFilterSource("all")}
            className={`cursor-pointer px-3 sm:px-4 py-2 rounded-lg sm:rounded-xl transition-all text-xs sm:text-sm font-medium whitespace-nowrap ${
              filterSource === "all"
                ? "bg-blue-500 text-white shadow-md"
                : "bg-white border border-gray-200 text-black hover:shadow-md"
            }`}
          >
            All
          </button>
          <button
            onClick={() => setFilterSource("glpi")}
            className={`cursor-pointer px-3 sm:px-4 py-2 rounded-lg sm:rounded-xl transition-all text-xs sm:text-sm font-medium whitespace-nowrap ${
              filterSource === "glpi"
                ? "bg-blue-500 text-white shadow-md"
                : "bg-white border border-gray-200 text-black hover:shadow-md"
            }`}
          >
            GLPI
          </button>
          <button
            onClick={() => setFilterSource("email")}
            className={`cursor-pointer px-3 sm:px-4 py-2 rounded-lg sm:rounded-xl transition-all text-xs sm:text-sm font-medium whitespace-nowrap ${
              filterSource === "email"
                ? "bg-blue-500 text-white shadow-md"
                : "bg-white border border-gray-200 text-black hover:shadow-md"
            }`}
          >
            Email
          </button>
          <button
            onClick={() => setFilterSource("chat")}
            className={`cursor-pointer px-3 sm:px-4 py-2 rounded-lg sm:rounded-xl transition-all text-xs sm:text-sm font-medium whitespace-nowrap ${
              filterSource === "chat"
                ? "bg-blue-500 text-white shadow-md"
                : "bg-white border border-gray-200 text-black hover:shadow-md"
            }`}
          >
            Chat
          </button>
          <button
            onClick={() => setFilterSource("solman")}
            className={`cursor-pointer px-3 sm:px-4 py-2 rounded-lg sm:rounded-xl transition-all text-xs sm:text-sm font-medium whitespace-nowrap ${
              filterSource === "solman"
                ? "bg-blue-500 text-white shadow-md"
                : "bg-white border border-gray-200 text-black hover:shadow-md"
            }`}
          >
            Solman
          </button>
        </div>

        {/* Search and Status Filters */}
        <div className="flex flex-wrap gap-2 sm:gap-3 items-center">
          <input
            type="text"
            placeholder="Search tickets..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="flex-1 min-w-[200px] px-3 sm:px-4 py-2 border border-gray-200 rounded-lg sm:rounded-xl text-sm text-black focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder:text-gray-400"
          />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 sm:px-4 py-2 border border-gray-200 rounded-lg sm:rounded-xl text-sm text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Status</option>
            <option value="new">New</option>
            <option value="processing">Processing</option>
            <option value="pending">Pending</option>
            <option value="solved">Solved</option>
            <option value="closed">Closed</option>
          </select>
        </div>
      </div>

      {/* Loading State */}
      {loading && displayTickets.length === 0 && (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          <p className="mt-2 text-gray-500">Loading tickets...</p>
        </div>
      )}

      {/* Success Message */}
      {reassignSuccessMessage && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
            <p className="text-green-800 font-medium">
              {reassignSuccessMessage}
            </p>
          </div>
          <button
            onClick={() => setReassignSuccessMessage(null)}
            className="text-green-600 hover:text-green-800 transition-colors"
            title="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </motion.div>
      )}

      {/* No Tickets Message */}
      {!loading && displayTickets.length === 0 && (
        <div className="text-center py-12 bg-white/70 backdrop-blur rounded-xl border border-gray-200">
          <p className="text-gray-500">No tickets found</p>
          <p className="text-sm text-gray-400 mt-1">
            {filterSource !== "all" ||
            filterStatus !== "all" ||
            searchTerm
              ? `No tickets match your filters${
                  searchTerm ? ` (search: "${searchTerm}")` : ""
                }`
              : "Try adjusting your filters"}
          </p>
        </div>
      )}

      {/* Desktop Table View */}
      <div className="hidden md:block overflow-x-auto w-full rounded-xl border border-gray-200 shadow-md bg-white/70 backdrop-blur">
        <table className="w-full border-collapse">
          <thead className="bg-gray-50 text-gray-700 text-sm">
            <tr>
              {[
                "ID",
                "Name",
                "Status",
                "Priority",
                "Category",
                "Requester",
              ].map((h) => (
                <th
                  key={h}
                  className="py-3 px-4 font-semibold border-b border-gray-200 text-left"
                >
                  {h}
                </th>
              ))}
              {isAdmin && (
                <th className="py-3 px-4 font-semibold border-b border-gray-200 text-left">
                  Actions
                </th>
              )}
            </tr>
          </thead>

          <tbody className="text-sm text-gray-800">
            {displayTickets.map((t, idx) => (
              <tr
                key={t.id}
                onClick={() => handleTicketClick(t)}
                className={`transition-all ${
                  idx % 2 === 0 ? "bg-white/50" : "bg-white"
                } hover:bg-blue-50 cursor-pointer`}
              >
                <td className="py-3 px-4 border-b border-gray-200 font-medium text-gray-900">
                  #{t.id}
                </td>

                <td className="py-3 px-4 border-b border-gray-200 max-w-[260px] truncate">
                  {t.name}
                </td>

                <td className="py-3 px-2 border-b border-gray-200">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold
                      ${
                        {
                          New: "bg-blue-100 text-blue-700",
                          "Processing (assigned)": "bg-yellow-100 text-yellow-700",
                          "Processing (planned)": "bg-yellow-100 text-yellow-700",
                          Solved: "bg-green-100 text-green-700",
                          Closed: "bg-gray-200 text-gray-700",
                        }[t.status_label] || "bg-gray-100 text-gray-700"
                      }
                    `}
                  >
                    {t.status_label}
                  </span>
                </td>

                <td className="py-3 px-2 border-b border-gray-200">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold
                      ${
                        {
                          "Very High": "bg-red-100 text-red-700",
                          High: "bg-orange-100 text-orange-700",
                          Medium: "bg-yellow-100 text-yellow-700",
                          Low: "bg-green-100 text-green-700",
                          "Very Low": "bg-gray-100 text-gray-600",
                        }[t.priority_label] || "bg-gray-100 text-gray-700"
                      }
                    `}
                  >
                    {t.priority_label}
                  </span>
                </td>

                <td className="py-1 px-2 border-b border-gray-200">
                  <span className="px-3 py-1 rounded-full bg-purple-100 text-purple-700 text-xs font-medium">
                    {t.itilcategory_label}
                  </span>
                </td>

                <td className="py-3 px-2 border-b border-gray-200">
                  {t.users?.full_name}
                </td>

                {isAdmin && (
                  <td className="py-3 px-2 border-b border-gray-200">
                    {reassignmentMap[t.id] ? (
                      <div className="px-3 py-1.5 bg-green-50 text-green-700 rounded-lg text-xs font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Reassigned to{" "}
                        {reassignmentMap[t.id].to_user_name || "team member"}
                      </div>
                    ) : (
                      t.status_id !== 5 &&
                      t.status_id !== 6 &&
                      isResolutionSlaNotMet(t) && (
                        <button
                          onClick={(e) => handleReassignClick(e, t)}
                          className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-xs font-medium transition-colors flex items-center gap-1"
                          title="Reassign ticket (Resolution SLA not met)"
                        >
                          <Users className="w-3 h-3" />
                          Reassign
                        </button>
                      )
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden space-y-3">
        {displayTickets.map((t) => (
          <div
            key={t.id}
            onClick={() => handleTicketClick(t)}
            className="bg-white/70 backdrop-blur rounded-xl border border-gray-200 shadow-md p-4 cursor-pointer hover:shadow-lg transition-shadow"
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex-1 min-w-0">
                <div className="text-xs text-gray-500 mb-1">#{t.id}</div>
                <div className="font-medium text-gray-900 text-sm mb-2 line-clamp-2">
                  {t.name}
                </div>
              </div>
              <span
                className={`px-2 py-1 rounded-full text-xs font-semibold whitespace-nowrap flex-shrink-0
                  ${
                    {
                      New: "bg-blue-100 text-blue-700",
                      "Processing (assigned)": "bg-yellow-100 text-yellow-700",
                      "Processing (planned)": "bg-yellow-100 text-yellow-700",
                      Solved: "bg-green-100 text-green-700",
                      Closed: "bg-gray-200 text-gray-700",
                    }[t.status_label] || "bg-gray-100 text-gray-700"
                  }
                `}
              >
                {t.status_label}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <span
                className={`px-2 py-1 rounded-full text-xs font-semibold
                  ${
                    {
                      "Very High": "bg-red-100 text-red-700",
                      High: "bg-orange-100 text-orange-700",
                      Medium: "bg-yellow-100 text-yellow-700",
                      Low: "bg-green-100 text-green-700",
                      "Very Low": "bg-gray-100 text-gray-600",
                    }[t.priority_label] || "bg-gray-100 text-gray-700"
                  }
                `}
              >
                {t.priority_label}
              </span>
              <span className="px-2 py-1 rounded-full bg-purple-100 text-purple-700 text-xs font-medium">
                {t.itilcategory_label}
              </span>
              {t.users?.full_name && (
                <span className="px-2 py-1 rounded-full bg-gray-100 text-gray-700 text-xs">
                  {t.users.full_name}
                </span>
              )}
            </div>
            {isAdmin && (
              <>
                {reassignmentMap[t.id] ? (
                  <div className="mt-3 w-full px-3 py-2 bg-green-50 text-green-700 rounded-lg text-xs font-medium flex items-center justify-center gap-2">
                    <CheckCircle2 className="w-3 h-3" />
                    Reassigned to{" "}
                    {reassignmentMap[t.id].to_user_name || "team member"}
                  </div>
                ) : (
                  t.status_id !== 5 &&
                  t.status_id !== 6 &&
                  isResolutionSlaNotMet(t) && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleReassignClick(e, t);
                      }}
                      className="mt-3 w-full px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-2"
                    >
                      <Users className="w-3 h-3" />
                      Reassign Ticket
                    </button>
                  )
                )}
              </>
            )}
          </div>
        ))}
      </div>

      {/* Reassign Modal */}
      <ReassignModal
        ticket={ticketToReassign}
        isOpen={reassignModalOpen}
        onClose={() => {
          setReassignModalOpen(false);
          setTicketToReassign(null);
        }}
        onSuccess={handleReassignSuccess}
      />
    </div>
  );
}

