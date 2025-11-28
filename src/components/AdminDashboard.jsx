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
import { TicketDetailsTable } from "@/components/TicketDetailsTable";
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

export default function AdminDashboard({
  hideHeader = false,
  initialTab = null,
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Determine active tab from pathname or initialTab prop
  const getActiveTabFromPath = () => {
    if (initialTab) return initialTab;
    if (pathname?.includes("/tickets")) return "tickets";
    if (pathname?.includes("/team")) return "teams";
    if (pathname?.includes("/reports") || pathname?.includes("/analytics"))
      return "dashboard";
    if (pathname?.includes("/knowledge-base")) return "knowledge-base";
    return "dashboard";
  };

  const [activeTab, setActiveTab] = useState(getActiveTabFromPath());

  // Sync activeTab with pathname changes
  useEffect(() => {
    const tabFromPath = getActiveTabFromPath();
    if (tabFromPath !== activeTab) {
      setActiveTab(tabFromPath);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, initialTab]);
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterSource, setFilterSource] = useState("all"); // all, glpi, email, chat, solman
  const [searchTerm, setSearchTerm] = useState("");
  // Default to "all" for all users
  const [timeRange, setTimeRange] = useState("all"); // For stats cards
  const [chartTimeRange, setChartTimeRange] = useState("all"); // Separate filter for charts
  const [loading, setLoading] = useState(false);
  const [allTickets, setAllTickets] = useState([]); // Store all loaded tickets (30 days)
  const [teamMembers, setTeamMembers] = useState([]); // Store team members
  const [groupInfo, setGroupInfo] = useState(null); // Store group information
  const [loadingTeam, setLoadingTeam] = useState(false); // Loading state for team data
  const [reassignmentMap, setReassignmentMap] = useState({}); // Track ticket reassignments
  const [ticketToReassign, setTicketToReassign] = useState(null); // Ticket to reassign
  const [reassignModalOpen, setReassignModalOpen] = useState(false); // Reassign modal open state
  const [reassignSuccessMessage, setReassignSuccessMessage] = useState(null); // Reassign success message

  // Use ref to track last loaded user to prevent infinite loops
  const lastLoadedUserRef = useRef(null);
  const lastLoadedTeamRef = useRef(null); // Track last loaded team data
  const lastTicketsKeyRef = useRef(null); // Track last tickets key and data to prevent unnecessary updates

  // Fetch user data only on client side to prevent hydration mismatch
  const [user, setUser] = useState(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setUser(getUser());
  }, []);

  // Create a stable user key for comparison
  const userKey = useMemo(() => {
    if (!user) return null;
    return `${user.user_id}-${user.group_id}-${user.role}`;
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
        "AdminDashboard: User group_id is missing! User object:",
        user
      );
      return null;
    }
    const groupId = Number(user.group_id);
    if (isNaN(groupId)) {
      console.error("AdminDashboard: Invalid group_id value:", user.group_id);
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
      // This function is kept for potential future use but state is not needed for dashboard
      return;
    },
    [supabase]
  );

  // Fetch breach alerts to determine which tickets are breached
  // Defined before fetchTickets so it can be used in fetchTickets dependencies
  const fetchBreachAlerts = useCallback(
    async (ticketIds) => {
      if (!supabase || !ticketIds || ticketIds.length === 0) return;
      // This function is kept for potential future use but state is not needed for dashboard
      return;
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
          "AdminDashboard: fetchTickets already in progress, skipping..."
        );
        return;
      }

      isFetchingRef.current = true;
      // Only set loading if not already loading to prevent unnecessary re-renders
      setLoading((prevLoading) => {
        if (prevLoading) {
          return prevLoading; // Already loading, don't trigger re-render
        }
        return true;
      });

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
        const shouldFilterByGroup =
          userGroupId !== null &&
          userRole !== "super admin" &&
          userRole !== "super_admin";

        // Regular admins (no team_id, no prefix) can see all tickets
        // Team-specific admins and support employees see only their team's tickets
        const now = new Date();
        const startDate = new Date();
        startDate.setDate(now.getDate() - 30);

        // Fetch tickets from ticket_details table
        let ticketDetailsQuery = supabase.from("ticket_details").select(
          `
          *,
          users: _users_requester_id ( full_name, email )
        `
        );

        // Filter by admin's group_id (smallint) matching ticket_details._groups_assign_id (smallint)
        // Only filter for admin users, super admins see all tickets
        if (shouldFilterByGroup) {
          // When filtering by group, fetch ALL tickets for that group (no date restriction)
          ticketDetailsQuery = ticketDetailsQuery.eq(
            "_groups_assign_id",
            userGroupId
          );
          console.log(
            "AdminDashboard: Filtering ticket_details by group_id:",
            userGroupId,
            "(all time, no date filter)"
          );
        } else {
          // For super admins, limit to last 30 days
          ticketDetailsQuery = ticketDetailsQuery.gte(
            "created_at",
            startDate.toISOString()
          );
          console.log(
            "AdminDashboard: Loading ticket_details for super admin (last 30 days)"
          );
        }

        // Fetch all tickets from solman_tickets table (no filtering)
        // All admins can view all Solman tickets in the organization
        let solmanTicketsQuery = supabase.from("solman_tickets").select("*");

        // For all admins, limit to last 30 days for performance
        solmanTicketsQuery = solmanTicketsQuery.gte(
          "created_at",
          startDate.toISOString()
        );
        console.log(
          "AdminDashboard: Loading all solman_tickets (last 30 days, no group filter)"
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
            "AdminDashboard: Error fetching ticket_details:",
            ticketDetailsResult.error
          );
        } else {
          ticketDetailsData = ticketDetailsResult.data || [];
          console.log(
            "AdminDashboard: Loaded ticket_details:",
            ticketDetailsData.length,
            "tickets"
          );
        }

        // Handle solman_tickets results
        let solmanTicketsData = [];
        if (solmanTicketsResult.error) {
          console.error(
            "AdminDashboard: Error fetching solman_tickets:",
            solmanTicketsResult.error
          );
        } else {
          solmanTicketsData = solmanTicketsResult.data || [];
          console.log(
            "AdminDashboard: Loaded solman_tickets:",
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
            "AdminDashboard: After team filtering:",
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

        // Use JSON.stringify to compare actual content, not just length/IDs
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
        } else {
          // Data hasn't changed, skip state update to prevent re-render
          console.log(
            "AdminDashboard: Ticket data unchanged, skipping state update"
          );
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
            // Only update if data actually changed (prevent unnecessary re-renders)
            setReassignmentMap((prev) => {
              const prevKeys = Object.keys(prev).sort().join(",");
              const newKeys = Object.keys(reassignmentMap).sort().join(",");
              if (prevKeys === newKeys) {
                // Check if any values changed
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

        // Note: SLA tracking data fetching removed as it's only needed for tickets list view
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

  // Load all tickets once (30 days) and filter client-side
  // Fetches from both ticket_details and solman_tickets tables
  useEffect(() => {
    // Only fetch if userKey exists and hasn't been loaded yet
    if (
      userKey &&
      lastLoadedUserRef.current !== userKey &&
      !isFetchingRef.current
    ) {
      fetchTickets();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userKey, userTeamId]); // Only depend on userKey and userTeamId - fetchTickets is stable via useCallback

  // Periodically refresh SLA tracking data and process SLA to catch breaches in real-time
  // Use ref to track if we've set up the interval to prevent multiple setups
  const slaIntervalRef = useRef(null);
  const ticketsLengthRef = useRef(0);
  const slaSetupRef = useRef(false);

  useEffect(() => {
    // Only re-run if tickets length actually changed AND we haven't set up the interval yet
    if (allTickets.length === ticketsLengthRef.current && slaSetupRef.current) {
      return; // Already set up with same ticket count, skip
    }

    ticketsLengthRef.current = allTickets.length;

    if (!allTickets || allTickets.length === 0) {
      // Clear interval if no tickets
      if (slaIntervalRef.current) {
        clearInterval(slaIntervalRef.current);
        slaIntervalRef.current = null;
        slaSetupRef.current = false;
      }
      return;
    }

    // Clear any existing interval before setting up a new one
    if (slaIntervalRef.current) {
      clearInterval(slaIntervalRef.current);
      slaIntervalRef.current = null;
    }

    // Mark as set up to prevent multiple setups
    slaSetupRef.current = true;

    // Refresh SLA tracking and process SLA for all active tickets
    const refreshAndProcessSLA = async () => {
      const activeTickets = allTickets.filter(
        (t) => t.status_id !== 5 && t.status_id !== 6 // Only active tickets
      );
      const ticketIds = activeTickets.map((t) => t.id).filter(Boolean);

      if (ticketIds.length > 0) {
        // Process SLA for all active tickets (updates breach status)
        try {
          const response = await fetch("/api/sla/cron", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
          });
          if (response.ok) {
            // Silently process - no console logs to reduce noise
          }
        } catch (error) {
          console.error("Error processing SLA:", error);
        }
      }
    };

    // Initial refresh after 3 seconds (give time for initial load)
    const initialTimeout = setTimeout(refreshAndProcessSLA, 3000);

    // Then refresh every 30 seconds
    slaIntervalRef.current = setInterval(refreshAndProcessSLA, 30000);

    return () => {
      clearTimeout(initialTimeout);
      if (slaIntervalRef.current) {
        clearInterval(slaIntervalRef.current);
        slaIntervalRef.current = null;
        slaSetupRef.current = false;
      }
    };
  }, [allTickets.length]);

  // Load team members and group info
  useEffect(() => {
    async function loadTeamData() {
      // Skip if we've already loaded for this user group
      const teamKey = `${userGroupId}-${userId}`;
      if (lastLoadedTeamRef.current === teamKey) {
        return;
      }

      if (!supabase || !userGroupId || !userId) {
        return;
      }

      setLoadingTeam(true);

      try {
        // Fetch group information
        const { data: groupData, error: groupError } = await supabase
          .from("groups")
          .select("*")
          .eq("group_id", userGroupId)
          .maybeSingle();

        if (groupError) {
          console.error("Error fetching group:", groupError);
        } else {
          setGroupInfo(groupData);
        }

        // Fetch all users with the same group_id (excluding the logged-in admin)
        const { data: usersData, error: usersError } = await supabase
          .from("users")
          .select(
            "user_id, username, email, full_name, role, glpi_id, created_at"
          )
          .eq("group_id", userGroupId)
          .neq("user_id", userId) // Exclude the logged-in admin
          .order("full_name", { ascending: true });

        if (usersError) {
          console.error("Error fetching team members:", usersError);
          setTeamMembers([]);
        } else {
          setTeamMembers(usersData || []);
        }

        // Mark as loaded for this team
        lastLoadedTeamRef.current = teamKey;
      } catch (error) {
        console.error("Error loading team data:", error);
      } finally {
        setLoadingTeam(false);
      }
    }

    if (userGroupId && userId) {
      loadTeamData();
    }
  }, [userGroupId, userId]); // Removed 'user' from dependencies to prevent infinite loop

  // Filter tickets client-side based on timeRange for stats
  // Use ref to cache previous result and avoid unnecessary recalculations when chartTimeRange changes
  const filteredTicketsRef = useRef(null);
  const filteredTicketsKeyRef = useRef(null);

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

  // Filter tickets for tickets tab view
  const displayTickets = useMemo(() => {
    let filtered = allTickets;

    // Apply source filter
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

    // Apply category filter
    if (filterCategory !== "all") {
      filtered = filtered.filter(
        (ticket) => ticket.itilcategory_label === filterCategory
      );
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
          ticket.users?.full_name?.toLowerCase().includes(searchLower) ||
          ticket._users_requester_label?.toLowerCase().includes(searchLower)
      );
    }

    return filtered;
  }, [allTickets, filterSource, filterStatus, filterCategory, searchTerm]);

  // Use filteredTickets for stats calculations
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
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div className="space-y-2">
          <div className="h-8 w-64 bg-gray-200 rounded-lg animate-pulse" />
          <div className="h-4 w-48 bg-gray-100 rounded animate-pulse" />
        </div>
        <div className="flex gap-2">
          <div className="h-10 w-32 bg-gray-100 rounded-lg animate-pulse" />
          <div className="h-10 w-32 bg-gray-100 rounded-lg animate-pulse" />
        </div>
      </div>

      {/* Primary Stats Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={`primary-stat-${idx}`}
            className="h-40 rounded-xl border border-gray-100 bg-white shadow-sm animate-pulse"
          />
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Charts */}
        <div className="lg:col-span-2 space-y-6">
          <div className="h-96 rounded-xl border border-gray-100 bg-white shadow-sm animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="h-80 rounded-xl border border-gray-100 bg-white shadow-sm animate-pulse" />
            <div className="h-80 rounded-xl border border-gray-100 bg-white shadow-sm animate-pulse" />
          </div>
        </div>

        {/* Right Column - Activity & Info */}
        <div className="space-y-6">
          <div className="h-64 rounded-xl border border-gray-100 bg-white shadow-sm animate-pulse" />
          <div className="h-48 rounded-xl border border-gray-100 bg-white shadow-sm animate-pulse" />
          <div className="h-80 rounded-xl border border-gray-100 bg-white shadow-sm animate-pulse" />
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
          title: "PowerGrid Hub - Admin Ticket Report",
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

  // Enhanced Informative StatCard Component with Professional Look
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

    // Extract base color for progress bar and accents
    const getThemeColor = () => {
      if (color.includes("indigo")) return "indigo";
      if (color.includes("sky")) return "sky";
      if (color.includes("amber")) return "amber";
      if (color.includes("green")) return "green";
      if (color.includes("blue")) return "blue";
      if (color.includes("emerald")) return "emerald";
      if (color.includes("purple")) return "purple";
      if (color.includes("red")) return "red";
      if (color.includes("rose")) return "rose";
      return "gray";
    };

    const theme = getThemeColor();
    const isHighlight = priority === "highlight";

    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        whileHover={{ y: -2 }}
        className={`bg-white rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all duration-300 relative overflow-hidden group h-full flex flex-col justify-between ${
          isHighlight ? `ring-1 ring-${theme}-100` : ""
        }`}
      >
        {/* Top accent line for primary metrics */}
        {primaryMetric && (
          <div
            className={`absolute top-0 left-0 right-0 h-1 bg-${theme}-500`}
          />
        )}

        <div className="p-5 flex flex-col h-full">
          <div className="flex items-start justify-between mb-4">
            <div className="flex flex-col">
              <p className="text-sm font-medium text-gray-500 mb-1">{title}</p>
              <div className="flex items-baseline gap-2">
                <h3 className="text-2xl font-bold text-gray-900">
                  {typeof value === "number" ? value.toLocaleString() : value}
                </h3>
                {subtitle && (
                  <span className="text-xs text-gray-400 font-medium">
                    {subtitle}
                  </span>
                )}
              </div>
            </div>

            <div
              className={`p-2 rounded-lg bg-${theme}-50 text-${theme}-600 group-hover:bg-${theme}-100 transition-colors`}
            >
              {IconComponent && <IconComponent className="w-5 h-5" />}
            </div>
          </div>

          <div className="mt-auto space-y-3">
            {/* Progress Bar */}
            {showProgress && total > 0 && typeof value === "number" && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-400 font-medium">Share</span>
                  <span className="text-gray-700 font-semibold">
                    {percentage}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(percentage, 100)}%` }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    className={`h-full rounded-full bg-${theme}-500`}
                  />
                </div>
              </div>
            )}

            {/* Metadata & Badges */}
            {(metadata || badge || trend) && (
              <div className="flex items-center justify-between pt-3 border-t border-gray-50">
                {metadata && (
                  <span className="text-xs text-gray-500 truncate max-w-[70%]">
                    {metadata}
                  </span>
                )}

                <div className="flex items-center gap-2 ml-auto">
                  {badge && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full bg-${theme}-50 text-${theme}-700 uppercase tracking-wide`}
                    >
                      {badge}
                    </span>
                  )}

                  {trend && (
                    <div
                      className={`flex items-center gap-0.5 text-xs font-bold ${
                        trend === "up"
                          ? "text-emerald-600"
                          : trend === "down"
                          ? "text-rose-600"
                          : "text-gray-500"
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
            )}
          </div>
        </div>
      </motion.div>
    );
  };

  const InsightCard = ({
    title,
    value,
    trend,
    trendLabel,
    icon: IconComponent,
    description,
    accent = "blue",
  }) => {
    // Map accent string to color classes safely
    const getAccentColor = () => {
      if (accent.includes("amber") || accent.includes("orange")) return "amber";
      if (accent.includes("rose") || accent.includes("red")) return "rose";
      if (accent.includes("emerald") || accent.includes("teal"))
        return "emerald";
      return "blue";
    };

    const color = getAccentColor();

    return (
      <motion.div
        whileHover={{ y: -2 }}
        className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 flex flex-col justify-between h-full"
      >
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className={`p-2 rounded-lg bg-${color}-50 text-${color}-600`}>
              {IconComponent && <IconComponent className="h-4 w-4" />}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${
                trend >= 0
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-rose-50 text-rose-700"
              }`}
            >
              {trend >= 0 ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              {Math.abs(trend)}%
            </span>
          </div>

          <h4 className="text-sm font-medium text-gray-500 mb-1">{title}</h4>
          <p className="text-2xl font-bold text-gray-900 mb-2">{value}</p>
        </div>

        <div>
          <div className="h-px w-full bg-gray-50 my-3" />
          <p className="text-xs text-gray-500 leading-relaxed">
            {description}
            <span className="block mt-1 text-gray-400 font-medium">
              {trendLabel}
            </span>
          </p>
        </div>
      </motion.div>
    );
  };

  // Quick Actions Component - Professional Grid
  const QuickActions = () => (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className="bg-white rounded-xl border border-gray-100 shadow-sm p-5"
    >
      <h3 className="font-bold text-gray-900 mb-4 text-sm flex items-center gap-2">
        <Zap className="w-4 h-4 text-amber-500" />
        Quick Actions
      </h3>
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => (window.location.href = "/chat")}
          className="flex flex-col items-center justify-center p-4 bg-blue-50 hover:bg-blue-100 rounded-xl transition-all duration-200 text-blue-700 font-medium text-xs gap-2 border border-blue-100 hover:border-blue-200 hover:shadow-sm"
        >
          <div className="p-2 bg-white rounded-full shadow-sm">
            <Ticket className="w-4 h-4" />
          </div>
          New Ticket
        </button>
        <button
          onClick={handleExportPDF}
          className="flex flex-col items-center justify-center p-4 bg-emerald-50 hover:bg-emerald-100 rounded-xl transition-all duration-200 text-emerald-700 font-medium text-xs gap-2 border border-emerald-100 hover:border-emerald-200 hover:shadow-sm"
        >
          <div className="p-2 bg-white rounded-full shadow-sm">
            <FileText className="w-4 h-4" />
          </div>
          Export Report
        </button>
      </div>
    </motion.div>
  );

  // Recent Activity Component - Clean List
  const RecentActivity = () => (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.2 }}
      className="bg-white rounded-xl border border-gray-100 shadow-sm p-5"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-gray-900 text-sm flex items-center gap-2">
          <Activity className="w-4 h-4 text-indigo-500" />
          Recent Activity
        </h3>
        <button
          onClick={() => router.push("/tickets")}
          className="text-xs text-indigo-600 hover:text-indigo-700 font-medium hover:underline"
        >
          View all
        </button>
      </div>

      <div className="space-y-3">
        {tickets.slice(0, 4).map((ticket, index) => {
          const status = (
            ticket.status_label ||
            ticket.status ||
            ""
          ).toLowerCase();
          let statusColor = "bg-gray-100 text-gray-600";
          if (status.includes("new") || status.includes("open"))
            statusColor = "bg-blue-100 text-blue-700";
          else if (status.includes("progress") || status.includes("assigned"))
            statusColor = "bg-amber-100 text-amber-700";
          else if (status.includes("solved") || status.includes("resolved"))
            statusColor = "bg-emerald-100 text-emerald-700";

          return (
            <div
              key={ticket.id}
              className="flex items-start gap-3 p-3 hover:bg-gray-50 rounded-xl transition-colors border border-transparent hover:border-gray-100 group"
            >
              <div
                className={`mt-1 w-2 h-2 rounded-full flex-shrink-0 ${
                  status.includes("new")
                    ? "bg-blue-500"
                    : status.includes("solved")
                    ? "bg-emerald-500"
                    : "bg-amber-500"
                }`}
              />

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-0.5">
                  <p className="text-sm font-semibold text-gray-900 truncate group-hover:text-indigo-600 transition-colors">
                    {ticket.name}
                  </p>
                  <span className="text-[10px] text-gray-400 whitespace-nowrap ml-2">
                    {new Date(ticket.created_at).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${statusColor} capitalize`}
                  >
                    {ticket.status_label}
                  </span>
                  <span className="text-xs text-gray-500 truncate">
                    {ticket.itilcategory_label}
                  </span>
                </div>
              </div>
            </div>
          );
        })}

        {tickets.length === 0 && (
          <div className="text-center py-6 text-gray-400 text-sm">
            No recent activity
          </div>
        )}
      </div>
    </motion.div>
  );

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
      requesttypes_label: "Solman",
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

    // Optimistically update the ticket status in allTickets immediately
    // This ensures the UI updates instantly (especially the Pending count)
    // All reassignments should show as "Pending" - ticket is awaiting new assignee's attention
    if (ticketId) {
      setAllTickets((prevTickets) => {
        return prevTickets.map((ticket) => {
          if (ticket.id === ticketId) {
            return {
              ...ticket,
              _users_id_assign: assignedToUserId,
              status_id: 4, // Always "Pending" after reassignment
              status_label: "Pending",
              updated_at: new Date().toISOString(),
            };
          }
          return ticket;
        });
      });
    }

    // Refresh tickets and SLA tracking data from database after a short delay
    // This ensures we get the latest data from the database
    const refreshData = async () => {
      // Small delay to ensure database update has propagated
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Force refresh tickets from database
      await fetchTickets(true);

      // Also refresh SLA tracking for this specific ticket
      if (ticketId) {
        await fetchSlaTrackingData([ticketId]);
        await fetchBreachAlerts([ticketId]);
      }
    };
    refreshData();

    setReassignModalOpen(false);
    setTicketToReassign(null);
  };

  // Check if user is admin
  const isAdmin = useMemo(() => {
    if (!user) return false;
    const role = user.role?.toLowerCase() || "";
    return role === "admin" || role === "super admin" || role === "super_admin";
  }, [userRole]); // Use userRole instead of user object
  // Render different content based on active tab
  const renderContent = () => {
    switch (activeTab) {
      case "dashboard":
        if (loading && tickets.length === 0) {
          return <DashboardLoading />;
        }
        const heroHighlights = [
          {
            label: "Response SLA",
            value: `${Math.max(
              0,
              Math.min(99, Math.round(100 - stats.PendingTickets))
            )}%`,
            detail: "met this window",
          },
          {
            label: "Avg Ticket Age",
            value: `${stats.avgTicketAge || 0}h`,
            detail: "across open items",
          },
          {
            label: "Resolution Rate",
            value: `${stats.resolutionRate}%`,
            detail: `${stats.completedTickets} closed`,
          },
        ];

        const glpiTickets = chartTickets.filter(
          (t) => (t._source || "").toLowerCase() === "glpi"
        ).length;
        const emailTickets = chartTickets.filter(
          (t) => (t._source || "").toLowerCase() === "email"
        ).length;
        const chatTickets = chartTickets.filter(
          (t) => (t._source || "").toLowerCase() === "chat"
        ).length;
        const solmanTickets = chartTickets.filter(
          (t) => t._is_solman || (t._source || "").toLowerCase() === "solman"
        ).length;
        const sourceMetrics = [
          { label: "GLPI", value: glpiTickets, color: "bg-indigo-500" },
          { label: "Email", value: emailTickets, color: "bg-sky-500" },
          { label: "Chat", value: chatTickets, color: "bg-emerald-500" },
          { label: "Solman", value: solmanTickets, color: "bg-rose-500" },
        ];
        const totalSourceCount = Math.max(
          sourceMetrics.reduce((sum, item) => sum + item.value, 0),
          1
        );
        const supportEmployees = teamMembers.filter(
          (member) => (member.role || "").toLowerCase() === "support employee"
        ).length;

        const backlogPressure =
          stats.completedTickets > 0
            ? Math.round(
                (stats.activeTickets / Math.max(stats.completedTickets, 1)) *
                  100
              )
            : stats.activeTickets;
        const escalationRisk = stats.activeTickets
          ? Math.round(
              (stats.highPriorityTickets / Math.max(stats.activeTickets, 1)) *
                100
            )
          : 0;
        const insightData = [
          {
            title: "Backlog Pressure",
            value: `${backlogPressure}%`,
            trend: backlogPressure - 50,
            trendLabel: "vs resolution capacity",
            icon: Activity,
            description: `${stats.activeTickets} active vs ${stats.completedTickets} completed tickets.`,
            accent: "amber",
          },
          {
            title: "Escalation Risk",
            value: `${escalationRisk}%`,
            trend: stats.highPriorityTickets,
            trendLabel: "high severity tickets",
            icon: AlertCircle,
            description: `${stats.highPriorityTickets} high / very high tickets currently open.`,
            accent: "rose",
          },
          {
            title: "Team Coverage",
            value: `${supportEmployees}/${teamMembers.length}`,
            trend: supportEmployees
              ? Math.round(
                  (supportEmployees / Math.max(teamMembers.length, 1)) * 100
                ) - 50
              : -20,
            trendLabel: "support employees online",
            icon: Users,
            description: `${teamMembers.length} teammates in group ${
              groupInfo?.group_label || ""
            }.`,
            accent: "emerald",
          },
        ];

        const miniMetrics = [
          {
            label: "Tickets today",
            value: stats.ticketsToday,
            tone: "from-emerald-500/10 to-emerald-500/30",
          },
          {
            label: "High priority open",
            value: stats.highPriorityTickets,
            tone: "from-rose-500/10 to-rose-500/30",
          },
          {
            label: "Very high severity",
            value: stats.veryHighPriority,
            tone: "from-red-500/10 to-red-500/30",
          },
          {
            label: "Solman escalations",
            value: solmanTickets,
            tone: "from-indigo-500/10 to-indigo-500/30",
          },
          {
            label: "Team members",
            value: teamMembers.length,
            tone: "from-sky-500/10 to-sky-500/30",
          },
        ];

        return (
          <div className="space-y-6 max-w-[1600px] mx-auto">
            {/* Header Section */}
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4"
            >
              <div className="flex items-center gap-4">
                <div>
                  <h1 className="text-lg sm:text-xl font-bold bg-gradient-to-br from-gray-900 to-gray-700 bg-clip-text text-transparent">
                    Welcome, {mounted ? user?.full_name || "User" : "User"}.
                  </h1>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                <select
                  id="timeRange"
                  name="timeRange"
                  value={timeRange}
                  onChange={(e) => setTimeRange(e.target.value)}
                  className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  <option value="all">All Time</option>
                  <option value="24h">Last 24 hours</option>
                  <option value="7days">Last 7 days</option>
                  <option value="30days">Last 30 days</option>
                </select>
                <select
                  id="chartTimeRange"
                  name="chartTimeRange"
                  value={chartTimeRange}
                  onChange={(e) => setChartTimeRange(e.target.value)}
                  className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  <option value="all">All Charts</option>
                  <option value="24h">24h</option>
                  <option value="7days">7 days</option>
                  <option value="30days">30 days</option>
                </select>
              </div>
            </motion.div>

            {/* Primary Stats Grid */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                title="Total Tickets"
                value={stats.totalTickets}
                color="bg-indigo-500"
                icon={Ticket}
                total={stats.totalTickets}
                subtitle={
                  timeRange === "24h"
                    ? "Last 24h"
                    : timeRange === "7days"
                    ? "Last 7 days"
                    : timeRange === "30days"
                    ? "Last 30 days"
                    : "All time"
                }
                priority="highlight"
                metadata={
                  stats.ticketsToday > 0
                    ? `${stats.ticketsToday} created today`
                    : "No tickets today"
                }
                primaryMetric={true}
              />
              <StatCard
                title="Active Tickets"
                value={stats.activeTickets}
                color="bg-amber-500"
                icon={Activity}
                total={stats.totalTickets}
                subtitle="Requiring attention"
                metadata={`${stats.NewTickets} new · ${stats.PendingTickets} pending`}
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
                color="bg-blue-500"
                icon={Zap}
                total={stats.totalTickets}
                subtitle="Being worked on"
                metadata={`${stats.assignedTickets} assigned · ${stats.plannedTickets} planned`}
                primaryMetric={true}
              />
              <StatCard
                title="Resolution Rate"
                value={`${stats.resolutionRate}%`}
                color="bg-emerald-500"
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

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Column - Analytics */}
              <div className="lg:col-span-2 space-y-6">
                {/* Volume Trend */}
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-gray-500" />
                      Ticket Volume Trend
                    </h3>
                    <span className="text-xs text-gray-500 font-medium bg-gray-100 px-2 py-1 rounded-full">
                      {chartTimeRange === "all"
                        ? "Last 12 months"
                        : `Period: ${chartTimeRange}`}
                    </span>
                  </div>
                  <div className="h-72">
                    <Line
                      data={lineChartData}
                      options={{
                        ...lineChartOptions,
                        scales: {
                          ...lineChartOptions.scales,
                          x: {
                            ...lineChartOptions.scales.x,
                            grid: { display: false },
                            title: {
                              ...lineChartOptions.scales.x.title,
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
                            border: { dash: [4, 4] },
                            grid: { color: "#f3f4f6" },
                          },
                        },
                        maintainAspectRatio: false,
                        elements: {
                          line: { tension: 0.4 },
                          point: { radius: 2, hoverRadius: 6 },
                        },
                      }}
                    />
                  </div>
                </div>

                {/* Breakdown Charts Row */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Status Composition */}
                  <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                    <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center gap-2">
                      <CircleDot className="w-4 h-4 text-gray-500" />
                      Status Composition
                    </h3>
                    <div className="h-64">
                      <Doughnut
                        data={doughnutChartData}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          cutout: "70%",
                          plugins: {
                            legend: {
                              position: "bottom",
                              labels: { usePointStyle: true, boxWidth: 6 },
                            },
                          },
                        }}
                      />
                    </div>
                  </div>

                  {/* Top Issues */}
                  <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                    <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-gray-500" />
                      Top Recurring Issues
                    </h3>
                    <div className="h-64">
                      <Bar
                        data={barChartData}
                        options={{
                          ...barChartOptions,
                          maintainAspectRatio: false,
                          scales: {
                            x: { grid: { display: false } },
                            y: { grid: { color: "#f3f4f6" } },
                          },
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Priority Mix */}
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-gray-500" />
                      Priority Distribution
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard
                      title="Very High"
                      value={stats.veryHighPriority}
                      color="bg-rose-500"
                      icon={AlertCircle}
                      total={stats.totalTickets}
                      subtitle="Critical"
                      showProgress={true}
                    />
                    <StatCard
                      title="High"
                      value={stats.highPriority}
                      color="bg-orange-500"
                      icon={CircleDot}
                      total={stats.totalTickets}
                      subtitle="Important"
                      showProgress={true}
                    />
                    <StatCard
                      title="Medium"
                      value={stats.mediumPriority}
                      color="bg-amber-500"
                      icon={CircleDot}
                      total={stats.totalTickets}
                      subtitle="Standard"
                      showProgress={true}
                    />
                    <StatCard
                      title="Low"
                      value={stats.lowPriority}
                      color="bg-emerald-500"
                      icon={CircleDot}
                      total={stats.totalTickets}
                      subtitle="Deferred"
                      showProgress={true}
                    />
                  </div>
                </div>
              </div>

              {/* Right Column - Operational Details */}
              <div className="space-y-6">
                <QuickActions />

                {/* Insights Stack */}
                <div className="space-y-4">
                  {insightData.map((insight) => (
                    <InsightCard key={insight.title} {...insight} />
                  ))}
                </div>

                <RecentActivity />

                {/* Team Snapshot */}
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                      <Users className="w-4 h-4 text-indigo-500" />
                      Team Snapshot
                    </h3>
                    <span className="text-xs font-medium bg-indigo-50 text-indigo-700 px-2 py-1 rounded-full">
                      {groupInfo?.group_label || "Group"}
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm text-gray-600">
                        Total Members
                      </span>
                      <span className="text-sm font-bold text-gray-900">
                        {teamMembers.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm text-gray-600">
                        Support Engineers
                      </span>
                      <span className="text-sm font-bold text-gray-900">
                        {supportEmployees}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm text-gray-600">Admins</span>
                      <span className="text-sm font-bold text-gray-900">
                        {teamMembers.length - supportEmployees}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 p-3 rounded-lg bg-blue-50 border border-blue-100 text-xs text-blue-700 leading-relaxed">
                    <strong>Tip:</strong> Keep triage velocity high by balancing
                    workload between support and admin roles.
                  </div>
                </div>

                {/* SLA Focus */}
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                  <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <Timer className="w-4 h-4 text-amber-500" />
                    SLA Focus
                  </h3>

                  <div className="space-y-5">
                    <div>
                      <div className="flex items-center justify-between mb-2 text-xs">
                        <span className="font-medium text-gray-600">
                          Pending Queue
                        </span>
                        <span className="font-bold text-amber-600">
                          {stats.PendingTickets} tickets
                        </span>
                      </div>
                      <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-500 rounded-full"
                          style={{
                            width: `${Math.min(
                              (stats.PendingTickets /
                                Math.max(stats.activeTickets, 1)) *
                                100,
                              100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2 text-xs">
                        <span className="font-medium text-gray-600">
                          Resolution Progress
                        </span>
                        <span className="font-bold text-emerald-600">
                          {stats.ResolvedTickets} resolved
                        </span>
                      </div>
                      <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{
                            width: `${Math.min(
                              (stats.ResolvedTickets /
                                Math.max(stats.completedTickets, 1)) *
                                100,
                              100
                            )}%`,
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
        if (loading && allTickets.length === 0) {
          return (
            <div className="flex items-center justify-center h-64">
              <div className="text-center">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                <p className="text-sm text-gray-500 mt-2">Loading tickets...</p>
              </div>
            </div>
          );
        }

        return (
          <div className="space-y-6 max-w-[1600px] mx-auto">
            {/* Header */}
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            >
              <div>
                <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl tracking-tight">
                  Tickets
                </h1>
                <p className="mt-1 text-sm text-gray-500">
                  Manage and track all support tickets
                </p>
              </div>
            </motion.div>

            {/* Filters */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 sm:p-5">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {/* Search */}
                <div className="md:col-span-2">
                  <input
                    type="text"
                    placeholder="Search tickets..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                    suppressHydrationWarning
                  />
                </div>

                {/* Status Filter */}
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm bg-white"
                  suppressHydrationWarning
                >
                  <option value="all">All Statuses</option>
                  <option value="new">New</option>
                  <option value="processing">Processing</option>
                  <option value="pending">Pending</option>
                  <option value="solved">Solved</option>
                  <option value="closed">Closed</option>
                </select>

                {/* Source Filter */}
                <select
                  value={filterSource}
                  onChange={(e) => setFilterSource(e.target.value)}
                  className="px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm bg-white"
                  suppressHydrationWarning
                >
                  <option value="all">All Sources</option>
                  <option value="glpi">GLPI</option>
                  <option value="email">Email</option>
                  <option value="chat">Chat</option>
                  <option value="solman">Solman</option>
                </select>
              </div>
            </div>

            {/* Tickets Table */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
              <TicketDetailsTable
                tickets={displayTickets}
                onTicketClick={handleTicketClick}
              />
            </div>
          </div>
        );
        break;

      case "teams":
        return (
          <div className="space-y-4">
            {/* Header */}
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3"
            >
              <div>
                <h1 className="text-lg sm:text-xl font-bold bg-gradient-to-br from-gray-900 to-gray-700 bg-clip-text text-transparent">
                  Teams & Agents
                </h1>
                {groupInfo && (
                  <p className="text-xs sm:text-sm text-gray-600 mt-1">
                    Group:{" "}
                    <span className="font-semibold text-gray-900">
                      {groupInfo.group_label}
                    </span>
                  </p>
                )}
              </div>
            </motion.div>

            {/* Admin Details Card */}
            {user && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-gradient-to-br from-indigo-50 to-blue-50/50 backdrop-blur-xl rounded-lg sm:rounded-xl border border-indigo-200/60 shadow-md p-4 sm:p-5"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-blue-600 rounded-full flex items-center justify-center shadow-lg">
                    <span className="text-white font-bold text-lg">
                      {user.full_name?.charAt(0) || "A"}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-gray-900">
                      {user.full_name || "Admin User"}
                    </h3>
                    <p className="text-xs text-gray-600">Administrator</p>
                  </div>
                  <div className="ml-auto">
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-700">
                      You
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-indigo-200/60">
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Email</p>
                    <p className="text-xs sm:text-sm font-medium text-gray-900 truncate">
                      {user.email || "N/A"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Username</p>
                    <p className="text-xs sm:text-sm font-medium text-gray-900 truncate">
                      {user.username || "N/A"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 mb-1">GLPI ID</p>
                    <p className="text-xs sm:text-sm font-medium text-gray-900">
                      {user.glpi_id || "N/A"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Role</p>
                    <p className="text-xs sm:text-sm font-medium text-gray-900 capitalize">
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
              className="bg-white/80 backdrop-blur-xl rounded-lg sm:rounded-xl border border-white/20 shadow-md overflow-hidden"
            >
              <div className="p-4 sm:p-5 border-b border-gray-200">
                <h2 className="text-sm sm:text-base font-semibold text-gray-900">
                  Team Members
                  {teamMembers.length > 0 && (
                    <span className="ml-2 text-xs text-gray-500 font-normal">
                      ({teamMembers.length}{" "}
                      {teamMembers.length === 1 ? "member" : "members"})
                    </span>
                  )}
                </h2>
              </div>

              {loadingTeam ? (
                <div className="p-8 text-center">
                  <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                  <p className="text-sm text-gray-500 mt-2">
                    Loading team members...
                  </p>
                </div>
              ) : teamMembers.length === 0 ? (
                <div className="p-8 text-center">
                  <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-sm text-gray-500">
                    No other team members found.
                  </p>
                </div>
              ) : (
                <>
                  {/* Desktop Table View */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                            Name
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                            Email
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                            Username
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                            Role
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                            GLPI ID
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {teamMembers.map((member, idx) => (
                          <tr
                            key={member.user_id}
                            className={`hover:bg-gray-50 transition-colors ${
                              idx % 2 === 0 ? "bg-white" : "bg-gray-50/50"
                            }`}
                          >
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center">
                                  <span className="text-white font-semibold text-xs">
                                    {member.full_name?.charAt(0) || "U"}
                                  </span>
                                </div>
                                <span className="text-sm font-medium text-gray-900">
                                  {member.full_name || "N/A"}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="text-sm text-gray-700">
                                {member.email || "N/A"}
                              </span>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="text-sm text-gray-700">
                                {member.username || "N/A"}
                              </span>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700 capitalize">
                                {member.role || "N/A"}
                              </span>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="text-sm text-gray-700">
                                {member.glpi_id || "N/A"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card View */}
                  <div className="md:hidden divide-y divide-gray-200">
                    {teamMembers.map((member) => (
                      <div
                        key={member.user_id}
                        className="p-4 hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center flex-shrink-0">
                            <span className="text-white font-semibold text-sm">
                              {member.full_name?.charAt(0) || "U"}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="text-sm font-semibold text-gray-900 mb-1">
                              {member.full_name || "N/A"}
                            </h3>
                            <div className="space-y-1">
                              <p className="text-xs text-gray-600">
                                <span className="font-medium">Email:</span>{" "}
                                {member.email || "N/A"}
                              </p>
                              <p className="text-xs text-gray-600">
                                <span className="font-medium">Username:</span>{" "}
                                {member.username || "N/A"}
                              </p>
                              <div className="flex items-center gap-2 mt-2">
                                <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700 capitalize">
                                  {member.role || "N/A"}
                                </span>
                                {member.glpi_id && (
                                  <span className="text-xs text-gray-500">
                                    GLPI: {member.glpi_id}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </motion.div>
          </div>
        );
        break;
      case "teams":
        return (
          <div className="space-y-6 max-w-[1600px] mx-auto">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            >
              <div>
                <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl tracking-tight">
                  Teams & Agents
                </h1>
                {groupInfo && (
                  <p className="mt-1 text-sm text-gray-500">
                    Managing members of{" "}
                    <span className="font-medium text-gray-900">
                      {groupInfo.group_label}
                    </span>
                  </p>
                )}
              </div>
            </motion.div>

            <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <Users className="w-4 h-4 text-indigo-500" />
                  Team Roster
                </h3>
                <span className="text-xs font-medium bg-gray-100 text-gray-600 px-2 py-1 rounded-full">
                  {teamMembers.length} members
                </span>
              </div>

              {loadingTeam ? (
                <div className="p-8 text-center text-gray-500">
                  Loading team data...
                </div>
              ) : (
                <>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-sm text-gray-600">
                      <thead className="bg-gray-50/50 text-xs uppercase font-medium text-gray-500">
                        <tr>
                          <th className="px-6 py-3">Member</th>
                          <th className="px-6 py-3">Role</th>
                          <th className="px-6 py-3">GLPI ID</th>
                          <th className="px-6 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {teamMembers.map((member) => (
                          <tr
                            key={member.user_id}
                            className="hover:bg-gray-50/50 transition-colors"
                          >
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-xs">
                                  {member.full_name?.charAt(0) || "U"}
                                </div>
                                <div>
                                  <div className="font-medium text-gray-900">
                                    {member.full_name}
                                  </div>
                                  <div className="text-xs text-gray-500">
                                    {member.email}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                  (member.role || "").toLowerCase() ===
                                  "support employee"
                                    ? "bg-blue-50 text-blue-700"
                                    : "bg-purple-50 text-purple-700"
                                }`}
                              >
                                {member.role || "Member"}
                              </span>
                            </td>
                            <td className="px-6 py-4 font-mono text-xs">
                              {member.glpi_id || "—"}
                            </td>
                            <td className="px-6 py-4">
                              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 font-medium">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                Active
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="md:hidden divide-y divide-gray-100">
                    {teamMembers.map((member) => (
                      <div key={member.user_id} className="p-4">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-sm">
                            {member.full_name?.charAt(0) || "U"}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <h4 className="text-sm font-medium text-gray-900">
                                {member.full_name}
                              </h4>
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                                  (member.role || "").toLowerCase() ===
                                  "support employee"
                                    ? "bg-blue-50 text-blue-700"
                                    : "bg-purple-50 text-purple-700"
                                }`}
                              >
                                {member.role || "Member"}
                              </span>
                            </div>
                            <p className="text-xs text-gray-500 mt-0.5">
                              {member.email}
                            </p>
                            <div className="mt-2 flex items-center gap-3 text-xs text-gray-500">
                              <span>ID: {member.glpi_id || "—"}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        );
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

  // Individual sidebar button with modern styling
  const SidebarButton = ({ tab, icon, label, isActive }) => (
    <motion.button
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => {
        setActiveTab(tab);
        setSidebarOpen(false);
      }}
      className={`w-full text-left flex items-center px-3 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm font-medium rounded-lg sm:rounded-xl transition-all duration-300 cursor-pointer ${
        isActive
          ? "bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/25"
          : "text-gray-700 hover:bg-gray-100 hover:text-gray-900"
      }`}
    >
      <span className="mr-2 sm:mr-3 text-base sm:text-lg">{icon}</span>
      {label}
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20">
      <Head>
        <title>Admin Dashboard - PowerGrid AI Ticketing</title>
        <meta
          name="description"
          content="Admin dashboard for PowerGrid AI Ticketing System"
        />
      </Head>

      {!hideHeader && (
        <header className="sticky top-0 z-30 flex flex-row gap-3 md:flex-row md:items-center md:justify-between bg-white/80 backdrop-blur border-b border-white/40 px-3 sm:px-4 md:px-6 py-3 sm:py-4 shadow-sm">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-all duration-200 active:scale-95"
              aria-label="Toggle menu"
            >
              {sidebarOpen ? (
                <svg
                  className="w-5 h-5 sm:w-6 sm:h-6 text-gray-700"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              ) : (
                <svg
                  className="w-5 h-5 sm:w-6 sm:h-6 text-gray-700"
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
            <div className="p-1.5 sm:p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg sm:rounded-xl shadow-lg">
              <span className="text-white font-bold text-base sm:text-lg">
                PG
              </span>
            </div>
            <div>
              <p className="text-xs sm:text-lg font-semibold text-gray-900">
                {user?.group_label?.charAt(0).toUpperCase() +
                  user?.group_label?.slice(1)}{" "}
                Admin
              </p>
              {/* <p className="text-xs text-gray-500 hidden sm:block">Orchestrating enterprise support</p> */}
            </div>
          </div>
          <div className="absolute right-2 flex items-center gap-2 sm:gap-4 text-sm text-gray-600">
            <span className="hidden lg:inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              All systems operational
            </span>

            <NotificationBell userId={null} />
            <button
              onClick={handleLogout}
              className="cursor-pointer px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-gray-900 text-white text-xs sm:text-sm font-semibold shadow-lg hover:bg-gray-800 transition-colors whitespace-nowrap"
            >
              Logout
            </button>
          </div>
        </header>
      )}

      <div className="flex relative">
        {/* Backdrop Overlay - All Screen Sizes */}
        <AnimatePresence>
          {sidebarOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/50 z-40"
              onClick={() => setSidebarOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Enhanced Sidebar - Overlay on All Screens */}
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
              className="fixed left-0 top-0 z-50 w-64 sm:w-72 md:w-80 lg:w-64 h-screen bg-white/95 backdrop-blur-xl shadow-2xl overflow-y-auto border-r border-gray-200/50"
            >
              <div className="p-4 sm:p-6">
                {/* Sidebar Header with Close Button */}
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-2 sm:gap-3">
                    <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
                      <span className="text-white font-bold text-sm">PG</span>
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm font-semibold text-gray-900">
                        PowerGrid
                      </p>
                      <p className="text-xs text-gray-500">Admin Portal</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setSidebarOpen(false)}
                    className="p-2 hover:bg-gray-100 rounded-lg transition-all duration-200 active:scale-95"
                    aria-label="Close menu"
                  >
                    <svg
                      className="w-5 h-5 text-gray-700"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
                {/* Navigation */}
                <nav className="space-y-1 sm:space-y-2">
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
                      router.push("/admin/knowledge-base");
                      setSidebarOpen(false);
                    }}
                    className={`w-full text-left flex items-center px-3 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm font-medium rounded-lg sm:rounded-xl transition-all duration-300 cursor-pointer ${
                      pathname === "/admin/knowledge-base"
                        ? "bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/25"
                        : "text-gray-700 hover:bg-gray-100 hover:text-gray-900"
                    }`}
                  >
                    <span className="mr-2 sm:mr-3 text-base sm:text-lg">
                      <BookCopy size={20} />
                    </span>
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
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.5 }}
                  className="mt-8 pt-8 border-t border-gray-200"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center">
                      <span className="text-white font-semibold text-sm">
                        {mounted ? user?.full_name?.charAt(0) || "U" : "U"}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {mounted ? user?.full_name || "User" : "User"}
                      </p>
                      <p className="text-xs text-gray-500">
                        {mounted
                          ? user?.role == "admin"
                            ? "Administrator"
                            : "Employee"
                          : "Employee"}
                      </p>
                    </div>
                  </div>
                </motion.div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Main content - OPTIMIZED: Reduced padding for better density */}
        <div className="flex-1 p-3 sm:p-4 md:p-5 w-full min-w-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
