"use client";

import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { getUser } from "@/lib/auth";
import { getUserTeamId, canUserViewTicket } from "@/utils/team-filtering";
import { TicketStatsCards } from "@/components/TicketStatsCards";
import { TicketSourceChart } from "@/components/TicketSourceChart";
import { TicketDetailsTable } from "@/components/TicketDetailsTable";

export default function DashboardContent() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [allTickets, setAllTickets] = useState([]);
  const [allRequestTypes, setAllRequestTypes] = useState([]); // Store all unique requesttypes_label from DB
  const lastLoadedUserRef = useRef(null);
  const isFetchingRef = useRef(false);

  useEffect(() => {
    setMounted(true);
    setUser(getUser());
  }, []);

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
    return Number(user.group_id);
  }, [user?.group_id]);

  const userRole = useMemo(() => user?.role, [user?.role]);

  const fetchTickets = useCallback(
    async (forceRefresh = false) => {
      if (!forceRefresh && lastLoadedUserRef.current === userKey) {
        return;
      }

      if (isFetchingRef.current) {
        return;
      }

      isFetchingRef.current = true;
      setLoading(true);

      if (!supabase || !userKey) {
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
          console.error(
            "Error fetching ticket_details:",
            ticketDetailsResult.error
          );
        } else {
          ticketDetailsData = ticketDetailsResult.data || [];
        }

        let solmanTicketsData = [];
        if (solmanTicketsResult.error) {
          console.error(
            "Error fetching solman_tickets:",
            solmanTicketsResult.error
          );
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
          console.error("Error fetching groups:", err);
        }

        // Normalize solman tickets using the same logic as AdminDashboard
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
          const statusInfo = statusMap[ticket.status] || {
            id: 1,
            label: "New",
          };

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
            itilcategory_id: 12,
            itilcategory_label: categoryLabel,
            _users_requester_id: null,
            _users_requester_label: requesterLabel,
            _groups_assign_id: ticket.group_assigned_id || null,
            _groups_assign_label: null,
            type_id: 1,
            type_label: "Incident",
            created_at: ticket.created_at || new Date().toISOString(),
            updated_at:
              ticket.updated_at ||
              ticket.created_at ||
              new Date().toISOString(),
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

        setAllTickets(allTicketsData);
        lastLoadedUserRef.current = userKey;

        // Fetch all unique requesttypes_label values from ticket_details table
        // This ensures the chart shows all request types even if they have 0 tickets in current view
        try {
          const { data: requestTypesData, error: requestTypesError } =
            await supabase
              .from("ticket_details")
              .select("requesttypes_label")
              .not("requesttypes_label", "is", null);

          if (!requestTypesError && requestTypesData) {
            const uniqueRequestTypes = [
              ...new Set(
                requestTypesData
                  .map((t) => t.requesttypes_label?.trim())
                  .filter((label) => label && label !== "")
              ),
            ].sort();
            setAllRequestTypes(uniqueRequestTypes);
            console.log(
              "DashboardContent - All unique requesttypes_label from DB:",
              uniqueRequestTypes
            );
          }
        } catch (err) {
          console.error("Error fetching unique request types:", err);
        }
      } catch (err) {
        console.error("Error loading tickets:", err);
      } finally {
        setLoading(false);
        isFetchingRef.current = false;
      }
    },
    [userKey, userTeamId, userGroupId, userRole]
  );

  useEffect(() => {
    if (
      userKey &&
      lastLoadedUserRef.current !== userKey &&
      !isFetchingRef.current
    ) {
      fetchTickets();
    }
  }, [userKey, userTeamId, fetchTickets]);

  const stats = useMemo(() => {
    const ticketList = allTickets;
    if (!ticketList.length) {
      return {
        totalTickets: 0,
        NewTickets: 0,
        PendingTickets: 0,
        assignedTickets: 0,
        plannedTickets: 0,
        ResolvedTickets: 0,
        ClosedTickets: 0,
        activeTickets: 0,
        completedTickets: 0,
        resolutionRate: 0,
        avgTicketAge: 0,
        avgResolutionTime: 0,
        highPriorityTickets: 0,
        ticketsToday: 0,
        veryHighPriority: 0,
        highPriority: 0,
        mediumPriority: 0,
        lowPriority: 0,
      };
    }

    const total = ticketList.length;
    const newTickets = ticketList.filter(
      (ticket) => ticket.status_label === "New"
    ).length;
    const pendingTickets = ticketList.filter(
      (ticket) => ticket.status_label === "Pending"
    ).length;
    const assignedTickets = ticketList.filter(
      (ticket) => ticket.status_label === "Processing (assigned)"
    ).length;
    const plannedTickets = ticketList.filter(
      (ticket) => ticket.status_label === "Processing (planned)"
    ).length;
    const resolvedTickets = ticketList.filter(
      (ticket) => ticket.status_label === "Solved"
    ).length;
    const closedTickets = ticketList.filter(
      (ticket) => ticket.status_label === "Closed"
    ).length;
    const activeTickets =
      newTickets + pendingTickets + assignedTickets + plannedTickets;
    const completedTickets = resolvedTickets + closedTickets;

    const now = new Date();
    const ticketAges = ticketList.map((ticket) => {
      const created = new Date(ticket.created_at);
      return (now - created) / (1000 * 60 * 60);
    });
    const avgTicketAge =
      ticketAges.length > 0
        ? (ticketAges.reduce((a, b) => a + b, 0) / ticketAges.length).toFixed(1)
        : 0;

    const resolvedAges = ticketList
      .filter(
        (ticket) =>
          ticket.status_label === "Solved" || ticket.status_label === "Closed"
      )
      .map((ticket) => {
        const created = new Date(ticket.created_at);
        const updated = new Date(ticket.updated_at);
        return (updated - created) / (1000 * 60 * 60);
      });
    const avgResolutionTime =
      resolvedAges.length > 0
        ? (
            resolvedAges.reduce((a, b) => a + b, 0) / resolvedAges.length
          ).toFixed(1)
        : 0;

    const highPriorityTickets = ticketList.filter(
      (ticket) =>
        ticket.priority_label === "Very High" ||
        ticket.priority_label === "High"
    ).length;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const ticketsToday = ticketList.filter((ticket) => {
      const created = new Date(ticket.created_at);
      created.setHours(0, 0, 0, 0);
      return created.getTime() === today.getTime();
    }).length;

    const veryHighPriority = ticketList.filter(
      (t) => t.priority_label === "Very High"
    ).length;
    const highPriority = ticketList.filter(
      (t) => t.priority_label === "High"
    ).length;
    const mediumPriority = ticketList.filter(
      (t) => t.priority_label === "Medium"
    ).length;
    const lowPriority = ticketList.filter(
      (t) => t.priority_label === "Low" || t.priority_label === "Very Low"
    ).length;

    return {
      totalTickets: total,
      NewTickets: newTickets,
      PendingTickets: pendingTickets,
      assignedTickets: assignedTickets,
      plannedTickets: plannedTickets,
      ResolvedTickets: resolvedTickets,
      ClosedTickets: closedTickets,
      activeTickets: activeTickets,
      completedTickets: completedTickets,
      resolutionRate:
        total > 0 ? ((completedTickets / total) * 100).toFixed(1) : 0,
      avgTicketAge: avgTicketAge,
      avgResolutionTime: avgResolutionTime,
      highPriorityTickets: highPriorityTickets,
      ticketsToday: ticketsToday,
      veryHighPriority,
      highPriority,
      mediumPriority,
      lowPriority,
    };
  }, [allTickets]);

  // Debug: Log ticket request types
  useEffect(() => {
    if (process.env.NODE_ENV === "development" && allTickets.length > 0) {
      const requestTypeCounts = {};
      allTickets.forEach((ticket) => {
        if (!ticket._is_solman && ticket.requesttypes_label) {
          const type = ticket.requesttypes_label.trim();
          requestTypeCounts[type] = (requestTypeCounts[type] || 0) + 1;
        }
      });
      console.log("DashboardContent - Tickets by Request Type:", {
        totalTickets: allTickets.length,
        nonSolmanTickets: allTickets.filter((t) => !t._is_solman).length,
        requestTypeCounts,
      });
    }
  }, [allTickets]);

  const handleTicketClick = (ticket) => {
    // Navigate to ticket detail page instead of showing popup
    router.push(`/dashboard/tickets/${ticket.id}`);
  };

  if (loading && allTickets.length === 0) {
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
    <div className="flex flex-1 flex-col gap-4 p-4 lg:p-6 w-full overflow-hidden">
      <TicketStatsCards stats={stats} />
      <TicketSourceChart
        tickets={allTickets}
        allRequestTypes={allRequestTypes}
      />
      <div className="w-full overflow-hidden">
        <TicketDetailsTable
          tickets={allTickets}
          onTicketClick={handleTicketClick}
        />
      </div>
    </div>
  );
}
