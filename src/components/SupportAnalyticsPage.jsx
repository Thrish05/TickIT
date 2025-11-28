"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  BarChart3,
  RefreshCw,
  TrendingUp,
  CheckCircle2,
  Clock,
  AlertCircle,
  Ticket,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { getUser } from "@/lib/auth";
import NotificationBell from "./NotificationBell";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./ui/chart";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Pie,
  PieChart,
  Cell,
  XAxis,
  YAxis,
  Line,
  LineChart,
  ComposedChart,
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Legend,
  Treemap,
} from "recharts";

const COLORS = {
  status: {
    1: "hsl(217, 91%, 60%)", // New - Blue
    2: "hsl(38, 92%, 50%)", // Processing - Amber
    4: "hsl(25, 95%, 53%)", // Pending - Orange
    5: "hsl(142, 71%, 45%)", // Solved - Green
    6: "hsl(220, 13%, 46%)", // Closed - Gray
  },
  priority: {
    1: "hsl(210, 40%, 80%)", // Very Low
    2: "hsl(210, 40%, 70%)", // Low
    3: "hsl(38, 92%, 50%)", // Medium
    4: "hsl(25, 95%, 53%)", // High
    5: "hsl(0, 84%, 60%)", // Very High
  },
};

const getStatusLabel = (statusId) => {
  const labels = {
    1: "New",
    2: "Processing",
    4: "Pending",
    5: "Solved",
    6: "Closed",
  };
  return labels[statusId] || "Unknown";
};

const getPriorityLabel = (priorityId) => {
  const priorities = {
    1: "Very Low",
    2: "Low",
    3: "Medium",
    4: "High",
    5: "Very High",
  };
  return priorities[priorityId] || "Medium";
};

export default function SupportAnalyticsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [myTickets, setMyTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const currentUser = getUser();
    setUser(currentUser);
  }, []);

  // Fetch my assigned tickets - same logic as My Tickets page
  const fetchTickets = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);

      const userId = user.user_id;
      const userEmail = user.email;
      const username = user.username;

      // Fetch tickets from ticket_details table
      let allTicketDetails = [];
      try {
        const result = await supabase
          .from("ticket_details")
          .select("*")
          .order("created_at", { ascending: false });

        allTicketDetails = result.data || [];
      } catch (err) {
        console.error("Error fetching ticket_details:", err);
      }

      // Filter tickets assigned to this user
      const myAssignedTickets = (allTicketDetails || []).filter((ticket) => {
        const assignedTo = ticket._users_id_assign;
        const assignedToStr = String(assignedTo || "");
        return (
          assignedToStr === String(userId) ||
          assignedToStr === String(userEmail) ||
          assignedToStr === String(username)
        );
      });

      // Fetch Solman tickets
      const { data: allSolmanTickets } = await supabase
        .from("solman_tickets")
        .select("*")
        .order("created_at", { ascending: false });

      // Filter Solman tickets by assigned_to matching current user
      const userGlpiId = user.glpi_id ? String(user.glpi_id) : null;
      const solmanTickets = (allSolmanTickets || []).filter((ticket) => {
        const assignedTo = ticket.assigned_to;
        if (!assignedTo) return false;

        const assignedToStr = String(assignedTo).toLowerCase();
        return (
          assignedToStr === String(userId).toLowerCase() ||
          assignedToStr === String(userEmail).toLowerCase() ||
          assignedToStr === String(username).toLowerCase() ||
          (userGlpiId && assignedToStr === userGlpiId.toLowerCase())
        );
      });

      // Normalize solman tickets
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
      }));

      // Merge both ticket sources
      const allTickets = [
        ...(myAssignedTickets || []),
        ...normalizedSolmanTickets,
      ];

      setMyTickets(allTickets);
    } catch (error) {
      console.error("Error fetching tickets:", error);
      setMyTickets([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (mounted && user) {
      fetchTickets();
    }
  }, [mounted, user, fetchTickets]);

  // Calculate statistics
  const stats = useMemo(() => {
    const total = myTickets.length;
    const newTickets = myTickets.filter((t) => t.status_id === 1).length;
    const processing = myTickets.filter((t) => t.status_id === 2).length;
    const pending = myTickets.filter((t) => t.status_id === 4).length;
    const solved = myTickets.filter((t) => t.status_id === 5).length;
    const closed = myTickets.filter((t) => t.status_id === 6).length;
    const resolved = solved + closed;
    const openTickets = newTickets + processing + pending;
    const resolutionRate = total > 0 ? ((resolved / total) * 100).toFixed(1) : 0;

    return {
      total,
      newTickets,
      processing,
      pending,
      solved,
      closed,
      resolved,
      openTickets,
      resolutionRate,
    };
  }, [myTickets]);

  // Tickets by status chart data
  const statusChartData = useMemo(() => {
    const statusCounts = {
      1: 0, // New
      2: 0, // Processing
      4: 0, // Pending
      5: 0, // Solved
      6: 0, // Closed
    };

    myTickets.forEach((ticket) => {
      const statusId = ticket.status_id;
      if (statusCounts[statusId] !== undefined) {
        statusCounts[statusId]++;
      }
    });

    return Object.entries(statusCounts).map(([statusId, count]) => ({
      name: getStatusLabel(Number(statusId)),
      value: count,
      statusId: Number(statusId),
    }));
  }, [myTickets]);

  // Tickets by priority chart data
  const priorityChartData = useMemo(() => {
    const priorityCounts = {
      1: 0, // Very Low
      2: 0, // Low
      3: 0, // Medium
      4: 0, // High
      5: 0, // Very High
    };

    myTickets.forEach((ticket) => {
      const priorityId = ticket.priority_id || 3;
      if (priorityCounts[priorityId] !== undefined) {
        priorityCounts[priorityId]++;
      }
    });

    return Object.entries(priorityCounts).map(([priorityId, count]) => ({
      name: getPriorityLabel(Number(priorityId)),
      value: count,
      priorityId: Number(priorityId),
    }));
  }, [myTickets]);

  // Tickets by source chart data
  const sourceChartData = useMemo(() => {
    const sourceCounts = {};

    myTickets.forEach((ticket) => {
      const source =
        ticket.requesttypes_label ||
        (ticket.requesttypes_id === 2
          ? "Email"
          : ticket.requesttypes_id === 7
          ? "Chat"
          : ticket.requesttypes_id === 8
          ? "Web"
          : ticket.requesttypes_id === 9
          ? "Solman"
          : "Other");
      sourceCounts[source] = (sourceCounts[source] || 0) + 1;
    });

    return Object.entries(sourceCounts).map(([name, value]) => ({
      name,
      value,
    }));
  }, [myTickets]);

  // Tickets over time chart data (last 30 days)
  const timeSeriesData = useMemo(() => {
    const last30Days = [];
    const today = new Date();
    
    // Initialize last 30 days with 0 counts
    for (let i = 29; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      last30Days.push({
        date: date.toISOString().split("T")[0],
        created: 0,
        resolved: 0,
      });
    }

    // Count tickets created and resolved per day
    myTickets.forEach((ticket) => {
      if (ticket.created_at) {
        const createdDate = new Date(ticket.created_at);
        createdDate.setHours(0, 0, 0, 0);
        const dateStr = createdDate.toISOString().split("T")[0];
        
        const dayData = last30Days.find((d) => d.date === dateStr);
        if (dayData) {
          dayData.created++;
        }
      }

      if (ticket.status_id === 5 || ticket.status_id === 6) {
        const resolvedDate = ticket.updated_at
          ? new Date(ticket.updated_at)
          : ticket.created_at
          ? new Date(ticket.created_at)
          : null;
        
        if (resolvedDate) {
          resolvedDate.setHours(0, 0, 0, 0);
          const dateStr = resolvedDate.toISOString().split("T")[0];
          
          const dayData = last30Days.find((d) => d.date === dateStr);
          if (dayData) {
            dayData.resolved++;
          }
        }
      }
    });

    return last30Days;
  }, [myTickets]);

  // Category chart data for treemap
  const categoryChartData = useMemo(() => {
    const categoryCounts = {};

    myTickets.forEach((ticket) => {
      const category = ticket.itilcategory_label || "Uncategorized";
      categoryCounts[category] = (categoryCounts[category] || 0) + 1;
    });

    return Object.entries(categoryCounts).map(([name, value]) => ({
      name,
      value,
      fill: COLORS.status[Math.min(Math.floor(value / 2) + 1, 6)] || "hsl(220, 13%, 46%)",
    }));
  }, [myTickets]);

  // Radar chart data for status distribution
  const radarChartData = useMemo(() => {
    const statusCounts = {
      New: 0,
      Processing: 0,
      Pending: 0,
      Solved: 0,
      Closed: 0,
    };

    myTickets.forEach((ticket) => {
      const statusLabel = getStatusLabel(ticket.status_id);
      if (statusCounts.hasOwnProperty(statusLabel)) {
        statusCounts[statusLabel]++;
      }
    });

    return Object.entries(statusCounts).map(([subject, value]) => ({
      subject,
      value,
      fullMark: Math.max(...Object.values(statusCounts), 1),
    }));
  }, [myTickets]);

  // Radial bar chart data for priority
  const radialBarChartData = useMemo(() => {
    const priorityCounts = {
      1: 0, // Very Low
      2: 0, // Low
      3: 0, // Medium
      4: 0, // High
      5: 0, // Very High
    };

    myTickets.forEach((ticket) => {
      const priorityId = ticket.priority_id || 3;
      if (priorityCounts[priorityId] !== undefined) {
        priorityCounts[priorityId]++;
      }
    });

    const maxCount = Math.max(...Object.values(priorityCounts), 1);

    return Object.entries(priorityCounts).map(([priorityId, count]) => ({
      name: getPriorityLabel(Number(priorityId)),
      value: count,
      fill: COLORS.priority[Number(priorityId)] || "hsl(38, 92%, 50%)",
      max: maxCount,
    }));
  }, [myTickets]);

  const chartConfig = {
    created: {
      label: "Created",
      color: "hsl(217, 91%, 60%)",
    },
    resolved: {
      label: "Resolved",
      color: "hsl(142, 71%, 45%)",
    },
    total: {
      label: "Total",
      color: "hsl(217, 91%, 60%)",
    },
    open: {
      label: "Open",
      color: "hsl(25, 95%, 53%)",
    },
  };

  const getCurrentPageTitle = () => "Analytics";

  return (
    <div className="h-screen bg-background flex flex-col">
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

          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-7xl mx-auto space-y-6">
              {/* Summary Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      Total Tickets
                    </CardTitle>
                    <Ticket className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stats.total}</div>
                    <p className="text-xs text-muted-foreground">
                      All assigned tickets
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      Open Tickets
                    </CardTitle>
                    <AlertCircle className="h-4 w-4 text-amber-500" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stats.openTickets}</div>
                    <p className="text-xs text-muted-foreground">
                      {stats.newTickets} new, {stats.processing} processing, {stats.pending} pending
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      Resolved
                    </CardTitle>
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stats.resolved}</div>
                    <p className="text-xs text-muted-foreground">
                      {stats.resolutionRate}% resolution rate
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      In Progress
                    </CardTitle>
                    <Clock className="h-4 w-4 text-blue-500" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stats.processing}</div>
                    <p className="text-xs text-muted-foreground">
                      Currently being worked on
                    </p>
                  </CardContent>
                </Card>
              </div>

              {loading ? (
                <div className="flex justify-center items-center h-64">
                  <RefreshCw className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
              ) : myTickets.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12">
                    <BarChart3 className="w-16 h-16 text-muted-foreground mb-4" />
                    <p className="text-lg font-medium text-foreground mb-1">
                      No tickets found
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Tickets assigned to you will appear here
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <>
                  {/* Line Chart - Tickets Over Time */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Tickets Over Time - Line Chart (Last 30 Days)</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ChartContainer config={chartConfig} className="h-[300px]">
                        <LineChart data={timeSeriesData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} />
                          <XAxis
                            dataKey="date"
                            tickLine={false}
                            axisLine={false}
                            tickMargin={8}
                            tickFormatter={(value) => {
                              const date = new Date(value);
                              return date.toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                              });
                            }}
                          />
                          <YAxis tickLine={false} axisLine={false} />
                          <ChartTooltip
                            cursor={{ stroke: "hsl(217, 91%, 60%)", strokeWidth: 1 }}
                            content={
                              <ChartTooltipContent
                                labelFormatter={(value) => {
                                  return new Date(value).toLocaleDateString(
                                    "en-US",
                                    {
                                      month: "short",
                                      day: "numeric",
                                      year: "numeric",
                                    }
                                  );
                                }}
                              />
                            }
                          />
                          <Legend />
                          <Line
                            type="monotone"
                            dataKey="created"
                            stroke="var(--color-created)"
                            strokeWidth={2}
                            dot={{ r: 4 }}
                            activeDot={{ r: 6 }}
                            name="Created"
                          />
                          <Line
                            type="monotone"
                            dataKey="resolved"
                            stroke="var(--color-resolved)"
                            strokeWidth={2}
                            dot={{ r: 4 }}
                            activeDot={{ r: 6 }}
                            name="Resolved"
                          />
                        </LineChart>
                      </ChartContainer>
                    </CardContent>
                  </Card>

                  {/* Composed Chart - Combined Bar and Line */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Ticket Trends - Composed Chart (Last 30 Days)</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ChartContainer config={chartConfig} className="h-[300px]">
                        <ComposedChart data={timeSeriesData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} />
                          <XAxis
                            dataKey="date"
                            tickLine={false}
                            axisLine={false}
                            tickMargin={8}
                            tickFormatter={(value) => {
                              const date = new Date(value);
                              return date.toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                              });
                            }}
                          />
                          <YAxis yAxisId="left" tickLine={false} axisLine={false} />
                          <YAxis yAxisId="right" orientation="right" tickLine={false} axisLine={false} />
                          <ChartTooltip
                            cursor={{ stroke: "hsl(217, 91%, 60%)", strokeWidth: 1 }}
                            content={
                              <ChartTooltipContent
                                labelFormatter={(value) => {
                                  return new Date(value).toLocaleDateString(
                                    "en-US",
                                    {
                                      month: "short",
                                      day: "numeric",
                                      year: "numeric",
                                    }
                                  );
                                }}
                              />
                            }
                          />
                          <Legend />
                          <Bar yAxisId="left" dataKey="created" fill="var(--color-created)" radius={[4, 4, 0, 0]} name="Created" />
                          <Line
                            yAxisId="right"
                            type="monotone"
                            dataKey="resolved"
                            stroke="var(--color-resolved)"
                            strokeWidth={2}
                            dot={{ r: 4 }}
                            name="Resolved"
                          />
                        </ComposedChart>
                      </ChartContainer>
                    </CardContent>
                  </Card>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Radar Chart - Status Distribution */}
                    <Card>
                      <CardHeader>
                        <CardTitle>Status Distribution - Radar Chart</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ChartContainer
                          config={{
                            status: { label: "Status" },
                          }}
                          className="h-[300px]"
                        >
                          <RadarChart data={radarChartData}>
                            <PolarGrid />
                            <PolarAngleAxis dataKey="subject" />
                            <PolarRadiusAxis angle={90} domain={[0, 'dataMax']} />
                            <Radar
                              name="Tickets"
                              dataKey="value"
                              stroke="var(--color-primary)"
                              fill="var(--color-primary)"
                              fillOpacity={0.6}
                            />
                            <ChartTooltip content={<ChartTooltipContent />} />
                          </RadarChart>
                        </ChartContainer>
                      </CardContent>
                    </Card>

                    {/* Radial Bar Chart - Priority */}
                    <Card>
                      <CardHeader>
                        <CardTitle>Priority Distribution - Radial Bar Chart</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ChartContainer
                          config={{
                            priority: { label: "Priority" },
                          }}
                          className="h-[300px]"
                        >
                          <RadialBarChart
                            cx="50%"
                            cy="50%"
                            innerRadius="20%"
                            outerRadius="80%"
                            data={radialBarChartData}
                            startAngle={90}
                            endAngle={-270}
                          >
                            <PolarGrid />
                            <RadialBar
                              dataKey="value"
                              cornerRadius={4}
                              fill={(entry) => entry.fill}
                            />
                            <ChartTooltip
                              content={<ChartTooltipContent />}
                            />
                            <Legend
                              iconSize={12}
                              layout="vertical"
                              verticalAlign="middle"
                              align="right"
                            />
                          </RadialBarChart>
                        </ChartContainer>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Pie Chart - Status */}
                    <Card>
                      <CardHeader>
                        <CardTitle>Tickets by Status - Pie Chart</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ChartContainer
                          config={{
                            status: { label: "Status" },
                          }}
                          className="h-[300px]"
                        >
                          <PieChart>
                            <Pie
                              data={statusChartData}
                              cx="50%"
                              cy="45%"
                              labelLine={false}
                              label={(entry) => {
                                // Only show label if percentage is >= 5% to avoid overlapping
                                return entry.percent >= 0.05 
                                  ? `${entry.name}: ${(entry.percent * 100).toFixed(0)}%`
                                  : '';
                              }}
                              outerRadius={80}
                              fill="#8884d8"
                              dataKey="value"
                            >
                              {statusChartData.map((entry, index) => (
                                <Cell
                                  key={`cell-${index}`}
                                  fill={
                                    COLORS.status[entry.statusId] ||
                                    "hsl(220, 13%, 46%)"
                                  }
                                />
                              ))}
                            </Pie>
                            <ChartTooltip
                              content={<ChartTooltipContent />}
                            />
                            <Legend
                              verticalAlign="bottom"
                              height={36}
                              formatter={(value, entry) => {
                                const data = statusChartData.find(d => d.name === value);
                                return data ? `${value} (${data.value})` : value;
                              }}
                            />
                          </PieChart>
                        </ChartContainer>
                      </CardContent>
                    </Card>

                    {/* Bar Chart - Priority */}
                    <Card>
                      <CardHeader>
                        <CardTitle>Tickets by Priority - Bar Chart</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ChartContainer
                          config={{
                            priority: { label: "Priority" },
                          }}
                          className="h-[300px]"
                        >
                          <BarChart data={priorityChartData}>
                            <CartesianGrid vertical={false} />
                            <XAxis
                              dataKey="name"
                              tickLine={false}
                              axisLine={false}
                            />
                            <YAxis tickLine={false} axisLine={false} />
                            <ChartTooltip
                              cursor={false}
                              content={<ChartTooltipContent />}
                            />
                            <Bar
                              dataKey="value"
                              radius={[4, 4, 0, 0]}
                            >
                              {priorityChartData.map((entry, index) => (
                                <Cell
                                  key={`cell-${index}`}
                                  fill={
                                    COLORS.priority[entry.priorityId] ||
                                    "hsl(38, 92%, 50%)"
                                  }
                                />
                              ))}
                            </Bar>
                          </BarChart>
                        </ChartContainer>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Treemap - Category Distribution */}
                  {categoryChartData.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Category Distribution - Treemap</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ChartContainer
                          config={{
                            category: { label: "Category" },
                          }}
                          className="h-[300px]"
                        >
                          <Treemap
                            data={categoryChartData}
                            dataKey="value"
                            aspectRatio={4/3}
                            stroke="#fff"
                            content={(props) => {
                              const { x, y, width, height, payload, root } = props;
                              
                              // Handle undefined payload or root
                              if (!payload && !root) {
                                return null;
                              }
                              
                              const data = payload || (root && root.payload) || {};
                              const fillColor = data.fill || "hsl(220, 13%, 46%)";
                              const name = data.name || "Unknown";
                              const value = data.value || 0;
                              
                              // Only render if we have valid dimensions
                              if (!width || !height || width < 10 || height < 10) {
                                return null;
                              }
                              
                              return (
                                <g>
                                  <rect
                                    x={x}
                                    y={y}
                                    width={width}
                                    height={height}
                                    fill={fillColor}
                                    stroke="#fff"
                                  />
                                  <text
                                    x={x + width / 2}
                                    y={y + height / 2}
                                    textAnchor="middle"
                                    fill="#fff"
                                    fontSize={14}
                                    fontWeight="bold"
                                  >
                                    {name}
                                  </text>
                                  <text
                                    x={x + width / 2}
                                    y={y + height / 2 + 16}
                                    textAnchor="middle"
                                    fill="#fff"
                                    fontSize={12}
                                  >
                                    {value}
                                  </text>
                                </g>
                              );
                            }}
                          />
                        </ChartContainer>
                      </CardContent>
                    </Card>
                  )}

                  {/* Area Chart - Tickets Over Time */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Tickets Over Time - Area Chart (Last 30 Days)</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ChartContainer config={chartConfig} className="h-[300px]">
                        <AreaChart data={timeSeriesData}>
                          <defs>
                            <linearGradient
                              id="fillCreated"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="5%"
                                stopColor="var(--color-created)"
                                stopOpacity={0.8}
                              />
                              <stop
                                offset="95%"
                                stopColor="var(--color-created)"
                                stopOpacity={0.1}
                              />
                            </linearGradient>
                            <linearGradient
                              id="fillResolved"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="5%"
                                stopColor="var(--color-resolved)"
                                stopOpacity={0.8}
                              />
                              <stop
                                offset="95%"
                                stopColor="var(--color-resolved)"
                                stopOpacity={0.1}
                              />
                            </linearGradient>
                          </defs>
                          <CartesianGrid vertical={false} />
                          <XAxis
                            dataKey="date"
                            tickLine={false}
                            axisLine={false}
                            tickMargin={8}
                            tickFormatter={(value) => {
                              const date = new Date(value);
                              return date.toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                              });
                            }}
                          />
                          <YAxis tickLine={false} axisLine={false} />
                          <ChartTooltip
                            cursor={false}
                            content={
                              <ChartTooltipContent
                                labelFormatter={(value) => {
                                  return new Date(value).toLocaleDateString(
                                    "en-US",
                                    {
                                      month: "short",
                                      day: "numeric",
                                      year: "numeric",
                                    }
                                  );
                                }}
                              />
                            }
                          />
                          <Legend />
                          <Area
                            dataKey="created"
                            type="natural"
                            fill="url(#fillCreated)"
                            stroke="var(--color-created)"
                            stackId="a"
                            name="Created"
                          />
                          <Area
                            dataKey="resolved"
                            type="natural"
                            fill="url(#fillResolved)"
                            stroke="var(--color-resolved)"
                            stackId="a"
                            name="Resolved"
                          />
                        </AreaChart>
                      </ChartContainer>
                    </CardContent>
                  </Card>

                  {/* Tickets by Source - Horizontal Bar */}
                  {sourceChartData.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Tickets by Source - Horizontal Bar Chart</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ChartContainer
                          config={{
                            source: { label: "Source" },
                          }}
                          className="h-[300px]"
                        >
                          <BarChart
                            layout="vertical"
                            data={sourceChartData}
                          >
                            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                            <XAxis type="number" tickLine={false} axisLine={false} />
                            <YAxis
                              dataKey="name"
                              type="category"
                              tickLine={false}
                              axisLine={false}
                              width={80}
                            />
                            <ChartTooltip
                              cursor={false}
                              content={<ChartTooltipContent />}
                            />
                            <Bar
                              dataKey="value"
                              radius={[0, 4, 4, 0]}
                            >
                              {sourceChartData.map((entry, index) => (
                                <Cell
                                  key={`cell-${index}`}
                                  fill={`hsl(${(index * 60) % 360}, 70%, 50%)`}
                                />
                              ))}
                            </Bar>
                          </BarChart>
                        </ChartContainer>
                      </CardContent>
                    </Card>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
  );
}
