"use client";

import React, { useMemo } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Filter, AlertCircle } from "lucide-react";

const STAGE_COLORS = [
  "#3b82f6", // New - blue
  "#8b5cf6", // Assigned - purple
  "#f59e0b", // In Progress - amber
  "#10b981", // Resolved - green
  "#6b7280", // Closed - gray
];

export function TicketLifecycleFunnel({ tickets = [] }) {
  // Count tickets by status
  const lifecycleData = useMemo(() => {
    const statusCounts = {
      New: 0,
      "Processing (assigned)": 0,
      "Processing (planned)": 0,
      Pending: 0,
      Solved: 0,
      Closed: 0,
    };

    tickets.forEach((ticket) => {
      const status = ticket.status_label || "New";
      if (status in statusCounts) {
        statusCounts[status]++;
      } else {
        statusCounts["New"]++;
      }
    });

    // Group stages for funnel
    return [
      {
        name: "New",
        value: statusCounts["New"],
        fill: STAGE_COLORS[0],
      },
      {
        name: "Assigned",
        value:
          statusCounts["Processing (assigned)"] +
          statusCounts["Processing (planned)"],
        fill: STAGE_COLORS[1],
      },
      {
        name: "In Progress",
        value: statusCounts["Pending"],
        fill: STAGE_COLORS[2],
      },
      {
        name: "Resolved",
        value: statusCounts["Solved"],
        fill: STAGE_COLORS[3],
      },
      {
        name: "Closed",
        value: statusCounts["Closed"],
        fill: STAGE_COLORS[4],
      },
    ].filter((stage) => stage.value > 0); // Only show stages with tickets
  }, [tickets]);

  // Calculate bottleneck (stage with highest drop-off rate)
  const bottleneck = useMemo(() => {
    if (lifecycleData.length < 2) return null;

    let maxDropoff = 0;
    let bottleneckStage = null;

    for (let i = 0; i < lifecycleData.length - 1; i++) {
      const current = lifecycleData[i].value;
      const next = lifecycleData[i + 1].value;
      const dropoff = current > 0 ? ((current - next) / current) * 100 : 0;

      if (dropoff > maxDropoff) {
        maxDropoff = dropoff;
        bottleneckStage = lifecycleData[i].name;
      }
    }

    return { stage: bottleneckStage, dropoff: maxDropoff.toFixed(1) };
  }, [lifecycleData]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2">Ticket Lifecycle Funnel</h2>
        <p className="text-muted-foreground">
          Visualize ticket progression through different stages
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Funnel Chart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-primary" />
              <CardTitle>Ticket Flow Through Stages</CardTitle>
            </div>
            <CardDescription>
              Number of tickets in each lifecycle stage
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Funnel Visualization - Simple Horizontal Bars */}
            <div className="w-full max-w-4xl mx-auto py-8">
              <div className="flex flex-col items-center gap-4">
                {lifecycleData.map((stage, index) => {
                  const maxValue = Math.max(
                    ...lifecycleData.map((s) => s.value),
                    1
                  );
                  const widthPercent =
                    maxValue > 0 ? (stage.value / maxValue) * 100 : 5;

                  // Calculate center alignment
                  const leftMargin = (100 - widthPercent) / 2;

                  return (
                    <div key={stage.name} className="w-full relative">
                      {/* Stage Bar */}
                      <div
                        className="relative mx-auto transition-all duration-300 hover:opacity-90 hover:shadow-xl rounded-lg overflow-hidden"
                        style={{
                          width: `${Math.max(widthPercent, 8)}%`,
                          minWidth: "200px",
                          maxWidth: "100%",
                          backgroundColor: stage.fill,
                          height: "70px",
                          marginLeft: `${leftMargin}%`,
                          marginRight: `${leftMargin}%`,
                        }}
                      >
                        <div className="absolute inset-0 flex items-center justify-between px-6">
                          <span className="text-white font-semibold text-base drop-shadow-md">
                            {stage.name}
                          </span>
                          <span className="text-white font-bold text-xl drop-shadow-md">
                            {stage.value}
                          </span>
                        </div>
                      </div>

                      {/* Connector line to next stage */}
                      {index < lifecycleData.length - 1 && (
                        <div
                          className="absolute left-1/2 -bottom-4 transform -translate-x-1/2"
                          style={{
                            width: "2px",
                            height: "16px",
                            backgroundColor: stage.fill,
                            opacity: 0.5,
                          }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Bottleneck Indicator */}
        <Card>
          <CardHeader>
            <CardTitle>Bottleneck Analysis</CardTitle>
            <CardDescription>
              Identify stages with high ticket drop-off
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {lifecycleData.map((stage, index) => {
                const prevStage = index > 0 ? lifecycleData[index - 1] : null;
                const dropoff =
                  prevStage && prevStage.value > 0
                    ? (
                        ((prevStage.value - stage.value) / prevStage.value) *
                        100
                      ).toFixed(1)
                    : 0;

                return (
                  <div key={stage.name} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{stage.name}</span>
                      <span className="text-sm text-muted-foreground">
                        {stage.value} tickets
                      </span>
                    </div>
                    {prevStage && (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>Drop-off: {dropoff}%</span>
                      </div>
                    )}
                  </div>
                );
              })}
              {bottleneck && (
                <div className="mt-4 p-3 bg-amber-50 dark:bg-amber-950/20 rounded-lg border border-amber-200 dark:border-amber-900">
                  <div className="flex items-center gap-2 mb-1">
                    <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span className="text-sm font-medium text-amber-900 dark:text-amber-100">
                      Potential Bottleneck
                    </span>
                  </div>
                  <div className="text-xs text-amber-700 dark:text-amber-300">
                    {bottleneck.stage} stage has {bottleneck.dropoff}% drop-off
                    rate
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
