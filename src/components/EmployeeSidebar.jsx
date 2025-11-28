"use client";

import * as React from "react";
import { useState, useEffect } from "react";
import {
  IconDashboard,
  IconHelp,
  IconInnerShadowTop,
  IconListDetails,
  IconSearch,
  IconTicket,
  IconBook,
  IconMessageCircle,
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

export function EmployeeSidebar({ ...props }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setUser(getUser());
  }, []);

  const data = {
    user: {
      name: mounted ? user?.full_name || "User" : "User",
      email: mounted ? user?.email || "user@example.com" : "user@example.com",
      avatar: "/profile.png",
    },
    navMain: [
      {
        title: "Dashboard",
        url: "/employee",
        icon: IconDashboard,
      },
      {
        title: "My Tickets",
        url: "/employee/tickets",
        icon: IconTicket,
      },
      {
        title: "Knowledge Base",
        url: "/employee/knowledge-base",
        icon: IconBook,
      },
      {
        title: "Chat Support",
        url: "/chat",
        icon: IconMessageCircle,
      },
    ],
    navSecondary: [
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
        name: "My Tickets",
        url: "/employee/tickets",
        icon: IconListDetails,
      },
    ],
  };

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:!p-1.5"
            >
              <a href="/employee">
                <IconInnerShadowTop className="!size-5" />
                <span className="text-base font-semibold">TickIT</span>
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
