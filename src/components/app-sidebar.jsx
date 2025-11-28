"use client";

import * as React from "react";
import { useState, useEffect, useMemo } from "react";
import {
  IconChartBar,
  IconDashboard,
  IconHelp,
  IconInnerShadowTop,
  IconListDetails,
  IconReport,
  IconSearch,
  IconSettings,
  IconTicket,
  IconUsers,
  IconBook,
} from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { getUser } from "@/lib/auth";

import { NavDocuments } from "@/components/nav-documents";
import { NavMain } from "@/components/nav-main";
import { NavSecondary } from "@/components/nav-secondary";
import { NavUser } from "@/components/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

export function AppSidebar({ ...props }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setUser(getUser());
  }, []);

  // Memoize navigation data to prevent hydration mismatches
  const data = useMemo(
    () => ({
      user: {
        name: mounted ? user?.full_name || "User" : "User",
        email: mounted ? user?.email || "user@example.com" : "user@example.com",
        avatar: "/profile.png",
      },
      navMain: [
        {
          title: "Dashboard",
          url: "/dashboard",
          icon: IconDashboard,
        },
        {
          title: "Tickets",
          url: "/dashboard/tickets",
          icon: IconTicket,
        },
        {
          title: "Analytics",
          url: "/dashboard/reports",
          icon: IconChartBar,
        },
        {
          title: "Team",
          url: "/dashboard/team",
          icon: IconUsers,
        },
        {
          title: "Knowledge Base",
          url: "/dashboard/knowledge-base",
          icon: IconBook,
        },
      ],
      navSecondary: [
        {
          title: "Settings",
          url: "/admin",
          icon: IconSettings,
        },
        {
          title: "Get Help",
          url: "#",
          icon: IconHelp,
        },
        {
          title: "Search",
          url: "#",
          icon: IconSearch,
        },
      ],
      documents: [
        {
          name: "IT Operational Analytics",
          url: "/dashboard/operational-analytics",
          icon: IconReport,
        },
        {
          name: "Ticket Details",
          url: "/dashboard/tickets",
          icon: IconListDetails,
        },
      ],
    }),
    [mounted, user]
  ); // Depend on mounted and user for user data, but URLs are stable

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:!p-1.5"
            >
              <a href="/dashboard">
                <IconInnerShadowTop className="!size-5" />
                <span className="text-base font-semibold">TickIT Admin</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
        <NavDocuments items={data.documents} />
        <NavSecondary items={data.navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={data.user} />
      </SidebarFooter>
    </Sidebar>
  );
}
