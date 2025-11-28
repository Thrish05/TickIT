"use client";

import React, { useMemo } from "react";
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/chart";
import { TrendingUp, BarChart3, PieChart as PieChartIcon } from "lucide-react";

const COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
];

export function TicketVolumeAnalytics({ tickets = [] }) {
  // 1. Line Chart: Tickets per day/week/month
  const ticketsOverTime = useMemo(() => {
    const now = new Date();
    const buckets = new Map();

    // Create 30-day buckets
    for (let i = 29; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(now.getDate() - i);
      date.setHours(0, 0, 0, 0);
      const key = date.toISOString().split("T")[0];
      buckets.set(key, {
        date: date.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        count: 0,
      });
    }

    tickets.forEach((ticket) => {
      const ticketDate = new Date(ticket.created_at);
      ticketDate.setHours(0, 0, 0, 0);
      const key = ticketDate.toISOString().split("T")[0];
      if (buckets.has(key)) {
        buckets.get(key).count++;
      }
    });

    return Array.from(buckets.values());
  }, [tickets]);

  // 2. Bar Chart: Tickets by source (GLPI, Solman, Email, Chatbot)
  const ticketsBySource = useMemo(() => {
    const sourceCounts = {};

    tickets.forEach((ticket) => {
      const source = ticket._is_solman
        ? "Solman"
        : ticket.requesttypes_label || "GLPI";
      sourceCounts[source] = (sourceCounts[source] || 0) + 1;
    });

    return Object.entries(sourceCounts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [tickets]);

  // 3. Pie Chart: Tickets by domain (itilcategory_label)
  const ticketsByDomain = useMemo(() => {
    const domainCounts = {};

    tickets.forEach((ticket) => {
      const domain = ticket.itilcategory_label || "Uncategorized";
      domainCounts[domain] = (domainCounts[domain] || 0) + 1;
    });

    const data = Object.entries(domainCounts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10); // Top 10 domains

    return data;
  }, [tickets]);

  const lineChartConfig = {
    count: {
      label: "Tickets",
      color: "var(--color-chart-1)",
    },
  };

  const barChartConfig = {
    value: {
      label: "Tickets",
      color: "var(--color-chart-2)",
    },
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2">Ticket Volume Analytics</h2>
        <p className="text-muted-foreground">
          Track workload and demand trends over time
        </p>
      </div>

      {/* Line Chart: Tickets Over Time */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            <CardTitle>Tickets Per Day</CardTitle>
          </div>
          <CardDescription>
            Daily ticket creation trend over the last 30 days
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={lineChartConfig} className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={ticketsOverTime}>
                <defs>
                  <linearGradient id="fillTickets" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor="var(--color-chart-1)"
                      stopOpacity={0.8}
                    />
                    <stop
                      offset="95%"
                      stopColor="var(--color-chart-1)"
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
                  minTickGap={32}
                />
                <YAxis tickLine={false} axisLine={false} tickMargin={8} />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent indicator="dot" />}
                />
                <Area
                  type="natural"
                  dataKey="count"
                  stroke="var(--color-chart-1)"
                  fill="url(#fillTickets)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartContainer>
        </CardContent>
      </Card>

      {/* Bar Chart: Tickets by Source */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-primary" />
            <CardTitle>Tickets by Source</CardTitle>
          </div>
          <CardDescription>
            Distribution of tickets across different platforms
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={barChartConfig} className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={ticketsBySource}
                margin={{
                  left: 12,
                  right: 12,
                }}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="name"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                <YAxis tickLine={false} axisLine={false} tickMargin={8} />
                <ChartTooltip
                  cursor={false}
                  content={
                    <ChartTooltipContent indicator="dot" nameKey="source" />
                  }
                />
                <Bar
                  dataKey="value"
                  fill="var(--color-chart-2)"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        </CardContent>
      </Card>

      {/* Pie Chart: Tickets by Domain */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <PieChartIcon className="w-5 h-5 text-primary" />
            <CardTitle>Tickets by Domain</CardTitle>
          </div>
          <CardDescription>
            Distribution of tickets across different categories/domains
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={barChartConfig} className="h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={ticketsByDomain}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) =>
                    `${name} (${(percent * 100).toFixed(0)}%)`
                  }
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {ticketsByDomain.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={COLORS[index % COLORS.length]}
                    />
                  ))}
                </Pie>
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent hideLabel />}
                />
                <ChartLegend content={<ChartLegendContent />} />
              </PieChart>
            </ResponsiveContainer>
          </ChartContainer>
        </CardContent>
      </Card>
    </div>
  );
}
