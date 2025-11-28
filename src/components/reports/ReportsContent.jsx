"use client";

import React, { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabaseClient";
import { getUser } from "@/lib/auth";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TicketVolumeAnalytics } from "./charts/TicketVolumeAnalytics";
import { SLAPerformanceChart } from "./charts/SLAPerformanceChart";
import { PrioritySeverityChart } from "./charts/PrioritySeverityChart";
import { ResolutionQualityChart } from "./charts/ResolutionQualityChart";
import { TeamPerformanceChart } from "./charts/TeamPerformanceChart";
import { RootCauseChart } from "./charts/RootCauseChart";
import { TicketLifecycleFunnel } from "./charts/TicketLifecycleFunnel";
import { AIInsightsChart } from "./charts/AIInsightsChart";
import { Loader2 } from "lucide-react";

export default function ReportsContent() {
  const [loading, setLoading] = useState(true);
  const [allTickets, setAllTickets] = useState([]);
  const [solmanTickets, setSolmanTickets] = useState([]);
  const [slaTracking, setSlaTracking] = useState([]);
  const [users, setUsers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [timeRange, setTimeRange] = useState("30d");
  const [activeSection, setActiveSection] = useState("volume");

  // Fetch all data
  useEffect(() => {
    const fetchAllData = async () => {
      setLoading(true);
      try {
        const user = getUser();
        if (!user || !supabase) {
          setLoading(false);
          return;
        }

        // Calculate date range
        const now = new Date();
        const startDate = new Date();
        switch (timeRange) {
          case "24h":
            startDate.setHours(now.getHours() - 24);
            break;
          case "7d":
            startDate.setDate(now.getDate() - 7);
            break;
          case "30d":
            startDate.setDate(now.getDate() - 30);
            break;
          case "90d":
            startDate.setDate(now.getDate() - 90);
            break;
          case "all":
            startDate.setFullYear(2020); // Very old date to get all
            break;
        }

        // Fetch ticket_details
        const { data: ticketDetailsData, error: ticketError } = await supabase
          .from("ticket_details")
          .select("*")
          .gte("created_at", startDate.toISOString())
          .order("created_at", { ascending: false });

        if (ticketError) {
          console.error("Error fetching ticket_details:", ticketError);
        }

        // Fetch solman_tickets
        const { data: solmanData, error: solmanError } = await supabase
          .from("solman_tickets")
          .select("*")
          .gte("created_at", startDate.toISOString())
          .order("created_at", { ascending: false });

        if (solmanError) {
          console.error("Error fetching solman_tickets:", solmanError);
        }

        // Fetch SLA tracking
        const ticketIds = [
          ...(ticketDetailsData || []).map((t) => t.id),
          ...(solmanData || []).map((t) => t.id),
        ];

        let slaData = [];
        if (ticketIds.length > 0) {
          const { data: slaTrackingData, error: slaError } = await supabase
            .from("sla_tracking")
            .select("*")
            .in("ticket_id", ticketIds);

          if (!slaError && slaTrackingData) {
            slaData = slaTrackingData;
          }
        }

        // Fetch users for team performance
        const { data: usersData, error: usersError } = await supabase
          .from("users")
          .select("user_id, full_name, email, team_id, is_team_head");

        if (!usersError && usersData) {
          setUsers(usersData || []);
        }

        // Fetch groups/teams
        const { data: groupsData, error: groupsError } = await supabase
          .from("groups")
          .select("*");

        if (!groupsError && groupsData) {
          setGroups(groupsData || []);
        }

        // Normalize solman tickets to match ticket_details structure
        const normalizedSolman = (solmanData || []).map((ticket) => ({
          ...ticket,
          id: ticket.id,
          name: ticket.title || ticket.name,
          content: ticket.description || ticket.content,
          status_label: ticket.status || "New",
          priority_label: ticket.priority || "Medium",
          itilcategory_label:
            ticket.category || ticket.incident_type || "Uncategorized",
          requesttypes_label: "Solman",
          type_label: "Incident",
          created_at: ticket.created_at,
          updated_at: ticket.updated_at,
          _users_id_assign: ticket.assigned_to,
          _users_requester_label:
            ticket.requester_name || ticket.requester_email,
          _is_solman: true,
        }));

        // Mark ticket_details tickets
        const normalizedTicketDetails = (ticketDetailsData || []).map(
          (ticket) => ({
            ...ticket,
            _is_solman: false,
          })
        );

        setAllTickets([...normalizedTicketDetails, ...normalizedSolman]);
        setSolmanTickets(normalizedSolman);
        setSlaTracking(slaData);
      } catch (error) {
        console.error("Error fetching reports data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchAllData();
  }, [timeRange]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
          <p className="mt-2 text-muted-foreground">Loading reports...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 lg:p-6 w-full overflow-y-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">
            Analytics & Reports
          </h1>
          <p className="text-muted-foreground mt-1">
            Comprehensive insights into ticket performance and team metrics
          </p>
        </div>
        <Select value={timeRange} onValueChange={setTimeRange}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Select time range" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="24h">Last 24 Hours</SelectItem>
            <SelectItem value="7d">Last 7 Days</SelectItem>
            <SelectItem value="30d">Last 30 Days</SelectItem>
            <SelectItem value="90d">Last 90 Days</SelectItem>
            <SelectItem value="all">All Time</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Navigation Tabs */}
      <Tabs
        value={activeSection}
        onValueChange={setActiveSection}
        className="w-full"
      >
        <div className="w-full mb-6">
          <TabsList className="inline-flex w-full h-auto p-3 gap-3 rounded-lg flex-wrap">
            <TabsTrigger
              value="volume"
              className="px-5 py-2.5 text-sm whitespace-nowrap flex-1 sm:flex-none"
            >
              Volume Analytics
            </TabsTrigger>
            <TabsTrigger
              value="sla"
              className="px-5 py-2.5 text-sm whitespace-nowrap flex-1 sm:flex-none"
            >
              SLA Performance
            </TabsTrigger>
            <TabsTrigger
              value="priority"
              className="px-5 py-2.5 text-sm whitespace-nowrap flex-1 sm:flex-none"
            >
              Priority & Severity
            </TabsTrigger>
            <TabsTrigger
              value="resolution"
              className="px-5 py-2.5 text-sm whitespace-nowrap flex-1 sm:flex-none"
            >
              Resolution Quality
            </TabsTrigger>
            <TabsTrigger
              value="team"
              className="px-5 py-2.5 text-sm whitespace-nowrap flex-1 sm:flex-none"
            >
              Team Performance
            </TabsTrigger>
            <TabsTrigger
              value="rootcause"
              className="px-5 py-2.5 text-sm whitespace-nowrap flex-1 sm:flex-none"
            >
              Root Cause
            </TabsTrigger>
            <TabsTrigger
              value="lifecycle"
              className="px-5 py-2.5 text-sm whitespace-nowrap flex-1 sm:flex-none"
            >
              Lifecycle Funnel
            </TabsTrigger>
            <TabsTrigger
              value="insights"
              className="px-5 py-2.5 text-sm whitespace-nowrap flex-1 sm:flex-none"
            >
              AI Insights
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Ticket Volume Analytics */}
        <TabsContent value="volume" className="space-y-6">
          <TicketVolumeAnalytics tickets={allTickets} />
        </TabsContent>

        {/* SLA Performance */}
        <TabsContent value="sla" className="space-y-6">
          <SLAPerformanceChart tickets={allTickets} slaTracking={slaTracking} />
        </TabsContent>

        {/* Priority & Severity */}
        <TabsContent value="priority" className="space-y-6">
          <PrioritySeverityChart tickets={allTickets} />
        </TabsContent>

        {/* Resolution Quality */}
        <TabsContent value="resolution" className="space-y-6">
          <ResolutionQualityChart tickets={allTickets} />
        </TabsContent>

        {/* Team Performance */}
        <TabsContent value="team" className="space-y-6">
          <TeamPerformanceChart
            tickets={allTickets}
            users={users}
            groups={groups}
            slaTracking={slaTracking}
          />
        </TabsContent>

        {/* Root Cause */}
        <TabsContent value="rootcause" className="space-y-6">
          <RootCauseChart tickets={allTickets} timeRange={timeRange} />
        </TabsContent>

        {/* Lifecycle Funnel */}
        <TabsContent value="lifecycle" className="space-y-6">
          <TicketLifecycleFunnel tickets={allTickets} />
        </TabsContent>

        {/* AI Insights */}
        <TabsContent value="insights" className="space-y-6">
          <AIInsightsChart tickets={allTickets} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
