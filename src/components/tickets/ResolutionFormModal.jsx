"use client";

import { useState, useEffect } from "react";
import { CheckCircle, AlertCircle, FileText } from "lucide-react";
import { getUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * ResolutionFormModal Component
 *
 * Allows support employees and admins to resolve tickets with resolution notes
 *
 * Props:
 * - ticket: Ticket object
 * - isOpen: Whether modal is open
 * - onClose: Callback to close modal
 * - onSuccess: Callback when resolution succeeds (receives updatedTicket)
 * - onCreateKB: Optional callback to create KB article from resolution
 * - ticketSource: Source of ticket (GLPI, solman, etc.)
 */
export default function ResolutionFormModal({
  ticket,
  isOpen,
  onClose,
  onSuccess,
  onCreateKB,
  ticketSource = "GLPI",
  initialResolutionNotes = "",
}) {
  const currentUser = getUser();
  const [resolutionNotes, setResolutionNotes] = useState(initialResolutionNotes);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [createKB, setCreateKB] = useState(false);

  // Update resolution notes when initialResolutionNotes changes (when modal opens with AI summary)
  useEffect(() => {
    if (isOpen && initialResolutionNotes) {
      setResolutionNotes(initialResolutionNotes);
    }
  }, [isOpen, initialResolutionNotes]);

  // Reset form when modal closes
  const handleClose = () => {
    setResolutionNotes("");
    setError(null);
    setCreateKB(false);
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!resolutionNotes.trim()) {
      setError("Please provide resolution notes");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      // Determine if this is a Solman ticket
      // Check multiple indicators: source prop, _source field, or solman-specific fields
      const isSolmanTicket =
        ticketSource === "solman" ||
        ticket?._source === "solman" ||
        ticket?.system_id !== undefined ||
        ticket?.component !== undefined ||
        (ticket?.status && !ticket?.status_id); // Solman uses status string, GLPI uses status_id

      console.log("ResolutionFormModal: Ticket source detection", {
        ticketId: ticket.id,
        ticketSource,
        _source: ticket?._source,
        isSolmanTicket,
        hasSystemId: ticket?.system_id !== undefined,
        hasComponent: ticket?.component !== undefined,
      });

      let apiEndpoint;
      let requestBody;
      let method;
      let response;
      let data;

      // Try Solman endpoint first if it looks like a Solman ticket
      if (isSolmanTicket) {
        apiEndpoint = `/api/solman/tickets/${ticket.id}`;
        method = "PUT";
        requestBody = {
          status: "Solved",
          resolution_notes: resolutionNotes.trim(),
          resolution: resolutionNotes.trim(),
        };

        response = await fetch(apiEndpoint, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody),
        });

        data = await response.json();

        // If Solman endpoint fails with 404, try GLPI endpoint as fallback
        if (response.status === 404) {
          console.log(
            `Ticket ${ticket.id} not found in solman_tickets, trying GLPI endpoint...`
          );
          // Fall through to GLPI endpoint
        } else if (!response.ok || !data.success) {
          const errorMessage =
            data.error || data.details || "Failed to resolve ticket";
          throw new Error(errorMessage);
        }
      }

      // Use GLPI endpoint if not Solman or if Solman endpoint returned 404
      if (!isSolmanTicket || (response && response.status === 404)) {
        apiEndpoint = "/api/tickets/update-status";
        method = "POST";
        requestBody = {
          ticket_id: ticket.id,
          status_id: 5, // Solved
          user_id: currentUser?.user_id,
          resolution_notes: resolutionNotes.trim(),
        };

        response = await fetch(apiEndpoint, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody),
        });

        data = await response.json();

        if (!response.ok || !data.success) {
          const errorMessage =
            data.error || data.details || "Failed to resolve ticket";
          console.error("ResolutionFormModal: GLPI endpoint error", {
            status: response.status,
            error: errorMessage,
            data,
          });
          throw new Error(errorMessage);
        }
      }

      // Prepare updated ticket object
      // Handle different response structures from Solman vs GLPI
      const updatedTicketData = data.ticket || data;
      const updatedTicket = {
        ...ticket,
        ...updatedTicketData,
        status: "Solved",
        status_id: 5,
        status_label: "Solved",
        resolution_notes: resolutionNotes.trim(),
        resolution: resolutionNotes.trim(),
        resolved_at: new Date().toISOString(),
      };

      // Call onSuccess callback with createKB flag
      // onSuccess should handle opening KB modal if createKB is true
      if (onSuccess) {
        onSuccess(updatedTicket, createKB, resolutionNotes.trim());
      }

      handleClose();
    } catch (err) {
      console.error("Error resolving ticket:", err);
      setError(err.message || "Failed to resolve ticket. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!ticket) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <CheckCircle className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1">
              <DialogTitle className="text-2xl font-bold text-foreground">
                Resolve Ticket
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground mt-1">
                Ticket #{ticket.id}: {ticket.name?.substring(0, 50)}
                {ticket.name?.length > 50 ? "..." : ""}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="px-6 pt-6 pb-4 space-y-6">
          {error && (
              <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                  <p className="text-destructive font-medium">Error</p>
                  <p className="text-destructive/80 text-sm">{error}</p>
              </div>
            </div>
          )}

            {/* Resolution Notes */}
            <div className="space-y-2">
              <label
                htmlFor="resolution_notes"
                className="block text-sm font-semibold text-foreground"
              >
                Resolution Notes <span className="text-destructive">*</span>
              </label>
              <p className="text-xs text-muted-foreground">
                Describe how you resolved this ticket. Include steps taken,
                solution applied, and any relevant details.
              </p>
              <Textarea
                id="resolution_notes"
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                rows={8}
                required
                className="resize-none min-h-[200px]"
                placeholder="Example:&#10;1. Identified the issue as a network connectivity problem&#10;2. Reset the network adapter&#10;3. Verified connectivity was restored&#10;4. Confirmed with user that issue is resolved"
              />
              {!resolutionNotes.trim() && (
                <p className="text-xs text-destructive mt-1">
                  This field is required
                </p>
              )}
            </div>

            {/* Create KB Article Option */}
            {onCreateKB && (
              <div className="flex items-start gap-3 p-4 bg-muted/50 rounded-lg border border-border">
                <input
                  type="checkbox"
                  id="create_kb"
                  checked={createKB}
                  onChange={(e) => setCreateKB(e.target.checked)}
                  className="mt-1 w-4 h-4 text-primary border-input rounded focus:ring-2 focus:ring-ring focus:ring-offset-2 cursor-pointer"
                />
                <label
                  htmlFor="create_kb"
                  className="flex-1 text-sm text-foreground cursor-pointer"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <FileText className="w-4 h-4 text-primary" />
                    <span className="font-medium">
                      Create Knowledge Base Article
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Create a knowledge base article from this resolution to help
                    with similar issues in the future.
                  </p>
                </label>
              </div>
            )}
          </div>

        {/* Footer */}
          <DialogFooter className="px-6 py-4 border-t border-border bg-muted/30">
            <div className="flex items-center justify-between w-full">
              <p className="text-sm text-muted-foreground flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
            This will mark the ticket as Solved
          </p>
          <div className="flex gap-3">
                <Button
              type="button"
                  variant="outline"
              onClick={handleClose}
              disabled={submitting}
            >
              Cancel
                </Button>
                <Button
              type="submit"
              onClick={handleSubmit}
              disabled={!resolutionNotes.trim() || submitting}
            >
              {submitting ? (
                <>
                      <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                  Resolving...
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  Resolve Ticket
                </>
              )}
                </Button>
          </div>
        </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
