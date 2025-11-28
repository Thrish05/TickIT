"use client";

import { useState, useEffect } from "react";
import { FileText, AlertCircle, Save } from "lucide-react";
import { getUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * CreateKBFromTicketModal Component
 *
 * Creates a Knowledge Base article from a resolved ticket
 */
export default function CreateKBFromTicketModal({
  ticketId,
  isOpen,
  onClose,
  onSuccess,
  ticketSource,
  ticketData,
  resolutionSteps,
}) {
  const currentUser = getUser();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [summary, setSummary] = useState("");
  const [category, setCategory] = useState("General");
  const [tags, setTags] = useState("");
  const [status, setStatus] = useState("published");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Pre-populate form when modal opens or ticket data changes
  useEffect(() => {
    if (isOpen && ticketData && resolutionSteps) {
      // Generate title from ticket name
      const ticketTitle =
        ticketData.name || ticketData.title || `Ticket #${ticketId}`;
      setTitle(ticketTitle);

      // Generate summary from ticket description (first 200 chars)
      const ticketDescription =
        ticketData.content || ticketData.description || "";
      setSummary(ticketDescription.substring(0, 200).trim());

      // Generate KB article template with resolution steps
      const kbTemplate = generateKBArticleTemplate(ticketData, resolutionSteps);
      setContent(kbTemplate);

      // Set category based on ticket category
      if (ticketData.itilcategory_label) {
        setCategory(ticketData.itilcategory_label);
      }

      // Generate tags from ticket info
      const generatedTags = generateTags(ticketData);
      setTags(generatedTags);
    }
  }, [isOpen, ticketData, resolutionSteps, ticketId]);

  // Generate KB article template
  const generateKBArticleTemplate = (ticket, resolution) => {
    const ticketTitle = ticket.name || ticket.title || `Ticket #${ticket.id}`;
    const ticketDescription = ticket.content || ticket.description || "";
    const ticketCategory = ticket.itilcategory_label || "General IT";
    const ticketPriority = ticket.priority_label || "Medium";

    return `# ${ticketTitle}

## Problem Description

${ticketDescription}

## Category
${ticketCategory}

## Priority
${ticketPriority}

## Resolution Steps

${formatResolutionSteps(resolution)}

## Additional Notes

- Ticket ID: #${ticket.id}
- Resolved on: ${new Date().toLocaleDateString()}
- Source: ${ticketSource || "GLPI"}

## Related Information

Add any additional context, related articles, or helpful resources here.
`;
  };

  // Format resolution steps for better readability
  const formatResolutionSteps = (resolution) => {
    if (!resolution) return "No resolution steps provided.";

    // Handle array format (from aiResolutionSteps)
    if (Array.isArray(resolution)) {
      return resolution
        .map((step, index) => {
          const stepNum = step.step || index + 1;
          const desc = step.description || step.action_taken || "";
          const action = step.action_taken || "";
          if (action && action !== desc) {
            return `${stepNum}. ${desc}\n   ${action}`;
          }
          return `${stepNum}. ${desc}`;
        })
        .join("\n\n");
    }

    // Handle string format
    const resolutionStr = String(resolution);

    // Check if resolution is already formatted (has numbered steps)
    if (
      resolutionStr.includes("\n") ||
      resolutionStr.includes("1.") ||
      resolutionStr.includes("-")
    ) {
      // Split by newlines and format each line
      const lines = resolutionStr.split("\n").filter((line) => line.trim());
      return lines
        .map((line, index) => {
          const trimmed = line.trim();
          // If line starts with a number or bullet, keep it as is
          if (/^[\d\-•]/.test(trimmed)) {
            return trimmed;
          }
          // Otherwise, add numbering
          return `${index + 1}. ${trimmed}`;
        })
        .join("\n");
    }

    // If it's a single paragraph, format it as steps
    const sentences = resolutionStr.split(/[.!?]+/).filter((s) => s.trim());
    return sentences
      .map((sentence, index) => `${index + 1}. ${sentence.trim()}.`)
      .join("\n");
  };

  // Generate tags from ticket information
  const generateTags = (ticket) => {
    const tagList = [];

    if (ticket.itilcategory_label) {
      tagList.push(ticket.itilcategory_label);
    }
    if (ticket.priority_label) {
      tagList.push(ticket.priority_label);
    }
    if (ticketSource) {
      tagList.push(ticketSource);
    }

    return tagList.join(", ");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!title.trim() || !content.trim()) {
      setError("Title and content are required");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      // Parse tags (comma-separated string to array)
      const tagsArray = tags
        .split(",")
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0);

      // Use the from-ticket endpoint which allows employees to create KB articles
      const response = await fetch("/api/knowledge-base/articles/from-ticket", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          summary: summary.trim() || null,
          category: category || "General",
          tags: tagsArray,
          status: status || "published",
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        const errorMessage =
          data.error || data.details || "Failed to create article";
        throw new Error(errorMessage);
      }

      // Call onSuccess callback with created article
      if (onSuccess) {
        onSuccess(data.article);
      }

      // Close modal
      onClose();
    } catch (err) {
      console.error("Error creating KB article:", err);
      setError(err.message || "Failed to create article. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    // Reset form
    setTitle("");
    setContent("");
    setSummary("");
    setCategory("General");
    setTags("");
    setStatus("published");
    setError(null);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1">
              <DialogTitle className="text-2xl font-bold text-foreground">
                Create Knowledge Base Article
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground mt-1">
                From Ticket #{ticketId}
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

            {/* Title */}
            <div className="space-y-2">
              <label
                htmlFor="kb_title"
                className="block text-sm font-semibold text-foreground"
              >
                Article Title <span className="text-destructive">*</span>
              </label>
              <Input
                id="kb_title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="Enter article title"
              />
            </div>

            {/* Summary */}
            <div className="space-y-2">
              <label
                htmlFor="kb_summary"
                className="block text-sm font-semibold text-foreground"
              >
                Summary
              </label>
              <Textarea
                id="kb_summary"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                rows={3}
                placeholder="Brief summary of the article (optional)"
              />
            </div>

            {/* Content */}
            <div className="space-y-2">
              <label
                htmlFor="kb_content"
                className="block text-sm font-semibold text-foreground"
              >
                Article Content <span className="text-destructive">*</span>
              </label>
              <p className="text-xs text-muted-foreground">
                The resolution steps have been pre-populated. You can edit and
                enhance the content.
              </p>
              <Textarea
                id="kb_content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                required
                rows={15}
                className="font-mono text-sm"
                placeholder="Article content (Markdown supported)"
              />
            </div>

            {/* Category and Tags */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label
                  htmlFor="kb_category"
                  className="block text-sm font-semibold text-foreground"
                >
                  Category
                </label>
                <select
                  id="kb_category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
                >
                  <option value="General">General</option>
                  <option value="VPN Access">VPN Access</option>
                  <option value="Network Issues">Network Issues</option>
                  <option value="Software Installation">
                    Software Installation
                  </option>
                  <option value="Hardware Repair">Hardware Repair</option>
                  <option value="Permissions & Access">
                    Permissions & Access
                  </option>
                  <option value="Database Issues">Database Issues</option>
                  <option value="Server Issues">Server Issues</option>
                  <option value="Security Incidents">Security Incidents</option>
                  <option value="Application Access">Application Access</option>
                  <option value="System Integration">System Integration</option>
                  <option value="General IT">General IT</option>
                </select>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="kb_tags"
                  className="block text-sm font-semibold text-foreground"
                >
                  Tags (comma-separated)
                </label>
                <Input
                  id="kb_tags"
                  type="text"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="tag1, tag2, tag3"
                />
              </div>
            </div>

            {/* Status */}
            <div className="space-y-2">
              <label
                htmlFor="kb_status"
                className="block text-sm font-semibold text-foreground"
              >
                Status
              </label>
              <select
                id="kb_status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

        {/* Footer */}
          <DialogFooter className="px-6 py-4 border-t border-border bg-muted/30">
            <div className="flex items-center justify-between w-full">
              <p className="text-sm text-muted-foreground flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
            This will create a new knowledge base article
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
              disabled={!title.trim() || !content.trim() || submitting}
            >
              {submitting ? (
                <>
                      <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Create Article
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
