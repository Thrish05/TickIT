"use client";

import React, { useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChartContainer } from "@/components/ui/chart";
import { Clock, TrendingDown, TrendingUp, Zap } from "lucide-react";

export function ResolutionQualityChart({ tickets = [] }) {
  // Calculate average resolution time over time
  const resolutionTimeTrend = useMemo(() => {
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
        resolvedTickets: [],
        avgHours: 0,
      });
    }

    // Get resolved tickets
    const resolvedTickets = tickets.filter((ticket) => {
      const status = ticket.status_label?.toLowerCase() || "";
      return status === "solved" || status === "closed";
    });

    // Group resolved tickets by date
    resolvedTickets.forEach((ticket) => {
      const resolvedDate = new Date(ticket.updated_at);
      resolvedDate.setHours(0, 0, 0, 0);
      const key = resolvedDate.toISOString().split("T")[0];

      if (buckets.has(key)) {
        const created = new Date(ticket.created_at);
        const updated = new Date(ticket.updated_at);
        const hours = (updated - created) / (1000 * 60 * 60);
        buckets.get(key).resolvedTickets.push(hours);
      }
    });

    // Calculate averages
    const result = Array.from(buckets.values()).map((bucket) => {
      if (bucket.resolvedTickets.length > 0) {
        const avg =
          bucket.resolvedTickets.reduce((a, b) => a + b, 0) /
          bucket.resolvedTickets.length;
        return {
          ...bucket,
          avgHours: parseFloat(avg.toFixed(1)),
        };
      }
      return {
        ...bucket,
        avgHours: 0,
      };
    });

    return result;
  }, [tickets]);

  // Calculate fastest and slowest resolution times
  const resolutionStats = useMemo(() => {
    const resolvedTickets = tickets.filter((ticket) => {
      const status = ticket.status_label?.toLowerCase() || "";
      return status === "solved" || status === "closed";
    });

    if (resolvedTickets.length === 0) {
      return {
        fastest: 0,
        slowest: 0,
        average: 0,
        count: 0,
      };
    }

    const times = resolvedTickets.map((ticket) => {
      const created = new Date(ticket.created_at);
      const updated = new Date(ticket.updated_at);
      return (updated - created) / (1000 * 60 * 60); // hours
    });

    const fastest = Math.min(...times);
    const slowest = Math.max(...times);
    const average = times.reduce((a, b) => a + b, 0) / times.length;

    return {
      fastest: parseFloat(fastest.toFixed(1)),
      slowest: parseFloat(slowest.toFixed(1)),
      average: parseFloat(average.toFixed(1)),
      count: resolvedTickets.length,
    };
  }, [tickets]);

  const chartConfig = {
    avgHours: {
      label: "Average Resolution Time",
      color: "var(--color-chart-1)",
    },
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2">
          Resolution Quality & Efficiency
        </h2>
        <p className="text-muted-foreground">
          Track resolution times and team efficiency improvements
        </p>
      </div>

      {/* Metric Boxes */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Fastest Resolution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-green-500" />
              <div className="text-2xl font-bold">
                {resolutionStats.fastest}h
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Best case resolution time
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Average Resolution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-500" />
              <div className="text-2xl font-bold">
                {resolutionStats.average}h
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Mean resolution time
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Slowest Resolution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-amber-500" />
              <div className="text-2xl font-bold">
                {resolutionStats.slowest}h
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Longest resolution time
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Line Chart: Average Resolution Time Trend */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <TrendingDown className="w-5 h-5 text-primary" />
            <CardTitle>Average Resolution Time Trend</CardTitle>
          </div>
          <CardDescription>
            Daily average resolution time over the last 30 days (
            {resolutionStats.count} resolved tickets)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={chartConfig} className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={resolutionTimeTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis
                  dataKey="date"
                  stroke="var(--muted-foreground)"
                  tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                />
                <YAxis
                  stroke="var(--muted-foreground)"
                  tick={{ fill: "var(--muted-foreground)" }}
                  label={{ value: "Hours", angle: -90, position: "insideLeft" }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (
                      active &&
                      payload &&
                      payload.length &&
                      payload[0].value > 0
                    ) {
                      return (
                        <div className="rounded-lg border bg-background p-2 shadow-sm">
                          <div className="font-medium">
                            {payload[0].payload.date}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            Avg: {payload[0].value} hours
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="avgHours"
                  stroke="var(--color-chart-1)"
                  strokeWidth={2}
                  dot={{ fill: "var(--color-chart-1)", r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </ChartContainer>
        </CardContent>
      </Card>
    </div>
  );
}
