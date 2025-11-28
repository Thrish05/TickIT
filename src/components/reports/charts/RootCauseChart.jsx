"use client";

import React, { useMemo } from "react";
import {
  BarChart,
  Bar,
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
import { Search, TrendingUp } from "lucide-react";

export function RootCauseChart({ tickets = [], timeRange = "30d" }) {
  // Extract common problems from ticket content/names
  const commonProblems = useMemo(() => {
    const problemKeywords = {};
    const problemPatterns = [
      {
        keywords: ["vpn", "virtual private network", "connection"],
        category: "VPN Issues",
      },
      {
        keywords: ["password", "reset", "login", "authentication"],
        category: "Authentication",
      },
      { keywords: ["email", "outlook", "mail"], category: "Email Issues" },
      { keywords: ["sap", "system", "erp"], category: "SAP Systems" },
      {
        keywords: ["laptop", "computer", "hardware", "device"],
        category: "Hardware",
      },
      { keywords: ["network", "internet", "wifi", "lan"], category: "Network" },
      {
        keywords: ["software", "application", "app", "install"],
        category: "Software",
      },
      { keywords: ["printer", "print"], category: "Printing" },
      {
        keywords: ["access", "permission", "authorization"],
        category: "Access Control",
      },
      {
        keywords: ["server", "database", "system down"],
        category: "Server Issues",
      },
    ];

    tickets.forEach((ticket) => {
      const text = `${ticket.name || ""} ${ticket.content || ""}`.toLowerCase();

      problemPatterns.forEach((pattern) => {
        const matches = pattern.keywords.filter((keyword) =>
          text.includes(keyword)
        );
        if (matches.length > 0) {
          problemKeywords[pattern.category] =
            (problemKeywords[pattern.category] || 0) + 1;
        }
      });
    });

    return Object.entries(problemKeywords)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }, [tickets]);

  // Comparison: Last month vs This month (or last period vs current period)
  const trendComparison = useMemo(() => {
    const now = new Date();
    const currentPeriodStart = new Date();
    const previousPeriodStart = new Date();

    if (timeRange === "30d") {
      currentPeriodStart.setDate(now.getDate() - 15); // Last 15 days
      previousPeriodStart.setDate(now.getDate() - 30); // Previous 15 days
    } else if (timeRange === "7d") {
      currentPeriodStart.setDate(now.getDate() - 3); // Last 3 days
      previousPeriodStart.setDate(now.getDate() - 7); // Previous 3 days
    } else {
      currentPeriodStart.setDate(now.getDate() - 30); // Last 30 days
      previousPeriodStart.setDate(now.getDate() - 60); // Previous 30 days
    }

    const currentPeriodTickets = tickets.filter((t) => {
      const created = new Date(t.created_at);
      return created >= currentPeriodStart;
    });

    const previousPeriodTickets = tickets.filter((t) => {
      const created = new Date(t.created_at);
      return created >= previousPeriodStart && created < currentPeriodStart;
    });

    // Count VPN issues in each period
    const countVPNIssues = (ticketList) => {
      return ticketList.filter((t) => {
        const text = `${t.name || ""} ${t.content || ""}`.toLowerCase();
        return (
          text.includes("vpn") ||
          text.includes("virtual private network") ||
          text.includes("connection")
        );
      }).length;
    };

    const currentVPN = countVPNIssues(currentPeriodTickets);
    const previousVPN = countVPNIssues(previousPeriodTickets);

    return {
      current: currentVPN,
      previous: previousVPN,
      change: currentVPN - previousVPN,
      changePercent:
        previousVPN > 0
          ? (((currentVPN - previousVPN) / previousVPN) * 100).toFixed(1)
          : 0,
    };
  }, [tickets, timeRange]);

  const chartConfig = {
    value: {
      label: "Occurrences",
      color: "var(--color-chart-1)",
    },
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2">
          Root Cause & Trending Problems
        </h2>
        <p className="text-muted-foreground">
          Identify common issues and track problem trends
        </p>
      </div>

      {/* Most Common Problems */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Search className="w-5 h-5 text-primary" />
            <CardTitle>Most Common Problems</CardTitle>
          </div>
          <CardDescription>
            Top recurring issues identified from ticket content
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={chartConfig} className="h-[400px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={commonProblems} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis
                  type="number"
                  stroke="var(--muted-foreground)"
                  tick={{ fill: "var(--muted-foreground)" }}
                />
                <YAxis
                  dataKey="name"
                  type="category"
                  stroke="var(--muted-foreground)"
                  tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                  width={150}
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
                            {payload[0].value} occurrence
                            {payload[0].value !== 1 ? "s" : ""}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar
                  dataKey="value"
                  fill="var(--color-chart-1)"
                  radius={[0, 8, 8, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        </CardContent>
      </Card>

      {/* Trend Comparison */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            <CardTitle>VPN Issues Trend</CardTitle>
          </div>
          <CardDescription>
            Comparison of VPN issues between periods
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 border rounded-lg">
              <div className="text-sm text-muted-foreground mb-1">
                Previous Period
              </div>
              <div className="text-2xl font-bold">
                {trendComparison.previous}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                VPN issues
              </div>
            </div>
            <div className="p-4 border rounded-lg">
              <div className="text-sm text-muted-foreground mb-1">
                Current Period
              </div>
              <div className="text-2xl font-bold">
                {trendComparison.current}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                VPN issues
              </div>
            </div>
          </div>
          <div className="mt-4 p-4 bg-muted rounded-lg">
            <div className="flex items-center gap-2">
              {trendComparison.change >= 0 ? (
                <TrendingUp className="w-4 h-4 text-red-500" />
              ) : (
                <TrendingUp className="w-4 h-4 text-green-500 rotate-180" />
              )}
              <span className="text-sm font-medium">
                {trendComparison.change >= 0 ? "+" : ""}
                {trendComparison.change} issues
              </span>
              <span className="text-xs text-muted-foreground">
                ({trendComparison.changePercent >= 0 ? "+" : ""}
                {trendComparison.changePercent}%)
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
