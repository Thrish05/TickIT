"use client";

import * as React from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  IconChevronLeft,
  IconChevronRight,
  IconChevronsLeft,
  IconChevronsRight,
  IconCircleCheckFilled,
  IconLoader,
} from "@tabler/icons-react";
import { Users, CheckCircle2, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ReassignModal from "@/components/tickets/ReassignModal";
import { getUser } from "@/lib/auth";
import { supabase } from "@/lib/supabaseClient";

const getStatusBadge = (status) => {
  const statusLower = status?.toLowerCase() || "";
  if (statusLower.includes("solved") || statusLower.includes("closed")) {
    return (
      <Badge
        variant="outline"
        className="text-green-600 border-green-200 bg-green-50 whitespace-nowrap px-2 py-1 text-xs"
      >
        <IconCircleCheckFilled className="fill-green-500 size-3 mr-1 flex-shrink-0" />
        <span className="truncate">{status}</span>
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="text-muted-foreground whitespace-nowrap px-2 py-1 text-xs"
    >
      <IconLoader className="size-3 mr-1 animate-spin flex-shrink-0" />
      <span className="truncate">{status}</span>
    </Badge>
  );
};

const getPriorityBadge = (priority) => {
  const priorityLower = priority?.toLowerCase() || "";
  if (priorityLower.includes("very high") || priorityLower.includes("high")) {
    return (
      <Badge
        variant="outline"
        className="text-red-600 border-red-200 bg-red-50 whitespace-nowrap px-2 py-1 text-xs"
      >
        <span className="truncate">{priority}</span>
      </Badge>
    );
  }
  if (priorityLower.includes("medium")) {
    return (
      <Badge
        variant="outline"
        className="text-yellow-600 border-yellow-200 bg-yellow-50 whitespace-nowrap px-2 py-1 text-xs"
      >
        <span className="truncate">{priority}</span>
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="text-muted-foreground whitespace-nowrap px-2 py-1 text-xs"
    >
      <span className="truncate">{priority}</span>
    </Badge>
  );
};

export function TicketDetailsTable({ tickets = [], onTicketClick }) {
  const [sorting, setSorting] = React.useState([]);
  const [columnFilters, setColumnFilters] = React.useState([]);
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  });

  // Reassign functionality
  const [reassignModalOpen, setReassignModalOpen] = React.useState(false);
  const [ticketToReassign, setTicketToReassign] = React.useState(null);
  const [reassignmentMap, setReassignmentMap] = React.useState({});
  const [slaTrackingMap, setSlaTrackingMap] = React.useState({});
  const [reassignSuccessMessage, setReassignSuccessMessage] =
    React.useState(null);
  const [mounted, setMounted] = React.useState(false);
  const [user, setUser] = React.useState(null);
  const [isAdmin, setIsAdmin] = React.useState(false);

  // Only get user data on client side to avoid hydration mismatch
  React.useEffect(() => {
    setMounted(true);
    const currentUser = getUser();
    setUser(currentUser);
    setIsAdmin(
      currentUser?.role === "admin" ||
        currentUser?.role === "super admin" ||
        currentUser?.role === "super_admin"
    );
  }, []);

  // Group tickets by status for tabs
  const ticketsByStatus = React.useMemo(() => {
    const groups = {
      all: tickets,
      new: tickets.filter((t) => t.status_label === "New"),
      processing: tickets.filter(
        (t) =>
          t.status_label === "Processing (assigned)" ||
          t.status_label === "Processing (planned)"
      ),
      pending: tickets.filter((t) => t.status_label === "Pending"),
      resolved: tickets.filter(
        (t) => t.status_label === "Solved" || t.status_label === "Closed"
      ),
    };
    return groups;
  }, [tickets]);

  const [activeTab, setActiveTab] = React.useState("all");

  // Fetch SLA tracking data and reassignment data
  React.useEffect(() => {
    if (!isAdmin || tickets.length === 0) return;

    const fetchSlaAndReassignmentData = async () => {
      try {
        const ticketIds = tickets.map((t) => t.id);

        // Fetch SLA tracking
        const { data: slaData, error: slaError } = await supabase
          .from("sla_tracking")
          .select("*")
          .in("ticket_id", ticketIds);

        if (!slaError && slaData) {
          const slaMap = {};
          slaData.forEach((record) => {
            slaMap[record.ticket_id] = record;
          });
          setSlaTrackingMap(slaMap);
        }

        // Fetch reassignment data
        const { data: reassignData, error: reassignError } = await supabase
          .from("escalation_tracking")
          .select("*")
          .in("ticket_id", ticketIds)
          .eq("escalation_type", "reassign");

        if (!reassignError && reassignData) {
          const reassignmentMap = {};
          reassignData.forEach((record) => {
            if (
              !reassignmentMap[record.ticket_id] ||
              new Date(record.created_at) >
                new Date(reassignmentMap[record.ticket_id].created_at)
            ) {
              reassignmentMap[record.ticket_id] = record;
            }
          });

          // Fetch user names for reassigned users
          const userIds = Object.values(reassignmentMap)
            .map((r) => r.to_user_id)
            .filter(Boolean);
          if (userIds.length > 0) {
            const { data: usersData } = await supabase
              .from("users")
              .select("user_id, full_name, email")
              .in("user_id", userIds);

            if (usersData) {
              const userNamesMap = {};
              usersData.forEach((u) => {
                userNamesMap[u.user_id] = u.full_name || u.email;
              });
              Object.keys(reassignmentMap).forEach((ticketId) => {
                reassignmentMap[ticketId].to_user_name =
                  userNamesMap[reassignmentMap[ticketId].to_user_id] ||
                  "team member";
              });
            }
          }

          setReassignmentMap(reassignmentMap);
        }
      } catch (error) {
        console.error("Error fetching SLA and reassignment data:", error);
      }
    };

    fetchSlaAndReassignmentData();
  }, [isAdmin, tickets]);

  // Check if resolution SLA is breached (only resolution, not response)
  const isSlaBreached = React.useCallback(
    (ticket) => {
      const slaData = slaTrackingMap[ticket.id];
      if (!slaData) return false;
      // Show reassign button only if resolution SLA is breached
      // Response SLA breaches are not shown (user doesn't want response breach alerts)
      return slaData.resolution_status === "breached";
    },
    [slaTrackingMap]
  );

  // Handle reassign button click
  const handleReassignClick = React.useCallback((e, ticket) => {
    e.stopPropagation(); // Prevent ticket row click
    setTicketToReassign(ticket);
    setReassignModalOpen(true);
  }, []);

  // Handle successful reassignment
  const handleReassignSuccess = React.useCallback(
    async (responseData) => {
      const ticketId = ticketToReassign?.id;
      const assignedToUserId =
        responseData?.assigned_to || responseData?.to_user_id;

      // Fetch member name
      let memberName = "team member";
      if (assignedToUserId) {
        try {
          const { data: memberData } = await supabase
            .from("users")
            .select("full_name, email")
            .eq("user_id", assignedToUserId)
            .maybeSingle();

          if (memberData) {
            memberName =
              memberData.full_name || memberData.email || "team member";
          }
        } catch (err) {
          console.error("Error fetching member name:", err);
        }
      }

      // Update reassignmentMap
      if (ticketId && assignedToUserId) {
        setReassignmentMap((prevMap) => ({
          ...prevMap,
          [ticketId]: {
            to_user_id: assignedToUserId,
            to_user_name: memberName,
            created_at: new Date().toISOString(),
          },
        }));

        // Show success message (persists until manually dismissed)
        setReassignSuccessMessage(
          `Ticket #${ticketId} has been reassigned to ${memberName}`
        );
        // Don't auto-dismiss - let it stay visible
      }

      setReassignModalOpen(false);
      setTicketToReassign(null);
    },
    [ticketToReassign]
  );

  // Ensure columns are consistent between server and client (no admin column until mounted)
  const columns = React.useMemo(
    () => [
      {
        accessorKey: "id",
        header: () => <div className="text-right w-16">#</div>,
        cell: ({ row }) => (
          <div className="font-medium py-2 text-right w-16">
            #{row.original.id}
          </div>
        ),
      },
      {
        accessorKey: "name",
        header: "Title",
        cell: ({ row }) => (
          <div className="py-2 min-w-[250px] max-w-[350px]">
            <div className="font-medium truncate mb-1">
              {row.original.name || "Untitled"}
            </div>
            {row.original.content && (
              <div className="text-xs text-muted-foreground line-clamp-2 leading-relaxed break-words">
                {row.original.content}
              </div>
            )}
          </div>
        ),
      },
      {
        accessorKey: "itilcategory_label",
        header: "Section Type",
        cell: ({ row }) => (
          <div className="py-2 min-w-[130px] max-w-[180px]">
            <Badge
              variant="outline"
              className="text-muted-foreground px-2 py-1 text-xs truncate block w-full"
            >
              {row.original.itilcategory_label || "Uncategorized"}
            </Badge>
          </div>
        ),
      },
      {
        accessorKey: "status_label",
        header: "Status",
        cell: ({ row }) => (
          <div className="py-2 min-w-[140px] max-w-[180px]">
            <div className="flex items-center">
              {getStatusBadge(row.original.status_label)}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "priority_label",
        header: "Priority",
        cell: ({ row }) => (
          <div className="py-2 min-w-[110px] max-w-[150px]">
            <div className="flex items-center">
              {getPriorityBadge(row.original.priority_label)}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "users",
        header: "Requester",
        cell: ({ row }) => (
          <div className="py-2 text-sm truncate min-w-[100px] max-w-[150px]">
            {row.original.users?.full_name ||
              row.original.users?.email ||
              "Unknown"}
          </div>
        ),
      },
      // Reassign column (only for admins and after mounting to avoid hydration mismatch)
      ...(mounted && isAdmin
        ? [
            {
              accessorKey: "reassign",
              header: "Actions",
              cell: ({ row }) => {
                const ticket = row.original;
                const isReassigned = reassignmentMap[ticket.id];
                // Only admins can reassign, and only if:
                // 1. Ticket is not solved/closed
                // 2. SLA is breached (response OR resolution)
                // 3. Ticket hasn't been reassigned before
                const canReassign =
                  ticket.status_id !== 5 &&
                  ticket.status_id !== 6 &&
                  isSlaBreached(ticket) &&
                  !isReassigned;

                return (
                  <div
                    className="py-2 min-w-[140px] max-w-[180px]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isReassigned ? (
                      <div className="px-2 py-1 bg-green-50 text-green-700 rounded-lg text-xs font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">
                          Reassigned to{" "}
                          {reassignmentMap[ticket.id].to_user_name ||
                            "team member"}
                        </span>
                      </div>
                    ) : canReassign ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => handleReassignClick(e, ticket)}
                        className="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-700 border-red-200 text-xs whitespace-nowrap"
                      >
                        <Users className="w-3 h-3 mr-1" />
                        Reassign
                      </Button>
                    ) : null}
                  </div>
                );
              },
            },
          ]
        : []),
    ],
    [
      onTicketClick,
      mounted,
      isAdmin,
      reassignmentMap,
      isSlaBreached,
      handleReassignClick,
    ]
  );

  const currentTickets = ticketsByStatus[activeTab] || [];

  const table = useReactTable({
    data: currentTickets,
    columns,
    state: {
      sorting,
      columnFilters,
      pagination,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="space-y-4">
      {/* Success Message */}
      <AnimatePresence>
        {reassignSuccessMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="p-4 bg-green-50 border border-green-200 rounded-lg flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
              <p className="text-green-800 font-medium">
                {reassignSuccessMessage}
              </p>
            </div>
            <button
              onClick={() => setReassignSuccessMessage(null)}
              className="text-green-600 hover:text-green-800 transition-colors"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex items-center justify-between">
          <TabsList>
            <TabsTrigger value="all">
              All ({ticketsByStatus.all.length})
            </TabsTrigger>
            <TabsTrigger value="new">
              New ({ticketsByStatus.new.length})
            </TabsTrigger>
            <TabsTrigger value="processing">
              Processing ({ticketsByStatus.processing.length})
            </TabsTrigger>
            <TabsTrigger value="pending">
              Pending ({ticketsByStatus.pending.length})
            </TabsTrigger>
            <TabsTrigger value="resolved">
              Resolved ({ticketsByStatus.resolved.length})
            </TabsTrigger>
          </TabsList>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm">
              Customize Columns
            </Button>
            <Button variant="outline" size="sm">
              + Add Section
            </Button>
          </div>
        </div>

        <TabsContent value={activeTab} className="space-y-4">
          <div className="rounded-md border w-full overflow-hidden">
            <div className="w-full overflow-x-auto">
              <Table className="w-full min-w-[1000px]">
                <TableHeader>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <TableRow key={headerGroup.id}>
                      {headerGroup.headers.map((header) => (
                        <TableHead key={header.id} className="overflow-hidden">
                          {header.isPlaceholder
                            ? null
                            : flexRender(
                                header.column.columnDef.header,
                                header.getContext()
                              )}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {table.getRowModel().rows?.length ? (
                    table.getRowModel().rows.map((row) => (
                      <TableRow
                        key={row.id}
                        data-state={row.getIsSelected() && "selected"}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => onTicketClick?.(row.original)}
                      >
                        {row.getVisibleCells().map((cell) => (
                          <TableCell
                            key={cell.id}
                            className="px-3 py-2 align-top"
                          >
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext()
                            )}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={columns.length}
                        className="h-24 text-center"
                      >
                        No tickets found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">
              {table.getFilteredRowModel().rows.length} ticket(s) total
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => table.setPageIndex(0)}
                disabled={!table.getCanPreviousPage()}
              >
                <IconChevronsLeft className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                <IconChevronLeft className="size-4" />
              </Button>
              <div className="text-sm">
                Page {table.getState().pagination.pageIndex + 1} of{" "}
                {table.getPageCount()}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                <IconChevronRight className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => table.setPageIndex(table.getPageCount() - 1)}
                disabled={!table.getCanNextPage()}
              >
                <IconChevronsRight className="size-4" />
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Reassign Modal */}
      <ReassignModal
        ticket={ticketToReassign}
        isOpen={reassignModalOpen}
        onClose={() => {
          setReassignModalOpen(false);
          setTicketToReassign(null);
        }}
        onSuccess={handleReassignSuccess}
      />
    </div>
  );
}
