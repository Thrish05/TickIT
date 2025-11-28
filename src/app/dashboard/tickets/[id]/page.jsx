"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { SiteHeader } from "@/components/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import EnhancedTicketDetail from "@/components/tickets/EnhancedTicketDetail";
import { supabase } from "@/lib/supabaseClient";
import { getUser } from "@/lib/auth";

export default function TicketDetailPage() {
  const router = useRouter();
  const params = useParams();
  const ticketId = params?.id;
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);

  useEffect(() => {
    setUser(getUser());
  }, []);

  useEffect(() => {
    if (!ticketId) {
      setLoading(false);
      return;
    }

    const fetchTicket = async () => {
      try {
        setLoading(true);
        const ticketIdNum = parseInt(ticketId);

        // Try to fetch from ticket_details first
        const { data: ticketDetailsData, error: ticketDetailsError } =
          await supabase
            .from("ticket_details")
            .select(
              `
              *,
              users: _users_requester_id ( full_name, email )
            `
            )
            .eq("id", ticketIdNum)
            .single();

        if (!ticketDetailsError && ticketDetailsData) {
          setTicket({
            ...ticketDetailsData,
            _is_solman: false,
          });
          setLoading(false);
          return;
        }

        // If not found in ticket_details, try solman_tickets
        const { data: solmanData, error: solmanError } = await supabase
          .from("solman_tickets")
          .select("*")
          .eq("id", ticketIdNum)
          .single();

        if (!solmanError && solmanData) {
          // Normalize solman ticket
          const statusMap = {
            New: { id: 1, label: "New" },
            Processing: { id: 2, label: "Processing (assigned)" },
            Pending: { id: 4, label: "Pending" },
            Solved: { id: 5, label: "Solved" },
            Closed: { id: 6, label: "Closed" },
          };
          const statusInfo = statusMap[solmanData.status] || {
            id: 1,
            label: "New",
          };

          const priorityMap = {
            "Very High": { id: 5, label: "Very High" },
            High: { id: 4, label: "High" },
            Medium: { id: 3, label: "Medium" },
            Low: { id: 2, label: "Low" },
            "Very Low": { id: 1, label: "Very Low" },
          };
          const priorityInfo = priorityMap[solmanData.priority] || {
            id: 3,
            label: "Medium",
          };

          const normalizedTicket = {
            ...solmanData,
            id: solmanData.id,
            name: solmanData.title,
            content: solmanData.description,
            status_id: statusInfo.id,
            status_label: statusInfo.label,
            requesttypes_id: 8,
            requesttypes_label: "Solman",
            priority_id: priorityInfo.id,
            priority_label: priorityInfo.label,
            itilcategory_label:
              solmanData.category ||
              solmanData.incident_type ||
              "Uncategorized",
            _is_solman: true,
            users: solmanData.requester_name
              ? {
                  full_name: solmanData.requester_name,
                  email: solmanData.requester_email,
                }
              : null,
          };

          setTicket(normalizedTicket);
        } else {
          console.error("Ticket not found:", ticketId);
        }
      } catch (error) {
        console.error("Error fetching ticket:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchTicket();
  }, [ticketId]);

  const handleClose = () => {
    router.push("/dashboard/tickets");
  };

  if (loading) {
    return (
      <SidebarProvider
        style={{
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        }}
      >
        <AppSidebar variant="inset" />
        <SidebarInset>
          <SiteHeader />
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
              <p className="mt-2 text-gray-500">Loading ticket...</p>
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    );
  }

  if (!ticket) {
    return (
      <SidebarProvider
        style={{
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        }}
      >
        <AppSidebar variant="inset" />
        <SidebarInset>
          <SiteHeader />
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <p className="text-gray-500">Ticket not found</p>
              <button
                onClick={handleClose}
                className="mt-4 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
              >
                Go Back
              </button>
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    );
  }

  return (
    <SidebarProvider
      style={{
        "--sidebar-width": "calc(var(--spacing) * 72)",
        "--header-height": "calc(var(--spacing) * 12)",
      }}
    >
      <AppSidebar variant="inset" />
      <SidebarInset>
        <SiteHeader />
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex flex-1 flex-col overflow-auto">
            <EnhancedTicketDetail
              ticket={ticket}
              onClose={handleClose}
              isFullPage={true}
            />
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
