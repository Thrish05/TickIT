"use client";

import { useState, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import {
  TrendingUp,
  Clock,
  AlertCircle,
  CheckCircle2,
  Activity,
  Target,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { getUser } from "@/lib/auth";
import { getUserTeamId, canUserViewTicket } from "@/utils/team-filtering";
import {
  TicketsOverTimeChart,
  StatusDistributionChart,
  PriorityDistributionChart,
  SourceDistributionChart,
  SLAComplianceChart,
  ResolutionTimeChart,
} from "./TicketsCharts";

export default function TicketsChartsSection() {
  const [timeRange, setTimeRange] = useState("7days");
  const [loading, setLoading] = useState(true);
  const [allTickets, setAllTickets] = useState([]);
  const [slaTrackingMap, setSlaTrackingMap] = useState({});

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

  // Fetch tickets for charts
  useEffect(() => {
    const fetchTickets = async () => {
      if (!supabase) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const now = new Date();
        const startDate = new Date();
        startDate.setDate(now.getDate() - 30);

        const shouldFilterByTeam = userTeamId !== null;
        const shouldFilterByGroup =
          userGroupId !== null &&
          userRole !== "super admin" &&
          userRole !== "super_admin";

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

        let ticketDetailsData = ticketDetailsResult.data || [];
        let solmanTicketsData = solmanTicketsResult.data || [];

        // Normalize solman tickets
        const normalizeSolmanTicket = (ticket) => {
          const statusMap = {
            New: { id: 1, label: "New" },
            Processing: { id: 2, label: "Processing (assigned)" },
            Pending: { id: 4, label: "Pending" },
            Solved: { id: 5, label: "Solved" },
            Closed: { id: 6, label: "Closed" },
          };
          const statusInfo = statusMap[ticket.status] || { id: 1, label: "New" };

          const priorityMap = {
            "Very High": { id: 5, label: "Very High" },
            High: { id: 4, label: "High" },
            Medium: { id: 3, label: "Medium" },
            Low: { id: 2, label: "Low" },
            "Very Low": { id: 1, label: "Very Low" },
          };
          const priorityInfo = priorityMap[ticket.priority] || {
            id: 3,
            label: "Medium",
          };

          return {
            ...ticket,
            id: ticket.id,
            name: ticket.title || ticket.name || `Solman Ticket #${ticket.id}`,
            content: ticket.description || ticket.content || "",
            status_id: statusInfo.id,
            status_label: statusInfo.label,
            priority_id: priorityInfo.id,
            priority_label: priorityInfo.label,
            itilcategory_label: ticket.category || "Uncategorized",
            _source: "solman",
            _is_solman: true,
            created_at: ticket.created_at || new Date().toISOString(),
            updated_at: ticket.updated_at || ticket.created_at,
          };
        };

        const normalizedSolmanTickets = solmanTicketsData.map(normalizeSolmanTicket);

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
            canUserViewTicket(user, ticket)
          );
        }

        allTicketsData.sort((a, b) => {
          const dateA = new Date(a.created_at);
          const dateB = new Date(b.created_at);
          return dateB - dateA;
        });

        setAllTickets(allTicketsData);

        // Fetch SLA tracking
        const ticketIds = allTicketsData.map((t) => t.id).filter(Boolean);
        if (ticketIds.length > 0) {
          const batchSize = 100;
          const trackingMap = {};

          for (let i = 0; i < ticketIds.length; i += batchSize) {
            const batch = ticketIds.slice(i, i + batchSize);
            const { data } = await supabase
              .from("sla_tracking")
              .select(
                "ticket_id, response_deadline, response_status, responded_at, resolution_deadline, resolution_status, resolved_at"
              )
              .in("ticket_id", batch);

            if (data) {
              data.forEach((tracking) => {
                trackingMap[tracking.ticket_id] = tracking;
              });
            }
          }

          setSlaTrackingMap(trackingMap);
        }
      } catch (err) {
        console.error("Error loading tickets for charts:", err);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchTickets();
    }
  }, [userTeamId, userGroupId, userRole]);

  // Calculate key metrics
  const metrics = useMemo(() => {
    const total = allTickets.length;
    const active = allTickets.filter(
      (t) =>
        t.status_label === "New" ||
        t.status_label === "Processing (assigned)" ||
        t.status_label === "Processing (planned)" ||
        t.status_label === "Pending"
    ).length;
    const resolved = allTickets.filter(
      (t) => t.status_label === "Solved" || t.status_label === "Closed"
    ).length;
    const highPriority = allTickets.filter(
      (t) => t.priority_label === "Very High" || t.priority_label === "High"
    ).length;

    // Calculate SLA compliance
    const slaTickets = allTickets.filter((t) => slaTrackingMap[t.id]);
    const slaMet = slaTickets.filter(
      (t) => slaTrackingMap[t.id]?.resolution_status === "met"
    ).length;
    const slaBreached = slaTickets.filter(
      (t) => slaTrackingMap[t.id]?.resolution_status === "breached"
    ).length;
    const slaComplianceRate =
      slaTickets.length > 0
        ? ((slaMet / slaTickets.length) * 100).toFixed(1)
        : 0;

    // Calculate average resolution time
    const resolvedTickets = allTickets.filter(
      (t) => t.status_label === "Solved" || t.status_label === "Closed"
    );
    const resolutionTimes = resolvedTickets.map((t) => {
      const created = new Date(t.created_at);
      const updated = new Date(t.updated_at);
      return (updated - created) / (1000 * 60 * 60); // hours
    });
    const avgResolutionTime =
      resolutionTimes.length > 0
        ? (
            resolutionTimes.reduce((a, b) => a + b, 0) / resolutionTimes.length
          ).toFixed(1)
        : 0;

    return {
      total,
      active,
      resolved,
      highPriority,
      slaComplianceRate,
      avgResolutionTime,
      slaBreached,
    };
  }, [allTickets, slaTrackingMap]);

  // Calculate additional metrics - MUST be before early return to follow Rules of Hooks
  const additionalMetrics = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayTickets = allTickets.filter((t) => {
      const created = new Date(t.created_at);
      created.setHours(0, 0, 0, 0);
      return created.getTime() === today.getTime();
    }).length;

    const thisWeek = new Date();
    thisWeek.setDate(thisWeek.getDate() - 7);
    const weekTickets = allTickets.filter(
      (t) => new Date(t.created_at) >= thisWeek
    ).length;

    const pendingTickets = allTickets.filter(
      (t) => t.status_label === "Pending"
    ).length;

    const avgResponseTime = allTickets
      .filter((t) => slaTrackingMap[t.id]?.responded_at)
      .map((t) => {
        const created = new Date(t.created_at);
        const responded = new Date(slaTrackingMap[t.id].responded_at);
        return (responded - created) / (1000 * 60); // minutes
      });
    const avgResponse = avgResponseTime.length > 0
      ? (avgResponseTime.reduce((a, b) => a + b, 0) / avgResponseTime.length).toFixed(0)
      : 0;

    const overdueTickets = allTickets.filter((t) => {
      const tracking = slaTrackingMap[t.id];
      return tracking && tracking.resolution_status === "breached";
    }).length;

    return {
      todayTickets,
      weekTickets,
      pendingTickets,
      avgResponse,
      overdueTickets,
    };
  }, [allTickets, slaTrackingMap]);

  if (loading) {
    return (
      <div className="mb-8 flex items-center justify-center h-64 bg-white/80 backdrop-blur-xl rounded-xl border border-white/20">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          <p className="mt-2 text-gray-500">Loading charts...</p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-4 space-y-3"
    >
      {/* Key Metrics Cards - Top Section - More Compact */}
      <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-11 gap-2">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="bg-gradient-to-br from-blue-50 to-blue-100/50 backdrop-blur-xl rounded-lg border border-blue-200/50 shadow-md p-2.5"
        >
          <div className="flex items-center justify-between mb-1">
            <div className="p-1 bg-blue-500/10 rounded">
              <Activity className="w-3.5 h-3.5 text-blue-600" />
            </div>
          </div>
          <div className="text-lg font-bold text-gray-900">{metrics.total}</div>
          <div className="text-[10px] text-gray-600 font-medium">Total</div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.15 }}
          className="bg-gradient-to-br from-amber-50 to-amber-100/50 backdrop-blur-xl rounded-lg border border-amber-200/50 shadow-md p-2.5"
        >
          <div className="flex items-center justify-between mb-1">
            <div className="p-1 bg-amber-500/10 rounded">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
            </div>
          </div>
          <div className="text-lg font-bold text-gray-900">{metrics.active}</div>
          <div className="text-[10px] text-gray-600 font-medium">Active</div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="bg-gradient-to-br from-emerald-50 to-emerald-100/50 backdrop-blur-xl rounded-lg border border-emerald-200/50 shadow-md p-2.5"
        >
          <div className="flex items-center justify-between mb-1">
            <div className="p-1 bg-emerald-500/10 rounded">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            </div>
          </div>
          <div className="text-lg font-bold text-gray-900">{metrics.resolved}</div>
          <div className="text-[10px] text-gray-600 font-medium">Resolved</div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.25 }}
          className="bg-gradient-to-br from-rose-50 to-rose-100/50 backdrop-blur-xl rounded-lg border border-rose-200/50 shadow-md p-2.5"
        >
          <div className="flex items-center justify-between mb-1">
            <div className="p-1 bg-rose-500/10 rounded">
              <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
            </div>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {metrics.highPriority}
          </div>
          <div className="text-[10px] text-gray-600 font-medium">High Priority</div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="bg-gradient-to-br from-indigo-50 to-indigo-100/50 backdrop-blur-xl rounded-lg border border-indigo-200/50 shadow-md p-2.5"
        >
          <div className="flex items-center justify-between mb-1">
            <div className="p-1 bg-indigo-500/10 rounded">
              <Target className="w-3.5 h-3.5 text-indigo-600" />
            </div>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {metrics.slaComplianceRate}%
          </div>
          <div className="text-[10px] text-gray-600 font-medium">SLA</div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.35 }}
          className="bg-gradient-to-br from-purple-50 to-purple-100/50 backdrop-blur-xl rounded-lg border border-purple-200/50 shadow-md p-2.5"
        >
          <div className="flex items-center justify-between mb-1">
            <div className="p-1 bg-purple-500/10 rounded">
              <TrendingUp className="w-3.5 h-3.5 text-purple-600" />
            </div>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {metrics.avgResolutionTime}h
          </div>
          <div className="text-[10px] text-gray-600 font-medium">Avg Res</div>
        </motion.div>

        {/* Additional Metrics */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.4 }}
          className="bg-gradient-to-br from-cyan-50 to-cyan-100/50 backdrop-blur-xl rounded-lg border border-cyan-200/50 shadow-md p-2.5"
        >
          <div className="flex items-center justify-between mb-1">
            <div className="p-1 bg-cyan-500/10 rounded">
              <Activity className="w-3.5 h-3.5 text-cyan-600" />
            </div>
          </div>
          <div className="text-lg font-bold text-gray-900">{additionalMetrics.todayTickets}</div>
          <div className="text-[10px] text-gray-600 font-medium">Today</div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.45 }}
          className="bg-gradient-to-br from-violet-50 to-violet-100/50 backdrop-blur-xl rounded-lg border border-violet-200/50 shadow-md p-2.5"
        >
          <div className="flex items-center justify-between mb-1">
            <div className="p-1 bg-violet-500/10 rounded">
              <TrendingUp className="w-3.5 h-3.5 text-violet-600" />
            </div>
          </div>
          <div className="text-lg font-bold text-gray-900">{additionalMetrics.weekTickets}</div>
          <div className="text-[10px] text-gray-600 font-medium">This Week</div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5 }}
          className="bg-gradient-to-br from-orange-50 to-orange-100/50 backdrop-blur-xl rounded-lg border border-orange-200/50 shadow-md p-2.5"
        >
          <div className="flex items-center justify-between mb-1">
            <div className="p-1 bg-orange-500/10 rounded">
              <Clock className="w-3.5 h-3.5 text-orange-600" />
            </div>
          </div>
          <div className="text-lg font-bold text-gray-900">{additionalMetrics.pendingTickets}</div>
          <div className="text-[10px] text-gray-600 font-medium">Pending</div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.55 }}
          className="bg-gradient-to-br from-teal-50 to-teal-100/50 backdrop-blur-xl rounded-lg border border-teal-200/50 shadow-md p-2.5"
        >
          <div className="flex items-center justify-between mb-1">
            <div className="p-1 bg-teal-500/10 rounded">
              <Clock className="w-3.5 h-3.5 text-teal-600" />
            </div>
          </div>
          <div className="text-lg font-bold text-gray-900">{additionalMetrics.avgResponse}m</div>
          <div className="text-[10px] text-gray-600 font-medium">Avg Response</div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.6 }}
          className="bg-gradient-to-br from-red-50 to-red-100/50 backdrop-blur-xl rounded-lg border border-red-200/50 shadow-md p-2.5"
        >
          <div className="flex items-center justify-between mb-1">
            <div className="p-1 bg-red-500/10 rounded">
              <AlertCircle className="w-3.5 h-3.5 text-red-600" />
            </div>
          </div>
          <div className="text-lg font-bold text-gray-900">{additionalMetrics.overdueTickets}</div>
          <div className="text-[10px] text-gray-600 font-medium">Overdue</div>
        </motion.div>
      </div>

      {/* Time Range Selector with Section Header - More Compact */}
      <div className="flex items-center justify-between py-1">
        <div>
          <h2 className="text-base font-bold text-gray-900">Analytics Overview</h2>
          <p className="text-xs text-gray-600">
            Comprehensive insights into your ticket management
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <label className="text-xs font-medium text-gray-700">Range:</label>
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="px-2 py-1 border border-gray-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
          >
            <option value="24h">24h</option>
            <option value="7days">7d</option>
            <option value="30days">30d</option>
            <option value="all">All</option>
          </select>
        </div>
      </div>

      {/* Featured Chart - Tickets Over Time (Full Width) - More Compact */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="relative bg-gradient-to-br from-white via-blue-50/30 to-indigo-50/20 backdrop-blur-xl rounded-xl border border-blue-200/50 shadow-lg p-4 overflow-hidden group"
      >
        {/* Decorative gradient overlay */}
        <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-br from-blue-400/10 to-indigo-400/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2"></div>
        
        <div className="relative mb-2">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
              <div className="p-1 bg-blue-500/10 rounded">
                <TrendingUp className="w-4 h-4 text-blue-600" />
              </div>
              Ticket Creation Trends
            </h3>
          </div>
          <p className="text-xs text-gray-600 ml-6">
            Track ticket volume over time to identify patterns and peak periods
          </p>
        </div>
        <div className="relative h-56">
          <TicketsOverTimeChart tickets={allTickets} timeRange={timeRange} />
        </div>
      </motion.div>

      {/* Distribution Charts Section - More Compact */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gray-300 to-transparent"></div>
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5 whitespace-nowrap">
            <Activity className="w-4 h-4 text-indigo-600" />
            Distribution Analysis
          </h3>
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gray-300 to-transparent"></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {/* Status Distribution */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="relative bg-white/90 backdrop-blur-xl rounded-lg border border-indigo-200/30 shadow-md p-3 hover:shadow-lg hover:border-indigo-300/50 transition-all group overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-400/5 rounded-full blur-xl -translate-y-1/2 translate-x-1/2"></div>
            <div className="relative">
              <h4 className="text-xs font-semibold text-gray-900 mb-0.5 flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-500"></div>
                Status Breakdown
              </h4>
              <p className="text-[10px] text-gray-500 mb-2">Current ticket statuses</p>
              <div className="h-48">
                <StatusDistributionChart tickets={allTickets} />
              </div>
            </div>
          </motion.div>

          {/* Priority Distribution */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55 }}
            className="relative bg-white/90 backdrop-blur-xl rounded-lg border border-rose-200/30 shadow-md p-3 hover:shadow-lg hover:border-rose-300/50 transition-all group overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-24 h-24 bg-rose-400/5 rounded-full blur-xl -translate-y-1/2 translate-x-1/2"></div>
            <div className="relative">
              <h4 className="text-xs font-semibold text-gray-900 mb-0.5 flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-rose-500"></div>
                Priority Levels
              </h4>
              <p className="text-[10px] text-gray-500 mb-2">Urgency distribution</p>
              <div className="h-48">
                <PriorityDistributionChart tickets={allTickets} />
              </div>
            </div>
          </motion.div>

          {/* Source Distribution */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="relative bg-white/90 backdrop-blur-xl rounded-lg border border-purple-200/30 shadow-md p-3 hover:shadow-lg hover:border-purple-300/50 transition-all group overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-24 h-24 bg-purple-400/5 rounded-full blur-xl -translate-y-1/2 translate-x-1/2"></div>
            <div className="relative">
              <h4 className="text-xs font-semibold text-gray-900 mb-0.5 flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-purple-500"></div>
                Source Channels
              </h4>
              <p className="text-[10px] text-gray-500 mb-2">Ticket origin breakdown</p>
              <div className="h-48">
                <SourceDistributionChart tickets={allTickets} />
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Performance Metrics Section - More Compact */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gray-300 to-transparent"></div>
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5 whitespace-nowrap">
            <Target className="w-4 h-4 text-emerald-600" />
            Performance Metrics
          </h3>
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gray-300 to-transparent"></div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* SLA Compliance */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.65 }}
            className="relative bg-gradient-to-br from-emerald-50/50 via-white to-emerald-50/30 backdrop-blur-xl rounded-lg border border-emerald-200/50 shadow-md p-3 hover:shadow-lg hover:border-emerald-300/70 transition-all overflow-hidden group"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-400/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2"></div>
            <div className="relative">
              <div className="mb-2">
                <h4 className="text-xs font-semibold text-gray-900 mb-0.5 flex items-center gap-1.5">
                  <div className="p-1 bg-emerald-500/10 rounded">
                    <Target className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                  SLA Compliance
                </h4>
                <p className="text-[10px] text-gray-600 ml-5">
                  Track service level agreement adherence
                </p>
              </div>
              <div className="h-56">
                <SLAComplianceChart
                  tickets={allTickets}
                  slaTrackingMap={slaTrackingMap}
                />
              </div>
            </div>
          </motion.div>

          {/* Resolution Time */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7 }}
            className="relative bg-gradient-to-br from-blue-50/50 via-white to-blue-50/30 backdrop-blur-xl rounded-lg border border-blue-200/50 shadow-md p-3 hover:shadow-lg hover:border-blue-300/70 transition-all overflow-hidden group"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-400/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2"></div>
            <div className="relative">
              <div className="mb-2">
                <h4 className="text-xs font-semibold text-gray-900 mb-0.5 flex items-center gap-1.5">
                  <div className="p-1 bg-blue-500/10 rounded">
                    <Clock className="w-3.5 h-3.5 text-blue-600" />
                  </div>
                  Resolution Performance
                </h4>
                <p className="text-[10px] text-gray-600 ml-5">
                  Average resolution time by category
                </p>
              </div>
              <div className="h-56">
                <ResolutionTimeChart tickets={allTickets} />
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

