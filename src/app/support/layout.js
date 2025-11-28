// app/support/layout.js
"use client";

import RouteGuard from "@/components/authentication/RouteGuard";
import { SupportSidebar } from "@/components/SupportSidebar";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";

export default function SupportLayout({ children }) {
  return (
    <RouteGuard allowedRoles={["support employee"]}>
      <SidebarProvider>
        <SupportSidebar />
        <SidebarInset>
          {children}
        </SidebarInset>
      </SidebarProvider>
    </RouteGuard>
  );
}
