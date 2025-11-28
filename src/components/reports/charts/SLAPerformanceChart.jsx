"use client";

import React, { useMemo } from "react";
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  RadialBar,
  RadialBarChart,
  PolarGrid,
  PolarRadiusAxis,
  Label,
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
} from "@/components/ui/chart";

// ChartConfig type definition
const chartConfig = {
  compliance: {
    label: "SLA Compliance",
  },
};
import { Progress } from "@/components/ui/progress";
import { Gauge, Target, AlertTriangle, CheckCircle2 } from "lucide-react";

const COLORS = {
  met: "hsl(var(--chart-1))", // green
  breached: "hsl(var(--destructive))", // red
  pending: "hsl(var(--chart-3))", // amber
};

export function SLAPerformanceChart({ tickets = [], slaTracking = [] }) {
  // Create SLA tracking map
  const slaMap = useMemo(() => {
    const map = {};
    slaTracking.forEach((sla) => {
      map[sla.ticket_id] = sla;
    });
    return map;
  }, [slaTracking]);

  // Calculate SLA metrics
  const slaMetrics = useMemo(() => {
    let totalWithSLA = 0;
    let responseMet = 0;
    let responseBreached = 0;
    let resolutionMet = 0;
    let resolutionBreached = 0;

    slaTracking.forEach((sla) => {
      totalWithSLA++;

      if (sla.response_status === "met") responseMet++;
      if (sla.response_status === "breached") responseBreached++;

      if (sla.resolution_status === "met") resolutionMet++;
      if (sla.resolution_status === "breached") resolutionBreached++;
    });

    const responseMetPercent =
      totalWithSLA > 0 ? (responseMet / totalWithSLA) * 100 : 0;
    const responseBreachedPercent =
      totalWithSLA > 0 ? (responseBreached / totalWithSLA) * 100 : 0;
    const resolutionMetPercent =
      totalWithSLA > 0 ? (resolutionMet / totalWithSLA) * 100 : 0;
    const resolutionBreachedPercent =
      totalWithSLA > 0 ? (resolutionBreached / totalWithSLA) * 100 : 0;

    return {
      totalWithSLA,
      responseMet,
      responseBreached,
      resolutionMet,
      resolutionBreached,
      responseMetPercent: responseMetPercent.toFixed(1),
      responseBreachedPercent: responseBreachedPercent.toFixed(1),
      resolutionMetPercent: resolutionMetPercent.toFixed(1),
      resolutionBreachedPercent: resolutionBreachedPercent.toFixed(1),
    };
  }, [slaTracking]);

  // Time taken vs SLA allowed (for resolved tickets)
  const timeComparison = useMemo(() => {
    const comparisons = [];

    slaTracking.forEach((sla) => {
      const ticket = tickets.find((t) => t.id === sla.ticket_id);
      if (!ticket || !sla.resolved_at) return;

      const created = new Date(ticket.created_at);
      const resolved = new Date(sla.resolved_at);
      const actualTimeMinutes = (resolved - created) / (1000 * 60);
      const allowedTimeMinutes = sla.resolution_deadline
        ? (new Date(sla.resolution_deadline) - created) / (1000 * 60)
        : null;

      if (allowedTimeMinutes) {
        comparisons.push({
          ticketId: ticket.id,
          actualHours: (actualTimeMinutes / 60).toFixed(1),
          allowedHours: (allowedTimeMinutes / 60).toFixed(1),
          status: sla.resolution_status,
        });
      }
    });

    // Group by status and calculate averages
    const grouped = {
      met: [],
      breached: [],
    };

    comparisons.forEach((comp) => {
      if (comp.status === "met") {
        grouped.met.push(parseFloat(comp.actualHours));
      } else if (comp.status === "breached") {
        grouped.breached.push(parseFloat(comp.actualHours));
      }
    });

    const avgMet =
      grouped.met.length > 0
        ? grouped.met.reduce((a, b) => a + b, 0) / grouped.met.length
        : 0;
    const avgBreached =
      grouped.breached.length > 0
        ? grouped.breached.reduce((a, b) => a + b, 0) / grouped.breached.length
        : 0;

    return [
      {
        status: "SLA Met",
        avgHours: avgMet.toFixed(1),
        count: grouped.met.length,
      },
      {
        status: "SLA Breached",
        avgHours: avgBreached.toFixed(1),
        count: grouped.breached.length,
      },
    ];
  }, [tickets, slaTracking]);

  const pieData = [
    {
      name: "Response SLA Met",
      value: slaMetrics.responseMet,
      color: COLORS.met,
    },
    {
      name: "Response SLA Breached",
      value: slaMetrics.responseBreached,
      color: COLORS.breached,
    },
    {
      name: "Resolution SLA Met",
      value: slaMetrics.resolutionMet,
      color: COLORS.met,
    },
    {
      name: "Resolution SLA Breached",
      value: slaMetrics.resolutionBreached,
      color: COLORS.breached,
    },
  ];

  const overallSLACompliance =
    slaMetrics.totalWithSLA > 0
      ? ((slaMetrics.responseMet + slaMetrics.resolutionMet) /
          (slaMetrics.totalWithSLA * 2)) *
        100
      : 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2">
          SLA Performance Visualization
        </h2>
        <p className="text-muted-foreground">
          Track SLA compliance rates and performance metrics
        </p>
      </div>

      {/* SLA Compliance Gauge */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Target className="w-5 h-5 text-primary" />
              <CardTitle>Overall SLA Compliance</CardTitle>
            </div>
            <CardDescription>Percentage of SLA targets met</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center space-y-4 py-8">
              <ChartContainer
                config={{
                  compliance: {
                    label: "SLA Compliance",
                    color:
                      overallSLACompliance >= 90
                        ? "hsl(var(--chart-1))"
                        : overallSLACompliance >= 70
                        ? "hsl(var(--chart-3))"
                        : "hsl(var(--destructive))",
                  },
                }}
                className="mx-auto aspect-square max-h-[250px]"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <RadialBarChart
                    data={[
                      {
                        name: "compliance",
                        value: overallSLACompliance,
                        fill:
                          overallSLACompliance >= 90
                            ? "hsl(var(--chart-1))"
                            : overallSLACompliance >= 70
                            ? "hsl(var(--chart-3))"
                            : "hsl(var(--destructive))",
                      },
                    ]}
                    startAngle={90}
                    endAngle={-270}
                    innerRadius={80}
                    outerRadius={110}
                  >
                    <PolarGrid
                      gridType="circle"
                      radialLines={false}
                      stroke="none"
                      className="first:fill-muted last:fill-background"
                      polarRadius={[86, 74]}
                    />
                    <RadialBar dataKey="value" background cornerRadius={10} />
                    <PolarRadiusAxis
                      tick={false}
                      tickLine={false}
                      axisLine={false}
                    >
                      <Label
                        content={({ viewBox }) => {
                          if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                            return (
                              <text
                                x={viewBox.cx}
                                y={viewBox.cy}
                                textAnchor="middle"
                                dominantBaseline="middle"
                              >
                                <tspan
                                  x={viewBox.cx}
                                  y={viewBox.cy}
                                  className="fill-foreground text-4xl font-bold"
                                >
                                  {overallSLACompliance.toFixed(1)}%
                                </tspan>
                                <tspan
                                  x={viewBox.cx}
                                  y={(viewBox.cy || 0) + 24}
                                  className="fill-muted-foreground"
                                >
                                  Compliance Rate
                                </tspan>
                              </text>
                            );
                          }
                        }}
                      />
                    </PolarRadiusAxis>
                  </RadialBarChart>
                </ResponsiveContainer>
              </ChartContainer>
              <div className="flex gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                  <span>
                    Met: {slaMetrics.responseMet + slaMetrics.resolutionMet}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <span>
                    Breached:{" "}
                    {slaMetrics.responseBreached +
                      slaMetrics.resolutionBreached}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Response vs Resolution SLA */}
        <Card>
          <CardHeader>
            <CardTitle>Response & Resolution SLA Status</CardTitle>
            <CardDescription>Breakdown of SLA compliance</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">Response SLA</span>
                  <span className="text-sm text-muted-foreground">
                    {slaMetrics.responseMetPercent}% met
                  </span>
                </div>
                <Progress
                  value={parseFloat(slaMetrics.responseMetPercent)}
                  className="h-2"
                />
                <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                  <span>Met: {slaMetrics.responseMet}</span>
                  <span>Breached: {slaMetrics.responseBreached}</span>
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">Resolution SLA</span>
                  <span className="text-sm text-muted-foreground">
                    {slaMetrics.resolutionMetPercent}% met
                  </span>
                </div>
                <Progress
                  value={parseFloat(slaMetrics.resolutionMetPercent)}
                  className="h-2"
                />
                <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                  <span>Met: {slaMetrics.resolutionMet}</span>
                  <span>Breached: {slaMetrics.resolutionBreached}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bar Chart: Average Time Comparison */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-primary" />
            <CardTitle>Average Resolution Time: SLA Met vs Breached</CardTitle>
          </div>
          <CardDescription>
            Comparison of average resolution times
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer
            config={{
              value: { label: "Hours", color: "var(--color-chart-1)" },
            }}
            className="h-[300px]"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeComparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis
                  dataKey="status"
                  stroke="var(--muted-foreground)"
                  tick={{ fill: "var(--muted-foreground)" }}
                />
                <YAxis
                  stroke="var(--muted-foreground)"
                  tick={{ fill: "var(--muted-foreground)" }}
                  label={{ value: "Hours", angle: -90, position: "insideLeft" }}
                />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent indicator="dot" />}
                />
                <Bar
                  dataKey="avgHours"
                  fill="var(--color-chart-1)"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        </CardContent>
      </Card>
    </div>
  );
}
