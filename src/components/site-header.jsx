"use client";

import { usePathname } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import NotificationBell from "@/components/NotificationBell";
import { getUser } from "@/lib/auth";
import { useEffect, useState } from "react";

export function SiteHeader() {
  const pathname = usePathname();
  const [user, setUser] = useState(null);

  useEffect(() => {
    setUser(getUser());
  }, []);

  // Determine header title based on route
  const getHeaderTitle = () => {
    if (pathname?.startsWith("/employee")) {
      return "Employee Dashboard";
    } else if (pathname?.startsWith("/dashboard")) {
      return "Admin Dashboard";
    } else if (pathname?.startsWith("/support")) {
      return "Support Dashboard";
    } else if (pathname?.startsWith("/super_admin")) {
      return "Super Admin Dashboard";
    }
    return "Dashboard";
  };

  // Show notification bell only on dashboard routes for admins
  const showNotificationBell = pathname?.startsWith("/dashboard");
  // For admin alerts, pass null (shows alerts where assigned_user_id IS NULL)
  // For team member alerts, pass user.user_id
  const notificationUserId = showNotificationBell ? null : null;

  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
      <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mx-2 data-[orientation=vertical]:h-4"
        />
        <h1 className="text-base font-medium">{getHeaderTitle()}</h1>
        <div className="ml-auto flex items-center gap-2">
          {showNotificationBell && (
            <NotificationBell userId={notificationUserId} />
          )}
        </div>
      </div>
    </header>
  );
}
