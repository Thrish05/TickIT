"use client";

import { IconTrendingDown, IconTrendingUp } from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function TicketStatsCards({ stats }) {
  if (!stats) {
    return null;
  }

  // Calculate trends (comparing to previous period - simplified for now)
  const totalTickets = stats.totalTickets || 0;
  const activeTickets = stats.activeTickets || 0;
  const resolvedTickets = stats.ResolvedTickets || 0;
  const ticketsToday = stats.ticketsToday || 0;

  return (
    <div className="*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Total Tickets</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {totalTickets.toLocaleString()}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">
              <IconTrendingUp />
              Active
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {activeTickets} active tickets <IconTrendingUp className="size-4" />
          </div>
          <div className="text-muted-foreground">
            {stats.completedTickets || 0} resolved
          </div>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>New Tickets</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {stats.NewTickets || 0}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">
              {ticketsToday > 0 ? <IconTrendingUp /> : <IconTrendingDown />}
              {ticketsToday} today
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {ticketsToday > 0 ? (
              <>
                {ticketsToday} created today{" "}
                <IconTrendingUp className="size-4" />
              </>
            ) : (
              <>
                No new tickets today <IconTrendingDown className="size-4" />
              </>
            )}
          </div>
          <div className="text-muted-foreground">
            {stats.PendingTickets || 0} pending
          </div>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Resolved Tickets</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {stats.completedTickets || 0}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">
              <IconTrendingUp />
              {stats.resolutionRate || 0}%
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            Resolution rate {stats.resolutionRate || 0}%{" "}
            <IconTrendingUp className="size-4" />
          </div>
          <div className="text-muted-foreground">
            Avg resolution: {stats.avgResolutionTime || 0}h
          </div>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>High Priority</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {stats.highPriorityTickets || 0}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">
              {stats.highPriorityTickets > 0 ? (
                <IconTrendingUp />
              ) : (
                <IconTrendingDown />
              )}
              Urgent
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {stats.veryHighPriority || 0} very high, {stats.highPriority || 0}{" "}
            high
          </div>
          <div className="text-muted-foreground">
            Requires immediate attention
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}
