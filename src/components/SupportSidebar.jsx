"use client";

import * as React from "react";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  BookCopy,
  Ticket,
  Users,
  BarChart3,
  FileText,
  Settings,
  HelpCircle,
  LogOut,
  User,
  Bell,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { clearUser, getUser } from "@/lib/auth";
import { ProfileModal } from "@/components/profile/ProfileModal";

const supportNavItems = [
  {
    title: "Dashboard",
    url: "/support",
    icon: LayoutDashboard,
  },
  {
    title: "My Tickets",
    url: "/support/my-tickets",
    icon: Ticket,
  },
  {
    title: "Team",
    url: "/support/team",
    icon: Users,
  },
  {
    title: "Analytics",
    url: "/support/analytics",
    icon: BarChart3,
  },
];

const supportNavResources = [
  {
    title: "Knowledge Base",
    url: "/kb",
    icon: BookCopy,
  },
  {
    title: "Reports",
    url: "/support/reports",
    icon: FileText,
  },
];

const supportNavFooter = [
  {
    title: "Settings",
    url: "#",
    icon: Settings,
  },
  {
    title: "Help",
    url: "#",
    icon: HelpCircle,
  },
];

export function SupportSidebar({ ...props }) {
  const router = useRouter();
  const pathname = usePathname();
  const user = getUser();
  const [showProfileModal, setShowProfileModal] = useState(false);

  const handleLogout = () => {
    clearUser();
    router.push("/login");
  };

  const handleProfileClick = () => {
    setShowProfileModal(true);
  };

  return (
    <Sidebar collapsible="icon" className="overflow-x-hidden" {...props}>
      <SidebarHeader className="overflow-x-hidden">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg">
              <Link href="/support">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <img className = "rounded-lg" src = "tickit_logo.jpeg" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">TickIT</span>
                  <span className="truncate text-xs text-muted-foreground">
                    Support Portal
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="overflow-x-hidden">
        <SidebarGroup className="overflow-x-hidden">
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent className="overflow-x-hidden">
            <SidebarMenu>
              {supportNavItems.map((item) => {
                const isActive = pathname === item.url || 
                  (item.url === "/support" && pathname?.startsWith("/support") && !pathname?.includes("/team") && !pathname?.includes("/analytics") && !pathname?.includes("/reports"));
                return (
                  <SidebarMenuItem key={item.title} className="overflow-x-hidden">
                    <SidebarMenuButton
                      asChild
                      tooltip={item.title}
                      isActive={isActive}
                      className="overflow-x-hidden"
                    >
                      <Link href={item.url} className="overflow-x-hidden">
                        <span className="flex items-center justify-center shrink-0">
                          <item.icon className="h-4 w-4" />
                        </span>
                        <span className="truncate">{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarSeparator />
        <SidebarGroup className="overflow-x-hidden">
          <SidebarGroupLabel>Resources</SidebarGroupLabel>
          <SidebarGroupContent className="overflow-x-hidden">
            <SidebarMenu>
              {supportNavResources.map((item) => {
                const isActive = pathname === item.url || pathname?.startsWith(item.url);
                return (
                  <SidebarMenuItem key={item.title} className="overflow-x-hidden">
                    <SidebarMenuButton asChild tooltip={item.title} isActive={isActive} className="overflow-x-hidden">
                      <Link href={item.url} className="overflow-x-hidden">
                        <span className="flex items-center justify-center shrink-0">
                          <item.icon className="h-4 w-4" />
                        </span>
                        <span className="truncate">{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="overflow-x-hidden">
        <SidebarMenu>
          {supportNavFooter.map((item) => (
            <SidebarMenuItem key={item.title} className="overflow-x-hidden">
              <SidebarMenuButton asChild tooltip={item.title} className="overflow-x-hidden">
                <Link href={item.url} className="overflow-x-hidden">
                  <span className="flex items-center justify-center shrink-0">
                    <item.icon className="h-4 w-4" />
                  </span>
                  <span className="truncate">{item.title}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
          <SidebarMenuItem className="overflow-x-hidden">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground overflow-x-hidden"
                >
                  <Avatar className="h-8 w-8 rounded-lg shrink-0">
                    <AvatarImage src="" alt={user?.full_name || "User"} />
                    <AvatarFallback className="rounded-lg">
                      {user?.full_name?.charAt(0) || user?.email?.charAt(0) || "U"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight min-w-0">
                    <span className="truncate font-semibold">
                      {user?.full_name || "User"}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {user?.email || ""}
                    </span>
                  </div>
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <section className="flex flex-row justify-center gap-6 items-center p-2">
                <img className = " h-full w-[40%] " src = "Powergrid-logo.png" />
                <img className = " h-full w-[35%]" src = "power.svg" />
              </section>
              <DropdownMenuContent
                className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
                side="right"
                align="end"
                sideOffset={4}
              >
                <DropdownMenuLabel className="p-0 font-normal">
                  <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                    <Avatar className="h-8 w-8 rounded-lg">
                      <AvatarImage src="" alt={user?.full_name || "User"} />
                      <AvatarFallback className="rounded-lg">
                        {user?.full_name?.charAt(0) || user?.email?.charAt(0) || "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-semibold">
                        {user?.full_name || "User"}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {user?.email || ""}
                      </span>
                    </div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem onClick={handleProfileClick}>
                    <User className="mr-2 h-4 w-4" />
                    <span>Profile</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Bell className="mr-2 h-4 w-4" />
                    <span>Notifications</span>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout}>
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      {/* Profile Modal */}
      {user && (
        <ProfileModal
          isOpen={showProfileModal}
          onClose={() => setShowProfileModal(false)}
          user={user}
        />
      )}
    </Sidebar>
  );
}
