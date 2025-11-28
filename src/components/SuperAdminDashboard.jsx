// pages/admin/dashboard.js

"use client";

import {
  LayoutDashboard,
  Tags,
  Users,
  ChartNoAxesCombined,
  Settings,
  Ticket,
  BookCopy,
  Activity,
  TrendingUp,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  Calendar,
  Zap,
  BarChart3,
  ArrowUpRight,
  ArrowDownRight,
  CircleDot,
  Timer,
  Target,
  UserCheck,
  ArrowLeft,
  X,
} from "lucide-react";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";

import Head from "next/head";

import { useRouter, usePathname } from "next/navigation";

import { motion, AnimatePresence } from "framer-motion";

import { Line, Doughnut, Bar } from "react-chartjs-2";

import profileIcon from "../../public/profile.png";

import { supabase } from "@/lib/supabaseClient";

import { clearUser, getUser } from "@/lib/auth";

import {
  getUserTeamId,
  canUserViewTicket,
  getTeamFilterForUser,
} from "@/utils/team-filtering";

import TicketStats from "./dashboard/TicketStats";

import NotificationBell from "./NotificationBell";

import ReassignModal from "./tickets/ReassignModal";

// Shadcn UI Components

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";

import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { Badge } from "@/components/ui/badge";

import { Separator } from "@/components/ui/separator";

import { Button } from "@/components/ui/button";

import { Input } from "@/components/ui/input";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  BarElement,
} from "chart.js";

// Register ChartJS components

ChartJS.register(
  CategoryScale,

  LinearScale,

  PointElement,

  LineElement,

  Title,

  Tooltip,

  Legend,

  ArcElement,

  BarElement
);

export default function SuperAdminDashboard() {
  const router = useRouter();

  const pathname = usePathname();

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [activeTab, setActiveTab] = useState("dashboard");

  const [filterStatus, setFilterStatus] = useState("all");

  const [filterCategory, setFilterCategory] = useState("all");

  const [filterSource, setFilterSource] = useState("all"); // all, glpi, email, chat, solman

  const [filterGroup, setFilterGroup] = useState("all"); // all, or specific group_id

  const [searchTerm, setSearchTerm] = useState("");

  const [groups, setGroups] = useState([]); // Store all groups for filter dropdown

  // Default to "all" for all users

  const [timeRange, setTimeRange] = useState("all"); // For stats cards

  const [chartTimeRange, setChartTimeRange] = useState("all"); // Separate filter for charts

  const [loading, setLoading] = useState(false);

  const [allTickets, setAllTickets] = useState([]); // Store all loaded tickets (30 days)

  const [teamMembers, setTeamMembers] = useState([]); // Store team members

  const [allAgents, setAllAgents] = useState([]); // Store all agents from all groups

  const [groupInfo, setGroupInfo] = useState(null); // Store group information

  const [loadingTeam, setLoadingTeam] = useState(false); // Loading state for team data

  const [filterAgentGroup, setFilterAgentGroup] = useState("all"); // Filter agents by group

  const [reassignModalOpen, setReassignModalOpen] = useState(false);

  const [ticketToReassign, setTicketToReassign] = useState(null);

  const [slaTrackingMap, setSlaTrackingMap] = useState({}); // Map ticket_id -> SLA tracking data

  const [reassignSuccessMessage, setReassignSuccessMessage] = useState(null);

  const [reassignmentMap, setReassignmentMap] = useState({}); // Map ticket_id -> has been reassigned

  // Use ref to track last loaded user to prevent infinite loops

  const lastLoadedUserRef = useRef(null);

  const lastLoadedTeamRef = useRef(null); // Track last loaded team data

  const lastTicketsKeyRef = useRef(null); // Track last tickets key to prevent unnecessary updates

  const filteredTicketsRef = useRef(null);

  const filteredTicketsKeyRef = useRef(null);

  const user = getUser();

  // Create a stable user key for comparison

  const userKey = useMemo(() => {
    if (!user) return null;

    return `${user.user_id}-${user.group_id || "null"}-${user.role}`;
  }, [user?.user_id, user?.group_id, user?.role]);

  // Memoize user team ID to prevent unnecessary recalculations

  const userTeamId = useMemo(() => {
    if (!user) return null;

    return getUserTeamId(user);
  }, [user?.user_id, user?.team_id]);

  // Memoize user values to prevent unnecessary re-renders

  const userGroupId = useMemo(() => {
    if (!user?.group_id) {
      console.warn(
        "SuperAdminDashboard: User group_id is missing! User object:",

        user
      );

      return null;
    }

    const groupId = Number(user.group_id);

    if (isNaN(groupId)) {
      console.error(
        "SuperAdminDashboard: Invalid group_id value:",
        user.group_id
      );

      return null;
    }

    return groupId;
  }, [user?.group_id]);

  const userRole = useMemo(() => user?.role, [user?.role]);

  const userId = useMemo(() => user?.user_id, [user?.user_id]);

  // Ref to track if fetch is in progress to prevent multiple simultaneous calls

  const isFetchingRef = useRef(false);

  // Fetch SLA tracking data for tickets (memoized to prevent recreation)

  // Defined before fetchTickets so it can be used in fetchTickets dependencies

  const fetchSlaTrackingData = useCallback(
    async (ticketIds) => {
      if (!supabase || !ticketIds || ticketIds.length === 0) return;

      try {
        // Fetch in batches to avoid query size limits (Supabase has a limit of ~1000 items in .in())

        const batchSize = 100;

        const trackingMap = {};

        for (let i = 0; i < ticketIds.length; i += batchSize) {
          const batch = ticketIds.slice(i, i + batchSize);

          const { data, error } = await supabase

            .from("sla_tracking")

            .select(
              "ticket_id, response_deadline, response_status, responded_at"
            )

            .in("ticket_id", batch);

          if (error) {
            console.error(
              `Error fetching SLA tracking data for batch ${i}:`,

              error
            );

            continue;
          }

          if (data) {
            data.forEach((tracking) => {
              trackingMap[tracking.ticket_id] = tracking;
            });
          }
        }

        console.log(
          `Fetched SLA tracking for ${
            Object.keys(trackingMap).length
          } tickets out of ${ticketIds.length} requested`
        );

        // Only update if data actually changed

        setSlaTrackingMap((prev) => {
          const prevKeys = Object.keys(prev).sort().join(",");

          const newKeys = Object.keys(trackingMap).sort().join(",");

          if (prevKeys === newKeys) {
            // Check if any values changed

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

  // Fetch tickets function (reusable)

  const fetchTickets = useCallback(
    async (forceRefresh = false) => {
      // Skip if we've already loaded for this user (unless force refresh)

      if (!forceRefresh && lastLoadedUserRef.current === userKey) {
        return;
      }

      // Prevent multiple simultaneous calls

      if (isFetchingRef.current) {
        console.log(
          "SuperAdminDashboard: fetchTickets already in progress, skipping..."
        );

        return;
      }

      isFetchingRef.current = true;

      setLoading(true);

      if (!supabase) {
        setLoading(false);

        isFetchingRef.current = false;

        return;
      }

      // Get fresh user data inside the function to avoid stale closures

      const currentUser = getUser();

      if (!currentUser || !userKey) {
        setLoading(false);

        isFetchingRef.current = false;

        return;
      }

      try {
        // Use memoized userTeamId

        const shouldFilterByTeam = userTeamId !== null;

        // Super admins don't filter by group

        const shouldFilterByGroup = false;

        // Fetch tickets from ticket_details table - ALL tickets (no date restriction)

        let ticketDetailsQuery = supabase.from("ticket_details").select(
          `

          *,

          users: _users_requester_id ( full_name, email )

        `
        );

        // Super admins see all tickets (no date restriction)

        console.log(
          "SuperAdminDashboard: Loading ticket_details for super admin (all time)"
        );

        // Fetch tickets from solman_tickets table - ALL tickets (no date restriction)

        let solmanTicketsQuery = supabase.from("solman_tickets").select("*");

        // Super admins see all tickets (no date restriction)

        console.log(
          "SuperAdminDashboard: Loading solman_tickets for super admin (all time)"
        );

        // Execute both queries in parallel

        const [ticketDetailsResult, solmanTicketsResult] = await Promise.all([
          ticketDetailsQuery.order("created_at", { ascending: false }),

          solmanTicketsQuery.order("created_at", { ascending: false }),
        ]);

        // Handle ticket_details results

        let ticketDetailsData = [];

        if (ticketDetailsResult.error) {
          console.error(
            "SuperAdminDashboard: Error fetching ticket_details:",

            ticketDetailsResult.error
          );
        } else {
          ticketDetailsData = ticketDetailsResult.data || [];

          console.log(
            "SuperAdminDashboard: Loaded ticket_details:",

            ticketDetailsData.length,

            "tickets"
          );
        }

        // Handle solman_tickets results

        let solmanTicketsData = [];

        if (solmanTicketsResult.error) {
          console.error(
            "SuperAdminDashboard: Error fetching solman_tickets:",

            solmanTicketsResult.error
          );
        } else {
          solmanTicketsData = solmanTicketsResult.data || [];

          console.log(
            "SuperAdminDashboard: Loaded solman_tickets:",

            solmanTicketsData.length,

            "tickets"
          );
        }

        // Normalize solman tickets to match ticket_details structure

        // Fetch all groups to populate _groups_assign_label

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

          // Populate group label if available

          if (
            normalized._groups_assign_id &&
            groupsMap[normalized._groups_assign_id]
          ) {
            normalized._groups_assign_label =
              groupsMap[normalized._groups_assign_id];
          }

          return normalized;
        });

        // Add source identifiers to ticket_details tickets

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

        // Merge both ticket sources

        let allTicketsData = [
          ...ticketDetailsWithSource,
          ...normalizedSolmanTickets,
        ];

        // Additional client-side filtering by team (for category-based matching)

        if (shouldFilterByTeam) {
          allTicketsData = allTicketsData.filter((ticket) =>
            canUserViewTicket(currentUser, ticket)
          );

          console.log(
            "SuperAdminDashboard: After team filtering:",

            allTicketsData.length,

            "tickets"
          );
        }

        // Sort merged tickets by created_at (most recent first)

        allTicketsData.sort((a, b) => {
          const dateA = new Date(a.created_at);

          const dateB = new Date(b.created_at);

          return dateB - dateA;
        });

        // Only update state if data actually changed (prevent unnecessary re-renders)

        const ticketsKey =
          allTicketsData.length > 0
            ? `${allTicketsData.length}-${allTicketsData[0]?.id}-${
                allTicketsData[allTicketsData.length - 1]?.id
              }`
            : "empty";

        if (ticketsKey !== lastTicketsKeyRef.current) {
          setAllTickets(allTicketsData);

          lastTicketsKeyRef.current = ticketsKey;
        }

        lastLoadedUserRef.current = userKey;

        // Fetch reassignment data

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
            // Create a map of ticket_id -> { to_user_id, to_user_name, created_at }

            // Keep only the latest reassignment for each ticket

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

            // Fetch user names for all reassigned users

            if (userIds.size > 0) {
              const { data: usersData, error: usersError } = await supabase

                .from("users")

                .select("user_id, full_name, email")

                .in("user_id", Array.from(userIds));

              if (usersError) {
                console.error(
                  "Error fetching reassigned user names:",

                  usersError
                );
              } else if (usersData) {
                const userNamesMap = usersData.reduce((acc, user) => {
                  acc[user.user_id] = user.full_name || user.email;

                  return acc;
                }, {});

                // Add user names to reassignment map

                for (const ticketId in reassignmentMap) {
                  reassignmentMap[ticketId].to_user_name =
                    userNamesMap[reassignmentMap[ticketId].to_user_id] ||
                    "team member";
                }
              }
            }

            console.log(
              `Found ${
                Object.keys(reassignmentMap).length
              } tickets that have been reassigned`
            );

            setReassignmentMap(reassignmentMap);
          }
        }

        // Fetch SLA tracking data

        if (ticketIds.length > 0) {
          await fetchSlaTrackingData(ticketIds);
        }
      } catch (err) {
        console.error("Error loading tickets:", err);
      } finally {
        setLoading(false);

        isFetchingRef.current = false;
      }
    },

    [userKey, userTeamId, userGroupId, userRole, supabase, fetchSlaTrackingData]
  );

  // Load all tickets once (30 days) and filter client-side

  // Fetches from both ticket_details and solman_tickets tables

  useEffect(() => {
    fetchTickets();

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userKey, userTeamId]); // Only reload when user key or team ID changes

  // Helper function to check if response SLA is breached

  const isResponseSlaBreached = (ticket) => {
    const tracking = slaTrackingMap[ticket.id];

    // If no tracking data, try to check if ticket has been assigned and is not responded

    // This handles cases where SLA tracking might not exist yet

    if (!tracking) {
      // If ticket is assigned but we don't have SLA data, assume it might be breached

      // This is a fallback - ideally all tickets should have SLA tracking

      if (
        ticket._users_id_assign &&
        ticket.status_id !== 5 &&
        ticket.status_id !== 6
      ) {
        // Ticket is assigned and not solved/closed - check if it's old enough to be breached

        const created = new Date(ticket.created_at);

        const now = new Date();

        const hoursSinceCreation = (now - created) / (1000 * 60 * 60);

        // If ticket is older than 2 hours (default response time) and not responded, consider it breached

        if (hoursSinceCreation > 2) {
          return true;
        }
      }

      return false;
    }

    // Check if response_status is "breached"

    if (tracking.response_status === "breached") {
      return true;
    }

    return false;
  };

  // Fetch all groups for the filter dropdown

  useEffect(() => {
    async function loadGroups() {
      if (!supabase) return;

      try {
        const { data: groupsData, error: groupsError } = await supabase

          .from("groups")

          .select("group_id, group_label")

          .order("group_label", { ascending: true });

        if (groupsError) {
          console.error("Error fetching groups:", groupsError);
        } else {
          setGroups(groupsData || []);
        }
      } catch (error) {
        console.error("Error loading groups:", error);
      }
    }

    loadGroups();
  }, [supabase]);

  // Load all agents from all groups (SuperAdmin can see all agents)

  useEffect(() => {
    async function loadAllAgents() {
      if (!supabase) {
        return;
      }

      setLoadingTeam(true);

      try {
        // Fetch all users from all groups (excluding the logged-in super admin)

        // Only fetch users with role "admin" or "support employee"

        const { data: usersData, error: usersError } = await supabase

          .from("users")

          .select(
            "user_id, username, email, full_name, role, glpi_id, group_id, created_at"
          )

          .neq("user_id", userId || "") // Exclude the logged-in super admin

          .in("role", ["admin", "support employee"])

          .order("full_name", { ascending: true });

        if (usersError) {
          console.error("Error fetching all agents:", usersError);

          setAllAgents([]);

          setTeamMembers([]);
        } else {
          // Filter to only include admin and support employee roles (client-side safety check)

          const validRoles = ["admin", "support employee"];

          const filteredAgents = (usersData || []).filter((agent) => {
            const role = agent.role?.toLowerCase();

            return validRoles.includes(role);
          });

          // Sort: admins first, then support employees, both sorted by name

          const sortedAgents = filteredAgents.sort((a, b) => {
            const aIsAdmin = a.role?.toLowerCase() === "admin";

            const bIsAdmin = b.role?.toLowerCase() === "admin";

            // Admins come first

            if (aIsAdmin && !bIsAdmin) return -1;

            if (!aIsAdmin && bIsAdmin) return 1;

            // Within same role, sort by name

            return (a.full_name || "").localeCompare(b.full_name || "");
          });

          setAllAgents(sortedAgents);

          // Initially show all agents

          setTeamMembers(sortedAgents);
        }
      } catch (error) {
        console.error("Error loading all agents:", error);

        setAllAgents([]);

        setTeamMembers([]);
      } finally {
        setLoadingTeam(false);
      }
    }

    if (supabase) {
      loadAllAgents();
    }
  }, [supabase, userId]);

  // Filter agents based on selected group

  useEffect(() => {
    // First, ensure only admin and support employee roles are included (client-side safety check)

    const validRoles = ["admin", "support employee"];

    let filtered = allAgents.filter((agent) => {
      const role = agent.role?.toLowerCase();

      return validRoles.includes(role);
    });

    // Filter by group if not "all"

    if (filterAgentGroup !== "all") {
      const groupId = Number(filterAgentGroup);

      if (!isNaN(groupId)) {
        filtered = filtered.filter((agent) => agent.group_id === groupId);
      }
    }

    // Sort: admins first, then support employees, both sorted by name

    const sorted = filtered.sort((a, b) => {
      const aIsAdmin = a.role?.toLowerCase() === "admin";

      const bIsAdmin = b.role?.toLowerCase() === "admin";

      // Admins come first

      if (aIsAdmin && !bIsAdmin) return -1;

      if (!aIsAdmin && bIsAdmin) return 1;

      // Within same role, sort by name

      return (a.full_name || "").localeCompare(b.full_name || "");
    });

    setTeamMembers(sorted);
  }, [filterAgentGroup, allAgents]);

  console.log("All tickets:", allTickets);

  // Filter tickets client-side based on timeRange for stats

  // Use ref to cache previous result and avoid unnecessary recalculations when chartTimeRange changes

  const filteredTickets = useMemo(() => {
    // Create a key based on dependencies

    const key = `${allTickets.length}-${timeRange}`;

    // If dependencies haven't changed, return cached result

    if (filteredTicketsKeyRef.current === key && filteredTicketsRef.current) {
      return filteredTicketsRef.current;
    }

    if (!allTickets.length) {
      filteredTicketsRef.current = [];

      filteredTicketsKeyRef.current = key;

      return [];
    }

    // If timeRange is "all", return all tickets without date filtering

    if (timeRange === "all") {
      filteredTicketsRef.current = allTickets;

      filteredTicketsKeyRef.current = key;

      return allTickets;
    }

    const now = new Date();

    let startDate = new Date();

    switch (timeRange) {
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

    const filtered = allTickets.filter((ticket) => {
      const ticketDate = new Date(ticket.created_at);

      return ticketDate >= startDate;
    });

    filteredTicketsRef.current = filtered;

    filteredTicketsKeyRef.current = key;

    return filtered;
  }, [allTickets, timeRange]);

  // Filter tickets client-side based on chartTimeRange for charts

  const chartTickets = useMemo(() => {
    if (!allTickets.length) return [];

    // If chartTimeRange is "all", return all tickets without date filtering

    if (chartTimeRange === "all") {
      return allTickets;
    }

    const now = new Date();

    let startDate = new Date();

    switch (chartTimeRange) {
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
        startDate.setDate(now.getDate() - 30);
    }

    return allTickets.filter((ticket) => {
      const ticketDate = new Date(ticket.created_at);

      return ticketDate >= startDate;
    });
  }, [allTickets, chartTimeRange]);

  // Apply search, status, and source filters to tickets

  const displayTickets = useMemo(() => {
    let filtered = filteredTickets;

    // Apply source filter

    if (filterSource !== "all") {
      const sourceMap = {
        glpi: 8,

        email: 2,

        chat: 7,

        solman: null, // Solman is filtered by name pattern
      };

      if (filterSource === "solman") {
        // Filter Solman tickets by source identifier

        filtered = filtered.filter(
          (ticket) => ticket._source === "solman" || ticket._is_solman === true
        );
      } else if (sourceMap[filterSource]) {
        // Filter by requesttypes_id, but exclude solman tickets

        filtered = filtered.filter(
          (ticket) =>
            ticket.requesttypes_id === sourceMap[filterSource] &&
            ticket._source !== "solman" &&
            ticket._is_solman !== true
        );
      }
    }

    // Apply status filter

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

    // Apply group filter

    if (filterGroup !== "all") {
      const groupId = Number(filterGroup);

      if (!isNaN(groupId)) {
        filtered = filtered.filter((ticket) => {
          // Filter ticket_details by _groups_assign_id

          if (ticket._groups_assign_id !== undefined) {
            return ticket._groups_assign_id === groupId;
          }

          // Filter solman_tickets by group_assigned_id

          if (ticket.group_assigned_id !== undefined) {
            return ticket.group_assigned_id === groupId;
          }

          return false;
        });
      }
    }

    // Apply search filter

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
  }, [filteredTickets, filterSource, filterStatus, filterGroup, searchTerm]);

  // Use filteredTickets for stats calculations (before search/filter)

  const tickets = filteredTickets;

  const stats = useMemo(() => {
    // Use filteredTickets directly to avoid unnecessary recalculations

    const ticketList = filteredTickets;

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

    // Calculate average age of tickets (time since creation)

    const now = new Date();

    const ticketAges = ticketList.map((ticket) => {
      const created = new Date(ticket.created_at);

      return (now - created) / (1000 * 60 * 60); // hours
    });

    const avgTicketAge =
      ticketAges.length > 0
        ? (ticketAges.reduce((a, b) => a + b, 0) / ticketAges.length).toFixed(1)
        : 0;

    // Calculate average age for resolved tickets

    const resolvedAges = ticketList

      .filter(
        (ticket) =>
          ticket.status_label === "Solved" || ticket.status_label === "Closed"
      )

      .map((ticket) => {
        const created = new Date(ticket.created_at);

        const updated = new Date(ticket.updated_at);

        return (updated - created) / (1000 * 60 * 60); // hours
      });

    const avgResolutionTime =
      resolvedAges.length > 0
        ? (
            resolvedAges.reduce((a, b) => a + b, 0) / resolvedAges.length
          ).toFixed(1)
        : 0;

    // Calculate high priority tickets

    const highPriorityTickets = ticketList.filter(
      (ticket) =>
        ticket.priority_label === "Very High" ||
        ticket.priority_label === "High"
    ).length;

    // Calculate tickets created today

    const today = new Date();

    today.setHours(0, 0, 0, 0);

    const ticketsToday = ticketList.filter((ticket) => {
      const created = new Date(ticket.created_at);

      created.setHours(0, 0, 0, 0);

      return created.getTime() === today.getTime();
    }).length;

    // Calculate tickets by priority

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
  }, [filteredTickets]); // Depend directly on filteredTickets instead of tickets

  const lineChartData = useMemo(() => {
    const now = new Date();

    const bucketMap = new Map(); // Store key -> { label, count }

    // Helper to get bucket key for a date based on time range

    const getBucketKey = (date) => {
      const d = new Date(date);

      if (chartTimeRange === "24h") {
        d.setMinutes(0, 0, 0);

        return d.toISOString();
      } else if (chartTimeRange === "7days" || chartTimeRange === "30days") {
        d.setHours(0, 0, 0, 0);

        return d.toISOString();
      } else if (chartTimeRange === "all") {
        // Use year-month as key for monthly aggregation

        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
          2,

          "0"
        )}`;
      }

      return d.toISOString();
    };

    // Helper to format label for display

    const formatLabel = (date) => {
      const d = new Date(date);

      if (chartTimeRange === "24h") {
        return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      } else if (chartTimeRange === "7days" || chartTimeRange === "30days") {
        return d.toLocaleDateString([], { month: "short", day: "numeric" });
      } else if (chartTimeRange === "all") {
        return d.toLocaleDateString([], { month: "short", year: "numeric" });
      }

      return d.toLocaleDateString([], { month: "short", day: "numeric" });
    };

    // Create buckets based on time range

    if (chartTimeRange === "24h") {
      for (let i = 23; i >= 0; i--) {
        const d = new Date(now);

        d.setHours(now.getHours() - i, 0, 0, 0);

        const key = getBucketKey(d);

        const label = formatLabel(d);

        bucketMap.set(key, { label, count: 0 });
      }
    } else if (chartTimeRange === "7days") {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);

        d.setDate(now.getDate() - i);

        d.setHours(0, 0, 0, 0);

        const key = getBucketKey(d);

        const label = formatLabel(d);

        bucketMap.set(key, { label, count: 0 });
      }
    } else if (chartTimeRange === "30days") {
      for (let i = 29; i >= 0; i--) {
        const d = new Date(now);

        d.setDate(now.getDate() - i);

        d.setHours(0, 0, 0, 0);

        const key = getBucketKey(d);

        const label = formatLabel(d);

        bucketMap.set(key, { label, count: 0 });
      }
    } else if (chartTimeRange === "all") {
      // Create monthly buckets for the last 12 months

      for (let i = 11; i >= 0; i--) {
        const d = new Date(now);

        d.setMonth(now.getMonth() - i);

        d.setDate(1);

        d.setHours(0, 0, 0, 0);

        const key = getBucketKey(d);

        const label = formatLabel(d);

        bucketMap.set(key, { label, count: 0 });
      }
    }

    // Count tickets in each bucket

    chartTickets.forEach((ticket) => {
      const ticketDate = new Date(ticket.created_at);

      const key = getBucketKey(ticketDate);

      if (bucketMap.has(key)) {
        bucketMap.get(key).count++;
      }
    });

    // Extract labels and data in order

    const labels = [];

    const data = [];

    bucketMap.forEach((value) => {
      labels.push(value.label);

      data.push(value.count);
    });

    return {
      labels,

      datasets: [
        {
          label: "Tickets Created",

          data,

          fill: false,

          backgroundColor: "rgb(75, 192, 192)",

          borderColor: "rgba(75, 192, 192, 0.8)",

          tension: 0.1,
        },
      ],
    };
  }, [chartTickets, chartTimeRange]);

  const lineChartOptions = {
    responsive: true,

    plugins: {
      legend: {
        position: "top",
      },

      title: {
        display: true,

        text: "Tickets Over Time",
      },

      tooltip: {
        callbacks: {
          label: function (context) {
            return `${context.dataset.label}: ${Math.round(context.parsed.y)}`;
          },
        },
      },
    },

    scales: {
      y: {
        beginAtZero: true,

        ticks: {
          stepSize: 1,

          callback: function (value) {
            return Math.round(value);
          },
        },

        title: {
          display: true,

          text: "Number of Tickets",
        },
      },

      x: {
        title: {
          display: true,

          text: "Month",
        },
      },
    },
  };

  const doughnutChartData = useMemo(() => {
    // Use actual database status labels - include ALL statuses in order

    const statusOrder = [
      "New",

      "Processing (assigned)",

      "Processing (planned)",

      "Pending",

      "Solved",

      "Closed",
    ];

    const statusCounts = {
      New: 0,

      "Processing (assigned)": 0,

      "Processing (planned)": 0,

      Pending: 0,

      Solved: 0,

      Closed: 0,
    };

    chartTickets.forEach((ticket) => {
      const status = ticket.status_label || "New";

      if (statusCounts.hasOwnProperty(status)) {
        statusCounts[status]++;
      } else {
        // Handle any unexpected statuses

        statusCounts["New"]++;
      }
    });

    // Include ALL statuses in the chart (even with 0 count)

    const labels = [];

    const data = [];

    const colors = {
      New: ["rgba(59, 130, 246, 0.8)", "rgba(59, 130, 246, 1)"],

      "Processing (assigned)": [
        "rgba(245, 158, 11, 0.8)",

        "rgba(245, 158, 11, 1)",
      ],

      "Processing (planned)": [
        "rgba(139, 92, 246, 0.8)",

        "rgba(139, 92, 246, 1)",
      ],

      Pending: ["rgba(239, 68, 68, 0.8)", "rgba(239, 68, 68, 1)"],

      Solved: ["rgba(16, 185, 129, 0.8)", "rgba(16, 185, 129, 1)"],

      Closed: ["rgba(107, 114, 128, 0.8)", "rgba(107, 114, 128, 1)"],
    };

    statusOrder.forEach((status) => {
      labels.push(status);

      data.push(statusCounts[status] || 0);
    });

    return {
      labels,

      datasets: [
        {
          label: "Tickets by Status",

          data,

          backgroundColor: labels.map(
            (status) => colors[status]?.[0] || "rgba(156, 163, 175, 0.8)"
          ),

          borderColor: labels.map(
            (status) => colors[status]?.[1] || "rgba(156, 163, 175, 1)"
          ),

          borderWidth: 1,
        },
      ],
    };
  }, [chartTickets]);

  const barChartData = useMemo(() => {
    const counts = new Map();

    chartTickets.forEach((t) => {
      const cat = t.itilcategory_label || "Unknown";

      counts.set(cat, (counts.get(cat) || 0) + 1);
    });

    const sorted = Array.from(counts.entries())

      .sort((a, b) => b[1] - a[1])

      .slice(0, 5);

    const labels = sorted.map(([k]) => k);

    const data = sorted.map(([, v]) => v);

    return {
      labels,

      datasets: [
        {
          label: "Number of Tickets",

          data,

          backgroundColor: "rgba(59, 130, 246, 0.8)", // Same color for all bars

          borderColor: "rgba(59, 130, 246, 1)",

          borderWidth: 1,
        },
      ],
    };
  }, [chartTickets]);

  const barChartOptions = {
    responsive: true,

    plugins: {
      legend: {
        display: false,
      },

      title: {
        display: true,

        text: "Top Recurring Issues",
      },

      tooltip: {
        callbacks: {
          label: function (context) {
            return `${context.dataset.label}: ${Math.round(context.parsed.y)}`;
          },
        },
      },
    },

    scales: {
      y: {
        beginAtZero: true,

        ticks: {
          stepSize: 1,

          callback: function (value) {
            return Math.round(value);
          },
        },

        title: {
          display: true,

          text: "Number of Tickets",
        },
      },
    },
  };

  const DashboardLoading = () => (
    <div className="space-y-4">
      <div className="h-12 rounded-xl border border-white/30 bg-white/60 animate-pulse" />

      {/* Stats Loading Skeleton - OPTIMIZED: Reduced spacing */}

      <div className="space-y-4">
        {/* Primary Metrics Row */}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={`primary-stat-${idx}`}
              className={`h-32 rounded-xl border border-white/30 bg-white/50 animate-pulse ${
                idx === 0 ? "ring-2 ring-indigo-100" : ""
              }`}
            />
          ))}
        </div>

        {/* Status Breakdown Section */}

        <div>
          <div className="h-4 w-28 mb-3 rounded bg-white/50 animate-pulse" />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={`status-stat-${idx}`}
                className="h-28 rounded-xl border border-white/30 bg-white/50 animate-pulse"
              />
            ))}
          </div>
        </div>

        {/* Priority Breakdown */}

        <div>
          <div className="h-4 w-28 mb-3 rounded bg-white/50 animate-pulse" />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={`priority-stat-${idx}`}
                className="h-28 rounded-xl border border-white/30 bg-white/50 animate-pulse"
              />
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4">
        <div className="space-y-3 sm:space-y-4">
          <div className="h-40 rounded-xl border border-white/30 bg-white/50 animate-pulse" />

          <div className="h-40 rounded-xl border border-white/30 bg-white/50 animate-pulse" />
        </div>

        <div className="lg:col-span-2 space-y-3 sm:space-y-4">
          <div className="h-52 rounded-xl border border-white/30 bg-white/50 animate-pulse" />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            <div className="h-40 rounded-xl border border-white/30 bg-white/50 animate-pulse" />

            <div className="h-40 rounded-xl border border-white/30 bg-white/50 animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );

  // PDF Export Handler

  const handleExportPDF = async () => {
    try {
      const transformedTickets = tickets.map((ticket) => ({
        id: ticket.id,

        // Name (PDF uses ticket.name)

        name: ticket.name,

        // PDF uses status_label, not status

        status_label: ticket.status_label,

        // priority_label must match GLPI field

        priority_label: ticket.priority_label,

        // requester label expected in PDF

        _users_requester_label: ticket._users_requester_label,

        // created_at expected in PDF

        created_at: ticket.created_at,
      }));

      const res = await fetch("/api/export/pdf", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          tickets: transformedTickets,

          title: "TickIT Hub - Admin Ticket Report",
        }),
      });

      if (!res.ok) {
        console.error("PDF export failed!");

        return;
      }

      const blob = await res.blob();

      const url = window.URL.createObjectURL(blob);

      const a = document.createElement("a");

      a.href = url;

      a.download = "admin-ticket-report.pdf";

      a.click();

      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.log("PDF error: ", err);
    }
  };

  // Enhanced Informative StatCard Component with Lucide Icons

  // OPTIMIZED: Reduced padding, icon sizes, and spacing for better density

  const StatCard = ({
    title,

    value,

    color,

    icon: IconComponent,

    total,

    subtitle,

    trend,

    trendValue,

    metadata,

    priority = "normal",

    badge,

    showProgress = true,

    primaryMetric = false,
  }) => {
    const percentage =
      total > 0 && typeof value === "number"
        ? ((value / total) * 100).toFixed(1)
        : 0;

    const isHighlight = priority === "highlight";

    const isLarge = priority === "large";

    // Extract base color for progress bar

    const getProgressColor = () => {
      if (color.includes("indigo")) return "bg-indigo-500";

      if (color.includes("sky")) return "bg-sky-500";

      if (color.includes("amber")) return "bg-amber-500";

      if (color.includes("green")) return "bg-green-500";

      if (color.includes("blue")) return "bg-blue-500";

      if (color.includes("emerald")) return "bg-emerald-500";

      if (color.includes("purple")) return "bg-purple-500";

      if (color.includes("red")) return "bg-red-500";

      if (color.includes("rose")) return "bg-rose-500";

      return "bg-gray-500";
    };

    // Get border and ring colors based on card color for primary metrics

    const getBorderAndRingColors = () => {
      if (color.includes("indigo"))
        return { border: "border-indigo-300", ring: "ring-indigo-100" };

      if (color.includes("amber"))
        return { border: "border-amber-300", ring: "ring-amber-100" };

      if (color.includes("blue"))
        return { border: "border-blue-300", ring: "ring-blue-100" };

      if (color.includes("emerald"))
        return { border: "border-emerald-300", ring: "ring-emerald-100" };

      if (color.includes("sky"))
        return { border: "border-sky-300", ring: "ring-sky-100" };

      if (color.includes("green"))
        return { border: "border-green-300", ring: "ring-green-100" };

      if (color.includes("purple"))
        return { border: "border-purple-300", ring: "ring-purple-100" };

      if (color.includes("red"))
        return { border: "border-red-300", ring: "ring-red-100" };

      if (color.includes("rose"))
        return { border: "border-rose-300", ring: "ring-rose-100" };

      return { border: "border-gray-300", ring: "ring-gray-100" };
    };

    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        whileHover={{ y: -4, scale: 1.02 }}
        transition={{ duration: 0.3 }}
      >
        <div
          className={`group relative overflow-hidden rounded-2xl backdrop-blur-xl transition-all duration-300 ${
            isHighlight || primaryMetric
              ? "bg-slate-800/60 border border-slate-700/50 shadow-2xl shadow-black/20"
              : "bg-slate-800/40 border border-slate-700/30 shadow-xl shadow-black/10"
          }`}
        >
          {/* Subtle glow effect */}
          {isHighlight && (
            <div className="absolute inset-0 bg-gradient-to-br from-slate-700/20 via-transparent to-transparent pointer-events-none" />
          )}

          <div className="p-4 sm:p-5 relative">
            {/* Header with icon and badge */}
            <div className="flex items-start justify-between mb-3">
              <div
                className={`p-2.5 sm:p-3 rounded-xl bg-slate-700/50 border border-slate-600/30 transition-transform group-hover:scale-110 group-hover:rotate-3 ${color}`}
              >
                {IconComponent && (
                  <IconComponent className="w-4 h-4 sm:w-5 sm:h-5" />
                )}
              </div>

              <div className="flex flex-col items-end gap-1">
                {badge && (
                  <Badge
                    variant="outline"
                    className="text-xs bg-slate-700/50 border-slate-600/50 text-slate-300"
                  >
                    {badge}
                  </Badge>
                )}

                {trend && (
                  <div
                    className={`flex items-center gap-0.5 text-xs font-semibold ${
                      trend === "up"
                        ? "text-emerald-400"
                        : trend === "down"
                        ? "text-red-400"
                        : "text-slate-400"
                    }`}
                  >
                    {trend === "up" ? (
                      <ArrowUpRight className="w-3 h-3" />
                    ) : trend === "down" ? (
                      <ArrowDownRight className="w-3 h-3" />
                    ) : null}

                    {trendValue && <span>{trendValue}</span>}
                  </div>
                )}
              </div>
            </div>

            {/* Main value */}
            <div className="mb-2">
              <p
                className={`${
                  isHighlight
                    ? "text-2xl sm:text-3xl lg:text-4xl"
                    : isLarge
                    ? "text-xl sm:text-2xl lg:text-3xl"
                    : "text-xl sm:text-2xl"
                } font-bold text-slate-100 leading-tight`}
              >
                {typeof value === "number" ? value.toLocaleString() : value}
              </p>

              <p className="text-slate-400 text-xs sm:text-sm font-medium mt-1">
                {title}
              </p>

              {subtitle && (
                <p className="text-slate-500 text-xs mt-0.5">{subtitle}</p>
              )}
            </div>

            {/* Progress bar and percentage */}
            {showProgress && total > 0 && typeof value === "number" && (
              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-medium">Of total</span>
                  <span className="text-slate-300 font-semibold">
                    {percentage}%
                  </span>
                </div>

                <div className="flex-1 h-2 bg-slate-700/50 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(percentage, 100)}%` }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className={`h-full rounded-full ${getProgressColor()}`}
                  />
                </div>
              </div>
            )}

            {/* Metadata/Additional info */}
            {metadata && (
              <div className="mt-3 pt-3 border-t border-slate-700/50">
                <p className="text-xs text-slate-400 leading-tight">
                  {metadata}
                </p>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    );
  };

  // Quick Actions Component - Dark Theme
  const QuickActions = () => (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className="backdrop-blur-xl bg-slate-800/40 border border-slate-700/30 rounded-2xl shadow-xl p-4 sm:p-5"
    >
      <h3 className="font-semibold text-slate-100 mb-4 text-sm sm:text-base flex items-center gap-2">
        <Zap className="w-4 h-4 text-slate-300" />
        Quick Actions
      </h3>

      <div className="grid grid-cols-2 gap-3">
        <Button
          onClick={() => (window.location.href = "/chat")}
          className="p-3 bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 text-blue-300 font-medium text-xs transition-all duration-200"
        >
          New Ticket
        </Button>

        <Button
          onClick={handleExportPDF}
          className="p-3 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 font-medium text-xs transition-all duration-200"
        >
          Generate Report
        </Button>

        <Button className="p-3 bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/30 text-purple-300 font-medium text-xs transition-all duration-200">
          AI Analysis
        </Button>

        <Button className="p-3 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/30 text-amber-300 font-medium text-xs transition-all duration-200">
          Team Assign
        </Button>
      </div>
    </motion.div>
  );

  // Recent Activity Component - Dark Theme
  const RecentActivity = () => (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.2 }}
      className="backdrop-blur-xl bg-slate-800/40 border border-slate-700/30 rounded-2xl shadow-xl p-4 sm:p-5"
    >
      <h3 className="font-semibold text-slate-100 mb-4 text-sm sm:text-base flex items-center gap-2">
        <Activity className="w-4 h-4 text-slate-300" />
        Recent Activity
      </h3>

      <div className="space-y-2">
        {tickets.slice(0, 4).map((ticket) => (
          <div
            key={ticket.id}
            className="flex items-center gap-3 p-3 hover:bg-slate-800/60 rounded-xl transition-colors cursor-pointer border border-slate-700/30 hover:border-slate-600/50"
          >
            <div
              className={`w-2.5 h-2.5 rounded-full ${
                (ticket.status_label || ticket.status || "")
                  .toLowerCase()
                  .includes("new") ||
                (ticket.status_label || ticket.status || "")
                  .toLowerCase()
                  .includes("open")
                  ? "bg-red-400"
                  : (ticket.status_label || ticket.status || "")
                      .toLowerCase()
                      .includes("progress") ||
                    (ticket.status_label || ticket.status || "")
                      .toLowerCase()
                      .includes("processing") ||
                    (ticket.status_label || ticket.status || "")
                      .toLowerCase()
                      .includes("assigned") ||
                    (ticket.status_label || ticket.status || "")
                      .toLowerCase()
                      .includes("planned")
                  ? "bg-blue-400"
                  : (ticket.status_label || ticket.status || "")
                      .toLowerCase()
                      .includes("solved") ||
                    (ticket.status_label || ticket.status || "")
                      .toLowerCase()
                      .includes("resolved")
                  ? "bg-emerald-400"
                  : "bg-slate-500"
              }`}
            />

            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-100 truncate">
                {ticket.name}
              </p>
              <p className="text-xs text-slate-400 truncate">
                {ticket.itilcategory_label}
              </p>
            </div>

            <Badge
              variant="outline"
              className={
                (ticket.priority_label || "") === "High"
                  ? "bg-red-500/20 text-red-300 border-red-500/30"
                  : (ticket.priority_label || "") === "Medium"
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                  : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
              }
            >
              {ticket.priority_label}
            </Badge>
          </div>
        ))}
      </div>
    </motion.div>
  );

  // Get source label from requesttypes_id

  const getSourceFromRequestType = (requesttypesId) => {
    const sourceMap = {
      1: "Helpdesk",

      2: "Email",

      7: "Chat",

      8: "GLPI",
    };

    return sourceMap[requesttypesId] || "GLPI";
  };

  // Normalize solman ticket to match ticket_details structure

  const normalizeSolmanTicket = (ticket) => {
    // Map status text to status_id and status_label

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

    // Map priority text to priority_id and priority_label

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

    // Map category to itilcategory (default to "Uncategorized" if not found)

    const categoryLabel =
      ticket.category || ticket.incident_type || "Uncategorized";

    // Default itilcategory_id to 12 (General IT) if category doesn't match known categories

    const itilcategoryId = 12; // General IT as default

    // Map requester info

    const requesterLabel =
      ticket.requester_name || ticket.requester_email || "Unknown";

    return {
      // Preserve original ticket data

      ...ticket,

      // Map core fields

      id: ticket.id,

      name: ticket.title || ticket.name || `Solman Ticket #${ticket.id}`,

      content: ticket.description || ticket.content || ticket.title || "",

      // Status mapping

      status_id: statusInfo.id,

      status_label: statusInfo.label,

      // Request type (Solman tickets are GLPI)

      requesttypes_id: 8,

      requesttypes_label: "GLPI Website",

      // Urgency (default to Medium)

      urgency_id: 3,

      urgency_label: "Medium",

      // Impact (default to Medium)

      impact_id: 3,

      impact_label: "Medium",

      // Priority mapping

      priority_id: priorityInfo.id,

      priority_label: priorityInfo.label,

      // Category mapping

      itilcategory_id: itilcategoryId,

      itilcategory_label: categoryLabel,

      // Requester mapping

      _users_requester_id: null, // Solman doesn't have GLPI user ID

      _users_requester_label: requesterLabel,

      // Group assignment

      _groups_assign_id: ticket.group_assigned_id || null,

      _groups_assign_label: null, // Will be populated if needed

      // Type (default to Incident)

      type_id: 1,

      type_label: "Incident",

      // Timestamps

      created_at: ticket.created_at || new Date().toISOString(),

      updated_at:
        ticket.updated_at || ticket.created_at || new Date().toISOString(),

      // Assignment

      _users_id_assign: ticket.assigned_to || null,

      // Users object for requester (for compatibility)

      users:
        ticket.requester_name || ticket.requester_email
          ? {
              full_name: ticket.requester_name || ticket.requester_email,

              email: ticket.requester_email || null,
            }
          : null,

      // Source identifier for filtering

      _source: "solman",

      _is_solman: true, // Additional flag for easy identification
    };
  };

  // Handle ticket click - navigate to full page detail view
  const handleTicketClick = (ticket) => {
    router.push(`/dashboard/tickets/${ticket.id}`);
  };

  // Handle reassign button click

  const handleReassignClick = (e, ticket) => {
    e.stopPropagation(); // Prevent ticket click

    setTicketToReassign(ticket);

    setReassignModalOpen(true);
  };

  // Handle successful reassignment

  const handleReassignSuccess = async (responseData) => {
    const ticketId = ticketToReassign?.id;

    const assignedToUserId =
      responseData?.assigned_to || responseData?.to_user_id;

    // Fetch member name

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

    // Show success message with member name - message stays visible until dismissed

    if (ticketId && assignedToUserId) {
      setReassignSuccessMessage(
        `Ticket #${ticketId} has been reassigned to ${memberName}`
      );
    } else if (ticketId) {
      setReassignSuccessMessage(
        `Ticket #${ticketId} has been reassigned successfully`
      );
    } else {
      setReassignSuccessMessage("Ticket reassigned successfully");
    }

    // Update reassignmentMap immediately for this ticket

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

    // Refresh tickets (force refresh even if already loaded)

    // This will also trigger SLA tracking refresh via fetchTickets

    fetchTickets(true);

    setReassignModalOpen(false);

    setTicketToReassign(null);
  };

  // Check if user is admin

  const isAdmin = useMemo(() => {
    if (!user) return false;

    const role = user.role?.toLowerCase() || "";

    return role === "admin" || role === "super admin" || role === "super_admin";
  }, [userRole]); // Use userRole instead of user object

  // Calculate admin and support employee counts from teamMembers

  const agentCounts = useMemo(() => {
    const adminCount = teamMembers.filter(
      (m) => m.role?.toLowerCase() === "admin"
    ).length;

    const supportCount = teamMembers.filter(
      (m) => m.role?.toLowerCase() === "support employee"
    ).length;

    return { adminCount, supportCount };
  }, [teamMembers]);

  // Render different content based on active tab

  const renderContent = () => {
    switch (activeTab) {
      case "dashboard":
        if (loading && tickets.length === 0) {
          return <DashboardLoading />;
        }

        return (
          <div className="space-y-4">
            {/* Header with Time Filter - OPTIMIZED: Reduced vertical spacing */}

            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            >
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-100">
                  Welcome, {user?.full_name || "User"}
                </h1>
                <p className="text-slate-400 text-sm mt-1">
                  Manage your ticketing system
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                <Select value={timeRange} onValueChange={setTimeRange}>
                  <SelectTrigger className="w-full sm:w-[180px] bg-slate-800/50 border-slate-700/50 text-slate-100 hover:bg-slate-800/70">
                    <SelectValue placeholder="Select time range" />
                  </SelectTrigger>

                  <SelectContent className="bg-slate-800 border-slate-700">
                    <SelectItem
                      value="all"
                      className="text-slate-100 hover:bg-slate-700"
                    >
                      All Time
                    </SelectItem>
                    <SelectItem
                      value="24h"
                      className="text-slate-100 hover:bg-slate-700"
                    >
                      Last 24 hours
                    </SelectItem>
                    <SelectItem
                      value="7days"
                      className="text-slate-100 hover:bg-slate-700"
                    >
                      Last 7 days
                    </SelectItem>
                    <SelectItem
                      value="30days"
                      className="text-slate-100 hover:bg-slate-700"
                    >
                      Last 30 days
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </motion.div>

            {/* Enhanced Stats Overview - OPTIMIZED: Reduced spacing between sections */}

            <div className="space-y-4">
              {/* Primary Metrics Row - OPTIMIZED: Improved grid with 5 columns on xl screens, reduced gap */}

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
                <StatCard
                  title="Total Tickets"
                  value={stats.totalTickets}
                  color="text-slate-300"
                  icon={Ticket}
                  total={stats.totalTickets}
                  subtitle={`${
                    timeRange === "24h"
                      ? "Last 24 hours"
                      : timeRange === "7days"
                      ? "Last 7 days"
                      : timeRange === "30days"
                      ? "Last 30 days"
                      : "All time"
                  }`}
                  priority="highlight"
                  metadata={
                    stats.ticketsToday > 0
                      ? `${stats.ticketsToday} created today`
                      : "No tickets today"
                  }
                />

                <StatCard
                  title="Active Tickets"
                  value={stats.activeTickets}
                  color="text-amber-400"
                  icon={Activity}
                  total={stats.totalTickets}
                  subtitle="Requiring attention"
                  metadata={`${stats.NewTickets} new, ${stats.PendingTickets} pending`}
                  badge={
                    stats.highPriorityTickets > 0
                      ? `${stats.highPriorityTickets} high priority`
                      : undefined
                  }
                  primaryMetric={true}
                />

                <StatCard
                  title="In Progress"
                  value={stats.assignedTickets + stats.plannedTickets}
                  color="text-blue-400"
                  icon={Zap}
                  total={stats.totalTickets}
                  subtitle="Being worked on"
                  metadata={`${stats.assignedTickets} assigned, ${stats.plannedTickets} planned`}
                  primaryMetric={true}
                />

                <StatCard
                  title="Resolution Rate"
                  value={`${stats.resolutionRate}%`}
                  color="text-emerald-400"
                  icon={Target}
                  subtitle={`${stats.completedTickets} completed`}
                  metadata={
                    stats.avgResolutionTime > 0
                      ? `Avg resolution: ${parseFloat(
                          stats.avgResolutionTime
                        ).toFixed(1)}h`
                      : "No resolved tickets"
                  }
                  showProgress={false}
                  primaryMetric={true}
                />
              </div>

              {/* Detailed Status Breakdown */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base sm:text-lg font-semibold text-slate-100 flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-slate-300" />
                    Status Breakdown
                  </h3>

                  {stats.avgTicketAge > 0 && (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/50 border border-slate-700/50">
                      <Timer className="w-4 h-4 text-slate-400" />
                      <span className="text-slate-300 text-sm font-medium">
                        Avg age: {parseFloat(stats.avgTicketAge).toFixed(1)}h
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                  <StatCard
                    title="New Tickets"
                    value={stats.NewTickets}
                    color="text-sky-400"
                    icon={AlertCircle}
                    total={stats.totalTickets}
                    subtitle="Awaiting assignment"
                    metadata={
                      stats.veryHighPriority > 0 || stats.highPriority > 0
                        ? `${
                            stats.veryHighPriority + stats.highPriority
                          } high priority`
                        : "All normal priority"
                    }
                    badge={stats.NewTickets > 0 ? "Urgent" : undefined}
                  />

                  <StatCard
                    title="Pending"
                    value={stats.PendingTickets}
                    color="text-amber-400"
                    icon={Clock}
                    total={stats.totalTickets}
                    subtitle="Awaiting response"
                    metadata={
                      stats.avgTicketAge > 0
                        ? `Avg wait: ${parseFloat(stats.avgTicketAge).toFixed(
                            1
                          )}h`
                        : "No pending tickets"
                    }
                  />

                  <StatCard
                    title="Assigned"
                    icon={Users}
                    color="text-emerald-400"
                    value={stats.assignedTickets}
                    total={stats.totalTickets}
                    subtitle="In active work"
                    metadata={
                      stats.assignedTickets > 0
                        ? "Team members working"
                        : "No assigned tickets"
                    }
                  />

                  <StatCard
                    title="Planned"
                    icon={Calendar}
                    color="text-blue-400"
                    value={stats.plannedTickets}
                    total={stats.totalTickets}
                    subtitle="Scheduled"
                    metadata={
                      stats.plannedTickets > 0
                        ? "Scheduled for future"
                        : "No planned tickets"
                    }
                  />

                  <StatCard
                    title="Resolved"
                    value={stats.ResolvedTickets}
                    color="text-emerald-400"
                    icon={CheckCircle2}
                    total={stats.totalTickets}
                    subtitle="Successfully solved"
                    metadata={
                      stats.completedTickets > 0
                        ? `${(
                            (stats.ResolvedTickets / stats.completedTickets) *
                            100
                          ).toFixed(0)}% of completed`
                        : "No resolved tickets"
                    }
                  />

                  <StatCard
                    title="Closed"
                    value={stats.ClosedTickets}
                    color="text-slate-400"
                    icon={FileText}
                    total={stats.totalTickets}
                    subtitle="Finalized"
                    metadata={
                      stats.ClosedTickets > 0
                        ? "No further action"
                        : "No closed tickets"
                    }
                  />
                </div>
              </div>

              {/* Priority Breakdown */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base sm:text-lg font-semibold text-slate-100 flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-slate-300" />
                    Priority Breakdown
                  </h3>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <StatCard
                    title="Very High"
                    value={stats.veryHighPriority}
                    color="text-red-400"
                    icon={AlertCircle}
                    total={stats.totalTickets}
                    subtitle="Critical issues"
                    metadata={
                      stats.veryHighPriority > 0
                        ? "Immediate attention"
                        : "No critical tickets"
                    }
                    showProgress={true}
                  />

                  <StatCard
                    title="High"
                    value={stats.highPriority}
                    color="text-orange-400"
                    icon={CircleDot}
                    total={stats.totalTickets}
                    subtitle="Important issues"
                    metadata={
                      stats.highPriority > 0
                        ? "Needs attention"
                        : "No high priority"
                    }
                    showProgress={true}
                  />

                  <StatCard
                    title="Medium"
                    value={stats.mediumPriority}
                    color="text-amber-400"
                    icon={CircleDot}
                    total={stats.totalTickets}
                    subtitle="Standard priority"
                    metadata={
                      stats.mediumPriority > 0
                        ? "Normal workflow"
                        : "No medium priority"
                    }
                    showProgress={true}
                  />

                  <StatCard
                    title="Low"
                    value={stats.lowPriority}
                    color="text-emerald-400"
                    icon={CircleDot}
                    total={stats.totalTickets}
                    subtitle="Low priority"
                    metadata={
                      stats.lowPriority > 0
                        ? "Can be deferred"
                        : "No low priority"
                    }
                    showProgress={true}
                  />
                </div>
              </div>
            </div>

            {/* Charts Section - OPTIMIZED: Reduced gaps and spacing */}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4">
              {/* Left Sidebar */}

              <div className="space-y-3 sm:space-y-4 order-2 lg:order-1">
                <QuickActions />

                <RecentActivity />
              </div>

              {/* Main Charts Area - OPTIMIZED: Reduced padding and gaps */}

              <div className="lg:col-span-2 grid grid-cols-1 gap-3 sm:gap-4 order-1 lg:order-2">
                {/* Charts Section with separate time filter */}

                <div className="grid grid-cols-1 gap-3 sm:gap-4">
                  {/* Chart Time Range Filter */}

                  <div className="flex items-center justify-end">
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor="chartTimeRange"
                        className="text-sm text-slate-300 font-medium"
                      >
                        Chart Period:
                      </label>

                      <Select
                        value={chartTimeRange}
                        onValueChange={setChartTimeRange}
                      >
                        <SelectTrigger className="w-full sm:w-[180px] bg-slate-800/50 border-slate-700/50 text-slate-100 hover:bg-slate-800/70">
                          <SelectValue placeholder="Chart period" />
                        </SelectTrigger>

                        <SelectContent className="bg-slate-800 border-slate-700">
                          <SelectItem
                            value="all"
                            className="text-slate-100 hover:bg-slate-700"
                          >
                            All Time
                          </SelectItem>
                          <SelectItem
                            value="24h"
                            className="text-slate-100 hover:bg-slate-700"
                          >
                            Last 24 hours
                          </SelectItem>
                          <SelectItem
                            value="7days"
                            className="text-slate-100 hover:bg-slate-700"
                          >
                            Last 7 days
                          </SelectItem>
                          <SelectItem
                            value="30days"
                            className="text-slate-100 hover:bg-slate-700"
                          >
                            Last 30 days
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="backdrop-blur-xl bg-slate-800/40 border border-slate-700/30 rounded-2xl shadow-xl p-4 sm:p-6">
                    <h3 className="text-base sm:text-lg font-semibold text-slate-100 mb-4">
                      Tickets Over Time
                    </h3>

                    <div className="h-40 sm:h-52">
                      <Line
                        data={lineChartData}
                        options={{
                          ...lineChartOptions,
                          plugins: {
                            ...lineChartOptions.plugins,
                            legend: {
                              ...lineChartOptions.plugins.legend,
                              labels: {
                                color: "#cbd5e1",
                              },
                            },
                            tooltip: {
                              ...lineChartOptions.plugins.tooltip,
                              backgroundColor: "rgba(15, 23, 42, 0.9)",
                              titleColor: "#e2e8f0",
                              bodyColor: "#cbd5e1",
                              borderColor: "rgba(100, 116, 139, 0.5)",
                              borderWidth: 1,
                            },
                          },
                          scales: {
                            ...lineChartOptions.scales,
                            x: {
                              ...lineChartOptions.scales.x,
                              ticks: {
                                color: "#94a3b8",
                              },
                              grid: {
                                color: "rgba(100, 116, 139, 0.2)",
                              },
                              title: {
                                ...lineChartOptions.scales.x.title,
                                color: "#cbd5e1",
                                text:
                                  chartTimeRange === "24h"
                                    ? "Hour"
                                    : chartTimeRange === "all"
                                    ? "Month"
                                    : "Date",
                              },
                            },
                            y: {
                              ...lineChartOptions.scales.y,
                              ticks: {
                                color: "#94a3b8",
                              },
                              grid: {
                                color: "rgba(100, 116, 139, 0.2)",
                              },
                              title: {
                                ...lineChartOptions.scales.y.title,
                                color: "#cbd5e1",
                              },
                            },
                          },
                          maintainAspectRatio: false,
                        }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="backdrop-blur-xl bg-slate-800/40 border border-slate-700/30 rounded-2xl shadow-xl p-4 sm:p-6">
                      <h3 className="text-base sm:text-lg font-semibold text-slate-100 mb-4">
                        Tickets by Status
                      </h3>

                      <div className="h-40 sm:h-52">
                        <Doughnut
                          data={doughnutChartData}
                          options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                              legend: {
                                position: "bottom",
                                display: true,
                                labels: {
                                  color: "#cbd5e1",
                                  padding: 12,
                                  font: {
                                    size: 12,
                                  },
                                },
                              },
                              tooltip: {
                                backgroundColor: "rgba(15, 23, 42, 0.9)",
                                titleColor: "#e2e8f0",
                                bodyColor: "#cbd5e1",
                                borderColor: "rgba(100, 116, 139, 0.5)",
                                borderWidth: 1,
                                callbacks: {
                                  label: function (context) {
                                    const label = context.label || "";
                                    const value = Math.round(
                                      context.parsed || 0
                                    );
                                    const total = context.dataset.data.reduce(
                                      (a, b) => a + b,
                                      0
                                    );
                                    const percentage =
                                      total > 0
                                        ? ((value / total) * 100).toFixed(0)
                                        : 0;
                                    return `${label}: ${value} (${percentage}%)`;
                                  },
                                },
                              },
                            },
                          }}
                        />
                      </div>
                    </div>

                    <div className="backdrop-blur-xl bg-slate-800/40 border border-slate-700/30 rounded-2xl shadow-xl p-4 sm:p-6">
                      <h3 className="text-base sm:text-lg font-semibold text-slate-100 mb-4">
                        Top Recurring Issues
                      </h3>

                      <div className="h-40 sm:h-52">
                        <Bar
                          data={barChartData}
                          options={{
                            ...barChartOptions,
                            plugins: {
                              ...barChartOptions.plugins,
                              tooltip: {
                                ...barChartOptions.plugins.tooltip,
                                backgroundColor: "rgba(15, 23, 42, 0.9)",
                                titleColor: "#e2e8f0",
                                bodyColor: "#cbd5e1",
                                borderColor: "rgba(100, 116, 139, 0.5)",
                                borderWidth: 1,
                              },
                            },
                            scales: {
                              ...barChartOptions.scales,
                              x: {
                                ...barChartOptions.scales?.x,
                                ticks: {
                                  color: "#94a3b8",
                                },
                                grid: {
                                  color: "rgba(100, 116, 139, 0.2)",
                                },
                              },
                              y: {
                                ...barChartOptions.scales?.y,
                                ticks: {
                                  color: "#94a3b8",
                                },
                                grid: {
                                  color: "rgba(100, 116, 139, 0.2)",
                                },
                                title: {
                                  ...barChartOptions.scales?.y?.title,
                                  color: "#cbd5e1",
                                },
                              },
                            },
                            maintainAspectRatio: false,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

        break;

      case "tickets":
        return (
          <>
            {/* Total Ticket Count Display */}
            <div className="mb-6 p-5 backdrop-blur-xl bg-slate-800/40 border border-slate-700/30 rounded-2xl shadow-xl">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex flex-row items-center gap-3">
                    <p className="text-xl sm:text-2xl text-slate-300 font-medium">
                      Total Tickets:
                    </p>
                    <p className="text-xl sm:text-2xl text-slate-100 font-bold">
                      {displayTickets.length}
                    </p>
                  </div>
                  <p className="text-sm text-slate-400 mt-1.5">
                    {displayTickets.length === filteredTickets.length
                      ? "Showing all tickets"
                      : `Filtered from ${filteredTickets.length} tickets`}
                  </p>
                </div>

                <div className="text-right">
                  {filterSource !== "all" ||
                  filterStatus !== "all" ||
                  filterGroup !== "all" ||
                  searchTerm ? (
                    <div className="space-y-2">
                      <p className="text-xs text-slate-400 font-medium">
                        Active Filters:
                      </p>
                      <div className="flex flex-wrap gap-1.5 justify-end">
                        {filterSource !== "all" && (
                          <Badge
                            variant="outline"
                            className="bg-slate-700/50 border-slate-600/50 text-slate-200 text-xs"
                          >
                            Source: {filterSource}
                          </Badge>
                        )}
                        {filterStatus !== "all" && (
                          <Badge
                            variant="outline"
                            className="bg-slate-700/50 border-slate-600/50 text-slate-200 text-xs"
                          >
                            Status: {filterStatus}
                          </Badge>
                        )}
                        {filterGroup !== "all" && (
                          <Badge
                            variant="outline"
                            className="bg-slate-700/50 border-slate-600/50 text-slate-200 text-xs"
                          >
                            Group:{" "}
                            {groups.find(
                              (g) => g.group_id === Number(filterGroup)
                            )?.group_label || filterGroup}
                          </Badge>
                        )}
                        {searchTerm && (
                          <Badge
                            variant="outline"
                            className="bg-slate-700/50 border-slate-600/50 text-slate-200 text-xs"
                          >
                            Search: "{searchTerm}"
                          </Badge>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">No filters applied</p>
                  )}
                </div>
              </div>
            </div>

            {/* Filters Section */}
            <div className="mb-6 space-y-4">
              {/* Source Filter Buttons */}
              <div className="flex flex-wrap gap-2 sm:gap-3 items-center">
                <span className="text-sm font-medium text-slate-300">
                  Source:
                </span>
                {["all", "glpi", "email", "chat", "solman"].map((source) => (
                  <Button
                    key={source}
                    onClick={() => setFilterSource(source)}
                    variant={filterSource === source ? "default" : "outline"}
                    className={`${
                      filterSource === source
                        ? "bg-slate-700 hover:bg-slate-600 text-white border-slate-600"
                        : "bg-slate-800/50 border-slate-700/50 text-slate-300 hover:bg-slate-700/50"
                    } transition-all duration-200`}
                  >
                    {source.charAt(0).toUpperCase() + source.slice(1)}
                  </Button>
                ))}
              </div>

              {/* Search, Status, and Group Filters */}
              <div className="flex flex-wrap gap-3 items-center">
                <Input
                  type="text"
                  placeholder="Search tickets..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="flex-1 min-w-[200px] bg-slate-800/50 border-slate-700/50 text-slate-100 placeholder:text-slate-500 focus:border-slate-600 focus:ring-slate-600"
                />

                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="w-full sm:w-[180px] bg-slate-800/50 border-slate-700/50 text-slate-100 hover:bg-slate-800/70">
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    <SelectItem
                      value="all"
                      className="text-slate-100 hover:bg-slate-700"
                    >
                      All Status
                    </SelectItem>
                    <SelectItem
                      value="new"
                      className="text-slate-100 hover:bg-slate-700"
                    >
                      New
                    </SelectItem>
                    <SelectItem
                      value="processing"
                      className="text-slate-100 hover:bg-slate-700"
                    >
                      Processing
                    </SelectItem>
                    <SelectItem
                      value="pending"
                      className="text-slate-100 hover:bg-slate-700"
                    >
                      Pending
                    </SelectItem>
                    <SelectItem
                      value="solved"
                      className="text-slate-100 hover:bg-slate-700"
                    >
                      Solved
                    </SelectItem>
                    <SelectItem
                      value="closed"
                      className="text-slate-100 hover:bg-slate-700"
                    >
                      Closed
                    </SelectItem>
                  </SelectContent>
                </Select>

                <Select value={filterGroup} onValueChange={setFilterGroup}>
                  <SelectTrigger className="w-full sm:w-[180px] bg-slate-800/50 border-slate-700/50 text-slate-100 hover:bg-slate-800/70">
                    <SelectValue placeholder="Filter by group" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    <SelectItem
                      value="all"
                      className="text-slate-100 hover:bg-slate-700"
                    >
                      All Groups
                    </SelectItem>
                    {groups.map((group) => (
                      <SelectItem
                        key={group.group_id}
                        value={group.group_id.toString()}
                        className="text-slate-100 hover:bg-slate-700"
                      >
                        {group.group_label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
                className="mb-4 p-4 backdrop-blur-xl bg-emerald-500/20 border border-emerald-500/30 rounded-xl flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                  <p className="text-emerald-300 font-medium">
                    {reassignSuccessMessage}
                  </p>
                </div>
                <button
                  onClick={() => setReassignSuccessMessage(null)}
                  className="text-emerald-400 hover:text-emerald-300 transition-colors"
                  title="Dismiss"
                >
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            )}

            {/* No Tickets Message */}
            {!loading && displayTickets.length === 0 && (
              <div className="text-center py-16 backdrop-blur-xl bg-slate-800/40 border border-slate-700/30 rounded-2xl">
                <p className="text-slate-300 text-lg font-medium">
                  No tickets found
                </p>
                <p className="text-sm text-slate-400 mt-2">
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

            {/* Desktop Table View - Dark Theme */}
            <div className="hidden md:block w-full">
              <div className="backdrop-blur-xl bg-slate-800/40 border border-slate-700/30 rounded-2xl shadow-xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="border-slate-700/50 hover:bg-slate-800/50">
                      {[
                        "ID",
                        "Name",
                        "Status",
                        "Priority",
                        "Category",
                        "Requester",
                      ].map((h) => (
                        <TableHead
                          key={h}
                          className="font-semibold text-slate-200"
                        >
                          {h}
                        </TableHead>
                      ))}
                      {isAdmin && (
                        <TableHead className="font-semibold text-slate-200">
                          Actions
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>

                  <TableBody className="text-sm">
                    {displayTickets.map((t) => (
                      <TableRow
                        key={t.id}
                        onClick={() => handleTicketClick(t)}
                        className="cursor-pointer border-slate-700/30 hover:bg-slate-800/60 transition-colors"
                      >
                        {/* ID */}
                        <TableCell className="font-medium text-slate-200">
                          #{t.id}
                        </TableCell>

                        {/* Name */}
                        <TableCell className="max-w-[260px] truncate text-slate-300">
                          {t.name}
                        </TableCell>

                        {/* Status Label Badge */}
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              t.status_label === "New"
                                ? "bg-blue-500/20 text-blue-300 border-blue-500/30"
                                : t.status_label === "Processing (assigned)" ||
                                  t.status_label === "Processing (planned)"
                                ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                                : t.status_label === "Solved"
                                ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                                : t.status_label === "Closed"
                                ? "bg-slate-600/50 text-slate-300 border-slate-500/30"
                                : "bg-slate-700/50 text-slate-300 border-slate-600/30"
                            }
                          >
                            {t.status_label}
                          </Badge>
                        </TableCell>

                        {/* Priority Badge */}
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              t.priority_label === "Very High"
                                ? "bg-red-500/20 text-red-300 border-red-500/30"
                                : t.priority_label === "High"
                                ? "bg-orange-500/20 text-orange-300 border-orange-500/30"
                                : t.priority_label === "Medium"
                                ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                                : t.priority_label === "Low"
                                ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                                : "bg-slate-600/50 text-slate-400 border-slate-500/30"
                            }
                          >
                            {t.priority_label}
                          </Badge>
                        </TableCell>

                        {/* Category */}
                        <TableCell>
                          <Badge
                            variant="outline"
                            className="bg-purple-500/20 text-purple-300 border-purple-500/30"
                          >
                            {t.itilcategory_label}
                          </Badge>
                        </TableCell>

                        {/* Requester */}
                        <TableCell className="text-slate-300">
                          {t.users?.full_name}
                        </TableCell>

                        {/* Actions - Reassign (Admin only, only if response SLA breached, not solved/closed, and not already reassigned) */}

                        <TableCell>
                          {isAdmin && t._users_id_assign && (
                            <>
                              {reassignmentMap[t.id] ? (
                                <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/30 flex items-center gap-1 w-fit">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Reassigned to{" "}
                                  {reassignmentMap[t.id].to_user_name ||
                                    "team member"}
                                </Badge>
                              ) : (
                                t.status_id !== 5 &&
                                t.status_id !== 6 &&
                                isResponseSlaBreached(t) && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={(e) => handleReassignClick(e, t)}
                                    className="h-auto py-1.5 px-3 text-xs bg-red-500/20 text-red-300 border-red-500/30 hover:bg-red-500/30"
                                    title="Reassign ticket (Response SLA breached)"
                                  >
                                    <Users className="w-3 h-3 mr-1" />
                                    Reassign
                                  </Button>
                                )
                              )}
                            </>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Mobile Card View - Dark Theme */}
            <div className="md:hidden space-y-4">
              {displayTickets.map((t) => (
                <div
                  key={t.id}
                  onClick={() => handleTicketClick(t)}
                  className="cursor-pointer backdrop-blur-xl bg-slate-800/40 border border-slate-700/30 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-[1.02]"
                >
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex-1 min-w-0">
                        <div className="text-xs text-slate-400 mb-1">
                          #{t.id}
                        </div>
                        <div className="font-medium text-slate-100 text-sm mb-2 line-clamp-2">
                          {t.name}
                        </div>
                      </div>

                      <Badge
                        variant="outline"
                        className={
                          t.status_label === "New"
                            ? "bg-blue-500/20 text-blue-300 border-blue-500/30"
                            : t.status_label === "Processing (assigned)" ||
                              t.status_label === "Processing (planned)"
                            ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                            : t.status_label === "Solved"
                            ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                            : t.status_label === "Closed"
                            ? "bg-slate-600/50 text-slate-300 border-slate-500/30"
                            : "bg-slate-700/50 text-slate-300 border-slate-600/30"
                        }
                      >
                        {t.status_label}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Badge
                        variant="outline"
                        className={
                          t.priority_label === "Very High"
                            ? "bg-red-500/20 text-red-300 border-red-500/30"
                            : t.priority_label === "High"
                            ? "bg-orange-500/20 text-orange-300 border-orange-500/30"
                            : t.priority_label === "Medium"
                            ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                            : t.priority_label === "Low"
                            ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                            : "bg-slate-600/50 text-slate-400 border-slate-500/30"
                        }
                      >
                        {t.priority_label}
                      </Badge>

                      <Badge
                        variant="outline"
                        className="bg-purple-500/20 text-purple-300 border-purple-500/30"
                      >
                        {t.itilcategory_label}
                      </Badge>

                      {t.users?.full_name && (
                        <Badge
                          variant="outline"
                          className="bg-slate-700/50 text-slate-300 border-slate-600/30"
                        >
                          {t.users.full_name}
                        </Badge>
                      )}
                    </div>

                    {/* Reassign button (Admin only, mobile view) */}
                    {isAdmin && t._users_id_assign && (
                      <>
                        {reassignmentMap[t.id] ? (
                          <Badge className="mt-3 w-full justify-center bg-emerald-500/20 text-emerald-300 border-emerald-500/30 flex items-center gap-2 py-2">
                            <CheckCircle2 className="w-3 h-3" />
                            Reassigned to{" "}
                            {reassignmentMap[t.id].to_user_name ||
                              "team member"}
                          </Badge>
                        ) : (
                          t.status_id !== 5 &&
                          t.status_id !== 6 &&
                          isResponseSlaBreached(t) && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleReassignClick(e, t);
                              }}
                              className="mt-3 w-full bg-red-500/20 text-red-300 border-red-500/30 hover:bg-red-500/30"
                            >
                              <Users className="w-3 h-3 mr-2" />
                              Reassign Ticket
                            </Button>
                          )
                        )}
                      </>
                    )}
                  </div>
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
          </>
        );

        break;

      case "teams":
        return (
          <div className="space-y-6">
            {/* Header */}
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            >
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-100">
                  Teams & Agents
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  View and manage all agents across all groups
                </p>
              </div>

              <div className="flex items-center gap-3">
                <label
                  htmlFor="agentGroupFilter"
                  className="text-sm font-medium text-slate-300"
                >
                  Filter by Group:
                </label>

                <Select
                  value={filterAgentGroup}
                  onValueChange={setFilterAgentGroup}
                >
                  <SelectTrigger className="w-full sm:w-[200px] bg-slate-800/50 border-slate-700/50 text-slate-100 hover:bg-slate-800/70">
                    <SelectValue placeholder="Filter by group" />
                  </SelectTrigger>

                  <SelectContent className="bg-slate-800 border-slate-700">
                    <SelectItem
                      value="all"
                      className="text-slate-100 hover:bg-slate-700"
                    >
                      All Groups
                    </SelectItem>
                    {groups.map((group) => (
                      <SelectItem
                        key={group.group_id}
                        value={group.group_id.toString()}
                        className="text-slate-100 hover:bg-slate-700"
                      >
                        {group.group_label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </motion.div>

            {/* Admin Details Card */}
            {user && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="backdrop-blur-xl bg-slate-800/40 border border-slate-700/30 rounded-2xl shadow-xl p-5 sm:p-6"
              >
                <div className="flex items-center gap-4 mb-4">
                  <div className="relative">
                    <div className="absolute inset-0 bg-slate-600 rounded-full blur opacity-50"></div>
                    <div className="relative w-14 h-14 bg-slate-700 border border-slate-600/50 rounded-full flex items-center justify-center shadow-lg">
                      <span className="text-slate-100 font-bold text-lg">
                        {user.full_name?.charAt(0) || "A"}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1">
                    <h3 className="text-base sm:text-lg font-bold text-slate-100">
                      {user.full_name || "Admin User"}
                    </h3>
                    <p className="text-sm text-slate-400">Administrator</p>
                  </div>

                  <Badge
                    variant="outline"
                    className="bg-slate-700/50 border-slate-600/50 text-slate-200"
                  >
                    You
                  </Badge>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-700/50">
                  <div>
                    <p className="text-xs text-slate-400 mb-1">Email</p>
                    <p className="text-sm font-medium text-slate-200 truncate">
                      {user.email || "N/A"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400 mb-1">Username</p>
                    <p className="text-sm font-medium text-slate-200 truncate">
                      {user.username || "N/A"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400 mb-1">GLPI ID</p>
                    <p className="text-sm font-medium text-slate-200">
                      {user.glpi_id || "N/A"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400 mb-1">Role</p>
                    <p className="text-sm font-medium text-slate-200 capitalize">
                      {user.role || "N/A"}
                    </p>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Team Members Table */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="backdrop-blur-xl bg-slate-800/40 border border-slate-700/30 rounded-2xl shadow-xl overflow-hidden"
            >
              <div className="p-5 border-b border-slate-700/50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <h2 className="text-base sm:text-lg font-semibold text-slate-100">
                      {filterAgentGroup === "all" ? "All Agents" : "Agents"}
                      {teamMembers.length > 0 && (
                        <span className="ml-2 text-sm text-slate-400 font-normal">
                          ({teamMembers.length}{" "}
                          {teamMembers.length === 1 ? "agent" : "agents"})
                        </span>
                      )}
                    </h2>

                    {teamMembers.length > 0 && (
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className="bg-blue-500/20 text-blue-300 border-blue-500/30"
                        >
                          {agentCounts.adminCount} Admin
                          {agentCounts.adminCount !== 1 ? "s" : ""}
                        </Badge>

                        <Badge
                          variant="outline"
                          className="bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                        >
                          {agentCounts.supportCount} Support
                        </Badge>
                      </div>
                    )}
                  </div>

                  {filterAgentGroup !== "all" && (
                    <Badge
                      variant="outline"
                      className="bg-purple-500/20 text-purple-300 border-purple-500/30"
                    >
                      {groups.find(
                        (g) => g.group_id === Number(filterAgentGroup)
                      )?.group_label || "Unknown Group"}
                    </Badge>
                  )}
                </div>
              </div>

              {loadingTeam ? (
                <div className="p-12 text-center">
                  <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-slate-400"></div>
                  <p className="text-sm text-slate-400 mt-3">
                    Loading team members...
                  </p>
                </div>
              ) : teamMembers.length === 0 ? (
                <div className="p-12 text-center">
                  <Users className="w-16 h-16 text-slate-600 mx-auto mb-4" />
                  <p className="text-base text-slate-400">
                    {filterAgentGroup === "all"
                      ? "No agents found."
                      : `No agents found in the selected group.`}
                  </p>
                </div>
              ) : (
                <>
                  {/* Desktop Table View */}
                  <div className="hidden md:block overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-slate-700/50">
                          <TableHead className="font-semibold text-slate-200 uppercase">
                            Name
                          </TableHead>
                          <TableHead className="font-semibold text-slate-200 uppercase">
                            Email
                          </TableHead>
                          <TableHead className="font-semibold text-slate-200 uppercase">
                            Username
                          </TableHead>
                          <TableHead className="font-semibold text-slate-200 uppercase">
                            Group
                          </TableHead>
                          <TableHead className="font-semibold text-slate-200 uppercase">
                            Role
                          </TableHead>

                          <TableHead className="font-semibold text-slate-200 uppercase">
                            GLPI ID
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody className="bg-slate-800/50">
                        {teamMembers.map((member) => {
                          const isAdmin =
                            member.role?.toLowerCase() === "admin";

                          return (
                            <TableRow
                              key={member.user_id}
                              className={`border-slate-700/30 hover:bg-slate-800/60 transition-colors ${
                                isAdmin ? "bg-slate-800/40" : ""
                              }`}
                            >
                              <TableCell className="whitespace-nowrap">
                                <div className="flex items-center gap-3">
                                  <div className="w-8 h-8 bg-slate-700 border border-slate-600/50 rounded-full flex items-center justify-center">
                                    <span className="text-slate-200 font-semibold text-xs">
                                      {member.full_name?.charAt(0) || "U"}
                                    </span>
                                  </div>
                                  <span className="text-sm font-medium text-slate-200">
                                    {member.full_name || "N/A"}
                                  </span>
                                </div>
                              </TableCell>

                              <TableCell className="whitespace-nowrap">
                                <span className="text-sm text-slate-300">
                                  {member.email || "N/A"}
                                </span>
                              </TableCell>

                              <TableCell className="whitespace-nowrap">
                                <span className="text-sm text-slate-300">
                                  {member.username || "N/A"}
                                </span>
                              </TableCell>

                              <TableCell className="whitespace-nowrap">
                                <Badge
                                  variant="outline"
                                  className="bg-purple-500/20 text-purple-300 border-purple-500/30"
                                >
                                  {groups.find(
                                    (g) => g.group_id === member.group_id
                                  )?.group_label || "N/A"}
                                </Badge>
                              </TableCell>

                              <TableCell className="whitespace-nowrap">
                                <Badge
                                  variant="outline"
                                  className="bg-blue-500/20 text-blue-300 border-blue-500/30 capitalize"
                                >
                                  {member.role || "N/A"}
                                </Badge>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Mobile Card View */}
                  <div className="md:hidden divide-y divide-slate-700/30">
                    {teamMembers.map((member) => {
                      const isAdmin = member.role?.toLowerCase() === "admin";

                      return (
                        <div
                          key={member.user_id}
                          className={`p-4 hover:bg-slate-800/60 transition-colors border-l-4 ${
                            isAdmin
                              ? "bg-slate-800/40 border-blue-500/50"
                              : "border-transparent"
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 bg-slate-700 border border-slate-600/50 rounded-full flex items-center justify-center flex-shrink-0">
                              <span className="text-slate-200 font-semibold text-sm">
                                {member.full_name?.charAt(0) || "U"}
                              </span>
                            </div>

                            <div className="flex-1 min-w-0">
                              <h3 className="text-sm font-semibold text-slate-100 mb-1">
                                {member.full_name || "N/A"}
                              </h3>

                              <div className="space-y-1.5">
                                <p className="text-xs text-slate-400">
                                  <span className="font-medium">Email:</span>{" "}
                                  {member.email || "N/A"}
                                </p>

                                <p className="text-xs text-slate-400">
                                  <span className="font-medium">Username:</span>{" "}
                                  {member.username || "N/A"}
                                </p>

                                <div className="flex items-center gap-2 mt-2 flex-wrap">
                                  <Badge
                                    variant="outline"
                                    className="bg-purple-500/20 text-purple-300 border-purple-500/30"
                                  >
                                    {groups.find(
                                      (g) => g.group_id === member.group_id
                                    )?.group_label || "N/A"}
                                  </Badge>

                                  <Badge
                                    variant="outline"
                                    className="bg-blue-500/20 text-blue-300 border-blue-500/30 capitalize"
                                  >
                                    {member.role || "N/A"}
                                  </Badge>

                                  {member.glpi_id && (
                                    <span className="text-xs text-slate-500">
                                      GLPI: {member.glpi_id}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </motion.div>
          </div>
        );

        break;

      default:
        return (
          <div className="bg-white/80 backdrop-blur-xl rounded-2xl border border-white/20 shadow-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}
            </h3>

            <p className="text-gray-500">Content for {activeTab} section</p>
          </div>
        );
    }
  };

  // Subtle Dark Sidebar Button Component
  const SidebarButton = ({ tab, icon, label, isActive }) => (
    <motion.button
      whileHover={{ scale: 1.02, x: 4 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => {
        setActiveTab(tab);
        setSidebarOpen(false);
      }}
      className={`group relative w-full text-left flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all duration-300 overflow-hidden ${
        isActive
          ? "bg-slate-800 text-slate-100 shadow-lg border border-slate-700/50"
          : "text-slate-300 hover:bg-slate-800/50 hover:text-slate-100 border border-slate-800/50"
      }`}
    >
      {isActive && (
        <motion.div
          layoutId="activeTab"
          className="absolute inset-0 bg-slate-800/80 rounded-xl border border-slate-700/50"
          transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
        />
      )}
      <span className="relative z-10">{icon}</span>
      <span className="relative z-10">{label}</span>
      {isActive && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="absolute right-2 w-1.5 h-1.5 bg-slate-400 rounded-full"
        />
      )}
    </motion.button>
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
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 relative overflow-hidden">
      {/* Subtle animated background elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-slate-800/30 rounded-full mix-blend-multiply filter blur-3xl opacity-50 animate-blob"></div>
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-slate-800/20 rounded-full mix-blend-multiply filter blur-3xl opacity-40 animate-blob animation-delay-2000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-slate-700/20 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000"></div>
      </div>

      <Head>
        <title>SUPER Admin Dashboard - PowerGrid AI Ticketing</title>
        <meta
          name="description"
          content="Admin dashboard for PowerGrid AI Ticketing System"
        />
      </Head>

      {/* Subtle Glass Header */}
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-slate-900/80 border-b border-slate-800/50 shadow-xl">
        <div className="px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="p-2.5 rounded-xl bg-slate-800/50 hover:bg-slate-700/50 backdrop-blur-sm transition-all duration-300 hover:scale-105 active:scale-95 border border-slate-700/50"
                aria-label="Toggle menu"
              >
                {sidebarOpen ? (
                  <X className="w-5 h-5 text-slate-300" />
                ) : (
                  <svg
                    className="w-5 h-5 text-slate-300"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 6h16M4 12h16M4 18h16"
                    />
                  </svg>
                )}
              </button>

              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="absolute inset-0 bg-slate-700/50 rounded-xl blur opacity-50"></div>
                  <div className="relative p-2.5 bg-slate-800/80 border border-slate-700/50 rounded-xl shadow-lg">
                    <span className="text-slate-100 font-bold text-xl tracking-tight">
                      PG
                    </span>
                  </div>
                </div>
                <div>
                  <h1 className="text-slate-100 font-semibold text-lg sm:text-xl">
                    Super Admin
                  </h1>
                  <p className="text-slate-400 text-xs hidden sm:block">
                    Command Center
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-4">
              <div className="hidden lg:flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/10 backdrop-blur-sm border border-emerald-500/20">
                <div className="relative">
                  <span className="relative w-2 h-2 rounded-full bg-emerald-400 block"></span>
                </div>
                <span className="text-emerald-300/80 text-sm font-medium">
                  Systems Operational
                </span>
              </div>

              <NotificationBell userId={null} />

              <Button
                onClick={handleLogout}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 active:scale-95 border border-slate-700/50"
              >
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="flex relative">
        {/* Backdrop Overlay with blur */}
        <AnimatePresence>
          {sidebarOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
              onClick={() => setSidebarOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Subtle Dark Sidebar */}
        <AnimatePresence>
          {sidebarOpen && (
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{
                type: "spring",
                stiffness: 300,
                damping: 30,
              }}
              className="fixed left-0 top-0 z-50 w-72 h-screen backdrop-blur-2xl bg-slate-900/95 shadow-2xl overflow-y-auto border-r border-slate-800/50"
            >
              <div className="p-6 h-full flex flex-col">
                {/* Sidebar Header */}
                <div className="flex items-center justify-between mb-8">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="relative p-3 bg-slate-800/80 border border-slate-700/50 rounded-xl shadow-lg">
                        <span className="text-slate-100 font-bold text-lg">
                          PG
                        </span>
                      </div>
                    </div>
                    <div>
                      <p className="text-slate-100 font-semibold text-sm">
                        PowerGrid
                      </p>
                      <p className="text-slate-400 text-xs">Admin Portal</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setSidebarOpen(false)}
                    className="p-2 rounded-xl bg-slate-800/50 hover:bg-slate-700/50 backdrop-blur-sm transition-all duration-300 hover:scale-110 active:scale-95 border border-slate-700/50"
                    aria-label="Close menu"
                  >
                    <X className="w-5 h-5 text-slate-300" />
                  </button>
                </div>

                {/* Navigation */}
                <nav className="space-y-2 flex-1">
                  <SidebarButton
                    tab="dashboard"
                    icon={<LayoutDashboard size={20} />}
                    label="Dashboard"
                    isActive={activeTab === "dashboard"}
                  />

                  <SidebarButton
                    tab="tickets"
                    icon={<Tags size={20} />}
                    label="Tickets"
                    isActive={activeTab === "tickets"}
                  />

                  <SidebarButton
                    tab="teams"
                    icon={<Users size={20} />}
                    label="Teams & Agents"
                    isActive={activeTab === "teams"}
                  />

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      router.push("/kb");
                      setSidebarOpen(false);
                    }}
                    className={`w-full text-left flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all duration-300 ${
                      pathname === "/kb"
                        ? "bg-slate-800 text-slate-100 shadow-lg border border-slate-700/50"
                        : "text-slate-300 hover:bg-slate-800/50 hover:text-slate-100 border border-slate-800/50"
                    }`}
                  >
                    <BookCopy size={20} />
                    Knowledge Base
                  </motion.button>

                  <SidebarButton
                    tab="settings"
                    icon={<Settings size={20} />}
                    label="Settings"
                    isActive={activeTab === "settings"}
                  />
                </nav>

                {/* User Profile */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="mt-auto pt-6 border-t border-slate-800/50"
                >
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 hover:bg-slate-800/70 transition-all duration-300">
                    <div className="relative">
                      <div className="relative w-12 h-12 bg-slate-700 border border-slate-600/50 rounded-full flex items-center justify-center shadow-lg">
                        <span className="text-slate-100 font-semibold text-lg">
                          {user?.full_name?.charAt(0) || "U"}
                        </span>
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-slate-100 font-medium text-sm truncate">
                        {user?.full_name || "User"}
                      </p>
                      <p className="text-slate-400 text-xs">Super Admin</p>
                    </div>
                  </div>
                </motion.div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Main Content with Glassmorphism */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8 w-full min-w-0 relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className="relative"
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
