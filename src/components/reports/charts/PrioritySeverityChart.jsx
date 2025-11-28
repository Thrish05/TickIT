"use client";

import React, { useMemo } from "react";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChartContainer } from "@/components/ui/chart";
import { AlertCircle, TrendingUp } from "lucide-react";

const PRIORITY_COLORS = {
  "Very High": "#dc2626", // red-600
  High: "#ea580c", // orange-600
  Medium: "#eab308", // yellow-600
  Low: "#84cc16", // lime-500
  "Very Low": "#22c55e", // green-500
};

export function PrioritySeverityChart({ tickets = [] }) {
  // Priority distribution
  const priorityDistribution = useMemo(() => {
    const counts = {};

    tickets.forEach((ticket) => {
      const priority = ticket.priority_label || "Medium";
      counts[priority] = (counts[priority] || 0) + 1;
    });

    return Object.entries(counts)
      .map(([name, value]) => ({
        name,
        value,
        color: PRIORITY_COLORS[name] || PRIORITY_COLORS["Medium"],
      }))
      .sort((a, b) => {
        const order = ["Very High", "High", "Medium", "Low", "Very Low"];
        return order.indexOf(a.name) - order.indexOf(b.name);
      });
  }, [tickets]);

  // Critical tickets count (Very High + High)
  const criticalCount = useMemo(() => {
    return tickets.filter((ticket) => {
      const priority = ticket.priority_label || "";
      return priority === "Very High" || priority === "High";
    }).length;
  }, [tickets]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2">
          Priority & Severity Insights
        </h2>
        <p className="text-muted-foreground">
          Understand ticket priority distribution and identify high-risk areas
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pie Chart: Priority Distribution */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-primary" />
              <CardTitle>Priority Distribution</CardTitle>
            </div>
            <CardDescription>
              Breakdown of tickets by priority level
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={{
                value: { label: "Tickets", color: "var(--color-chart-1)" },
              }}
              className="h-[350px]"
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={priorityDistribution}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) =>
                      percent > 0.05
                        ? `${name} (${(percent * 100).toFixed(0)}%)`
                        : ""
                    }
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {priorityDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="rounded-lg border bg-background p-2 shadow-sm">
                            <div className="font-medium">
                              {payload[0].payload.name}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {payload[0].value} tickets (
                              {(
                                (payload[0].value / tickets.length) *
                                100
                              ).toFixed(1)}
                              %)
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Bar Chart: Critical Tickets Count */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              <CardTitle>Priority Breakdown</CardTitle>
            </div>
            <CardDescription>
              Count of tickets by priority level
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="p-4 bg-red-50 dark:bg-red-950/20 rounded-lg border border-red-200 dark:border-red-900">
                <div className="text-sm text-muted-foreground mb-1">
                  Critical Tickets
                </div>
                <div className="text-3xl font-bold text-red-600 dark:text-red-400">
                  {criticalCount}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  Very High + High Priority
                </div>
              </div>
            </div>
            <ChartContainer
              config={{
                value: { label: "Tickets", color: "var(--color-chart-2)" },
              }}
              className="h-[250px] mt-6"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={priorityDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="name"
                    stroke="var(--muted-foreground)"
                    tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                    angle={-45}
                    textAnchor="end"
                    height={80}
                  />
                  <YAxis
                    stroke="var(--muted-foreground)"
                    tick={{ fill: "var(--muted-foreground)" }}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="rounded-lg border bg-background p-2 shadow-sm">
                            <div className="font-medium">
                              {payload[0].payload.name}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {payload[0].value} tickets
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                    {priorityDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
