// app/(employee)/layout.js
"use client";

import { EmployeeSidebar } from "@/components/EmployeeSidebar";
import { SiteHeader } from "@/components/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import RouteGuard from "@/components/authentication/RouteGuard";

export default function EmployeeLayout({ children }) {
  return (
    <RouteGuard allowedRoles={["employee", "support employee"]}>
      <SidebarProvider
        style={{
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        }}
      >
        <EmployeeSidebar variant="inset" />
        <SidebarInset>
          <SiteHeader />
          <div className="flex flex-1 flex-col">
            <div className="@container/main flex flex-1 flex-col gap-2">
              {children}
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </RouteGuard>
  );
}
