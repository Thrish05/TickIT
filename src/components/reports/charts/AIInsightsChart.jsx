"use client";

import React, { useMemo } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Sparkles, TrendingUp, AlertCircle, BarChart3 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function AIInsightsChart({ tickets = [] }) {
  // Which issue usually requires escalation?
  const escalationInsights = useMemo(() => {
    // Get tickets that have been reassigned (would need escalation_tracking table)
    // For now, we'll use tickets with multiple status changes as a proxy
    const ticketsByCategory = {};
    const resolvedTickets = tickets.filter((t) => {
      const status = t.status_label?.toLowerCase() || "";
      return status === "solved" || status === "closed";
    });

    resolvedTickets.forEach((ticket) => {
      const category = ticket.itilcategory_label || "Uncategorized";
      if (!ticketsByCategory[category]) {
        ticketsByCategory[category] = {
          total: 0,
          highPriority: 0,
          avgResolutionTime: [],
        };
      }
      ticketsByCategory[category].total++;

      const priority = ticket.priority_label || "";
      if (priority === "High" || priority === "Very High") {
        ticketsByCategory[category].highPriority++;
      }

      // Calculate resolution time
      const created = new Date(ticket.created_at);
      const updated = new Date(ticket.updated_at);
      const hours = (updated - created) / (1000 * 60 * 60);
      ticketsByCategory[category].avgResolutionTime.push(hours);
    });

    // Calculate which category has most escalations (high priority ratio)
    const categoryMetrics = Object.entries(ticketsByCategory)
      .map(([category, data]) => {
        const avgTime =
          data.avgResolutionTime.length > 0
            ? data.avgResolutionTime.reduce((a, b) => a + b, 0) /
              data.avgResolutionTime.length
            : 0;

        return {
          category,
          total: data.total,
          highPriorityRatio: (data.highPriority / data.total) * 100,
          avgResolutionTime: avgTime.toFixed(1),
          escalationRisk: (data.highPriority / data.total) * 100,
        };
      })
      .sort((a, b) => b.escalationRisk - a.escalationRisk);

    return categoryMetrics.slice(0, 5); // Top 5
  }, [tickets]);

  // Which domain has the most repeats?
  const repeatIssues = useMemo(() => {
    const issueCounts = {};

    tickets.forEach((ticket) => {
      const domain = ticket.itilcategory_label || "Uncategorized";
      const name = (ticket.name || "").toLowerCase();

      // Simple pattern matching for similar issues
      const issueKey = `${domain}:${name.substring(0, 50)}`;

      if (!issueCounts[issueKey]) {
        issueCounts[issueKey] = {
          domain,
          name: ticket.name || "Unknown",
          count: 0,
        };
      }
      issueCounts[issueKey].count++;
    });

    return Object.values(issueCounts)
      .filter((issue) => issue.count > 1) // Only repeated issues
      .sort((a, b) => b.count - a.count)
      .slice(0, 5); // Top 5 repeated issues
  }, [tickets]);

  // Domain with most repeats
  const domainRepeatCounts = useMemo(() => {
    const domainCounts = {};

    tickets.forEach((ticket) => {
      const domain = ticket.itilcategory_label || "Uncategorized";
      domainCounts[domain] = (domainCounts[domain] || 0) + 1;
    });

    return Object.entries(domainCounts)
      .map(([domain, count]) => ({ domain, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [tickets]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2">AI-Powered Insights</h2>
        <p className="text-muted-foreground">
          Intelligent analysis of ticket patterns and trends
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Escalation Insights */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-primary" />
              <CardTitle>Escalation Risk by Domain</CardTitle>
            </div>
            <CardDescription>
              Categories most likely to require escalation
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {escalationInsights.length > 0 ? (
                escalationInsights.map((metric, index) => (
                  <div
                    key={metric.category}
                    className="flex items-center justify-between p-3 border rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary">
                        {index + 1}
                      </div>
                      <div>
                        <div className="font-medium">{metric.category}</div>
                        <div className="text-xs text-muted-foreground">
                          {metric.total} tickets • Avg:{" "}
                          {metric.avgResolutionTime}h
                        </div>
                      </div>
                    </div>
                    <Badge
                      variant={
                        metric.escalationRisk > 50 ? "destructive" : "secondary"
                      }
                    >
                      {metric.escalationRisk.toFixed(0)}% risk
                    </Badge>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <BarChart3 className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>Insufficient data for escalation insights</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Repeat Issues */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              <CardTitle>Most Repeated Issues</CardTitle>
            </div>
            <CardDescription>
              Problems that occur most frequently
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {repeatIssues.length > 0 ? (
                repeatIssues.map((issue, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 border rounded-lg"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{issue.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {issue.domain}
                      </div>
                    </div>
                    <Badge variant="outline" className="ml-2">
                      {issue.count}x
                    </Badge>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Sparkles className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>No repeated issues detected</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Domain with Most Repeats */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-primary" />
              <CardTitle>Domain Activity Distribution</CardTitle>
            </div>
            <CardDescription>Ticket volume by domain/category</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {domainRepeatCounts.map((item, index) => (
                <div
                  key={item.domain}
                  className="p-4 border rounded-lg text-center"
                >
                  <div className="text-2xl font-bold mb-1">{item.count}</div>
                  <div
                    className="text-xs text-muted-foreground truncate"
                    title={item.domain}
                  >
                    {item.domain}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
