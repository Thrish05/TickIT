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
  Cell,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChartContainer } from "@/components/ui/chart";
import { Users, Award, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function TeamPerformanceChart({
  tickets = [],
  users = [],
  groups = [],
  slaTracking = [],
}) {
  // Create user map
  const userMap = useMemo(() => {
    const map = {};
    users.forEach((user) => {
      map[user.user_id] = user;
    });
    return map;
  }, [users]);

  // Create SLA tracking map
  const slaMap = useMemo(() => {
    const map = {};
    slaTracking.forEach((sla) => {
      map[sla.ticket_id] = sla;
    });
    return map;
  }, [slaTracking]);

  // Team member performance
  const teamPerformance = useMemo(() => {
    const memberStats = {};

    tickets.forEach((ticket) => {
      const assigneeId = ticket._users_id_assign;
      if (!assigneeId) return;

      const assigneeIdStr = String(assigneeId);

      if (!memberStats[assigneeIdStr]) {
        memberStats[assigneeIdStr] = {
          userId: assigneeIdStr,
          name:
            userMap[assigneeIdStr]?.full_name ||
            userMap[assigneeIdStr]?.email ||
            "Unknown",
          ticketsClosed: 0,
          slaBreaches: 0,
        };
      }

      // Count closed tickets
      const status = ticket.status_label?.toLowerCase() || "";
      if (status === "solved" || status === "closed") {
        memberStats[assigneeIdStr].ticketsClosed++;
      }

      // Count SLA breaches
      const sla = slaMap[ticket.id];
      if (sla) {
        if (
          sla.response_status === "breached" ||
          sla.resolution_status === "breached"
        ) {
          memberStats[assigneeIdStr].slaBreaches++;
        }
      }
    });

    return Object.values(memberStats)
      .filter((member) => member.ticketsClosed > 0) // Only show members with closed tickets
      .sort((a, b) => b.ticketsClosed - a.ticketsClosed)
      .slice(0, 10); // Top 10 performers
  }, [tickets, userMap, slaMap]);

  const chartConfig = {
    ticketsClosed: {
      label: "Tickets Closed",
      color: "var(--color-chart-1)",
    },
    slaBreaches: {
      label: "SLA Breaches",
      color: "var(--color-destructive)",
    },
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2">
          Support Team Performance Stats
        </h2>
        <p className="text-muted-foreground">
          Track individual team member performance and SLA compliance
        </p>
      </div>

      {/* Leaderboard */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-primary" />
            <CardTitle>Team Leaderboard</CardTitle>
          </div>
          <CardDescription>Top performers by tickets closed</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={chartConfig} className="h-[400px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={teamPerformance} layout="vertical">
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
                  width={120}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="rounded-lg border bg-background p-2 shadow-sm">
                          <div className="font-medium">{data.name}</div>
                          <div className="text-sm text-muted-foreground">
                            Tickets Closed: {data.ticketsClosed}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            SLA Breaches: {data.slaBreaches}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar
                  dataKey="ticketsClosed"
                  fill="var(--color-chart-1)"
                  radius={[0, 8, 8, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        </CardContent>
      </Card>

      {/* SLA Breach Count */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-primary" />
            <CardTitle>SLA Breach Count by Team Member</CardTitle>
          </div>
          <CardDescription>
            Track SLA violations per team member
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {teamPerformance
              .filter((member) => member.slaBreaches > 0)
              .sort((a, b) => b.slaBreaches - a.slaBreaches)
              .slice(0, 10)
              .map((member, index) => (
                <div
                  key={member.userId}
                  className="flex items-center justify-between p-3 border rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary">
                      {index + 1}
                    </div>
                    <div>
                      <div className="font-medium">{member.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {member.ticketsClosed} tickets closed
                      </div>
                    </div>
                  </div>
                  <Badge variant="destructive">
                    {member.slaBreaches} breach
                    {member.slaBreaches !== 1 ? "es" : ""}
                  </Badge>
                </div>
              ))}
            {teamPerformance.filter((member) => member.slaBreaches > 0)
              .length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                <CheckCircle2 className="w-12 h-12 mx-auto mb-2 text-green-500" />
                <p>No SLA breaches recorded!</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
