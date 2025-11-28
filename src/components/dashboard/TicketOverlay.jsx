import ReactMarkdown from "react-markdown";
import SlaStatusCard from "../sla/SlaStatusCard";

const statusConfig = {
  // Open: "bg-blue-100 text-blue-700 border border-blue-200",
  "In Progress": "bg-amber-100 text-amber-700 border border-amber-200",
  Pending: "bg-violet-100 text-violet-700 border border-violet-200",
  // Resolved: "bg-gray-100 text-gray-700 border border-gray-200",
  Closed: "bg-gray-100 text-gray-700 border border-purple-200",
  New: "bg-blue-100 text-blue-700 border border-blue-200",
  // "Processing (assigned)": "bg-blue-100 text-blue-700 border border-blue-200",
  // "Processing (planned)": "bg-blue-100 text-blue-700 border border-blue-200",
  Solved: "bg-green-100 text-green-700 border border-green-200",
};

const priorityConfig = {
  1: "bg-red-100 text-red-700 border border-red-200",
  2: "bg-orange-100 text-orange-700 border border-orange-200",
  3: "bg-yellow-100 text-yellow-700 border border-yellow-200",
  4: "bg-blue-100 text-blue-700 border border-blue-200",
  5: "bg-gray-100 text-gray-700 border border-gray-200",
  6: "bg-gray-100 text-gray-700 border border-gray-200",
};

const getStatusBadgeClass = (status) => {
  if (!status) return statusConfig.Open;
  if (statusConfig[status]) return statusConfig[status];

  const normalized = status.toLowerCase();

  if (normalized.includes("new") || normalized.includes("open"))
    return statusConfig.New || statusConfig.Open;

  if (
    normalized.includes("progress") ||
    normalized.includes("processing") ||
    normalized.includes("assigned") ||
    normalized.includes("planned")
  )
    return statusConfig["Processing (assigned)"] || statusConfig["In Progress"];

  if (normalized.includes("solved") || normalized.includes("resolved"))
    return statusConfig.Solved || statusConfig.Resolved;

  if (normalized.includes("closed")) return statusConfig.Closed;
  if (normalized.includes("pending")) return statusConfig.Pending;

  return statusConfig.Open;
};

const formatDateTime = (value) => {
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value ?? "-";
  }
};

const getRequesterInitial = (name) => {
  return name?.[0]?.toUpperCase() ?? "?";
};

const extractNameFromEmail = (email) => {
  if (!email) return "Unknown";
  const namePart = email.split("@")[0];
  return namePart
    .split(".")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const InfoCard = ({ children, className = "" }) => (
  <div
    className={`bg-white border border-gray-200/60 rounded-2xl p-5 shadow-md hover:shadow-lg transition-shadow duration-200 ${className}`}
  >
    {children}
  </div>
);

const InfoRow = ({ label, value, className = "" }) => (
  <div
    className={`flex justify-between items-start py-2.5 border-b border-gray-100 last:border-0 ${className}`}
  >
    <span className="text-sm font-semibold text-gray-600 flex-shrink-0 pr-4">
      {label}
    </span>
    <span className="text-sm text-gray-900 text-right font-bold">
      {value || "N/A"}
    </span>
  </div>
);

export default function TicketOverlay({ ticket, onClose }) {
  if (!ticket) return null;

  // Extract necessary data from ticket_details schema
  const {
    id,
    name,
    content,
    status_label,
    requesttypes_label,
    urgency_label,
    impact_label,
    priority_id,
    priority_label,
    itilcategory_label,
    _groups_assign_label,
    type_label,
    created_at,
    updated_at,
    users, // joined from FK relationship
  } = ticket;

  const status = status_label || "Open";
  const category = itilcategory_label || "";
  const assignedTeam = _groups_assign_label || "";

  // Pull requester details from joined users table
  const requesterName = users?.full_name || "Unknown User";
  const requesterEmail = users?.email || "unknown@example.com";

  const requesterInitial = getRequesterInitial(requesterName);
  const statusBadge = getStatusBadgeClass(status);
  const priorityBadge = priorityConfig[priority_id] || priorityConfig[3];

  const timeline = [
    {
      label: "Ticket created",
      detail: `Submitted by ${requesterName}`,
      timestamp: created_at,
      icon: "📝",
    },
    {
      label: `Assigned to ${assignedTeam || "Unassigned"}`,
      detail: "Team assignment completed",
      timestamp: created_at,
      icon: "👥",
    },
    {
      label: `Status updated to ${status}`,
      detail: "System update",
      timestamp: updated_at || created_at,
      icon: "🔄",
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-md px-4 py-6 overflow-y-auto">
      <div className="w-full max-w-6xl h-[95vh] bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-gray-200/50">
        {/* Enhanced Header */}
        <div className="bg-gradient-to-br from-blue-50 via-white to-indigo-50/30 border-b border-gray-200/60 px-6 py-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-3 flex-wrap">
                <span className="text-xs font-bold text-gray-700 bg-white/80 backdrop-blur-sm px-3 py-1.5 rounded-full border border-gray-200 shadow-sm">
                  TICKET #{id}
                </span>
                <span
                  className={`px-3 py-1.5 rounded-full text-xs font-bold shadow-sm ${statusBadge}`}
                >
                  {status}
                </span>
                <span
                  className={`px-3 py-1.5 rounded-full text-xs font-bold shadow-sm ${priorityBadge}`}
                >
                  {priority_label || `Priority ${priority_id}`}
                </span>
              </div>
              <h1 className="text-2xl font-bold text-gray-900 truncate pr-4 mb-2">
                {name}
              </h1>
              <div className="flex items-center gap-2 mt-2 text-sm text-gray-600">
                {category && (
                  <>
                    <span className="font-semibold text-gray-700">
                      {category}
                    </span>
                    {assignedTeam && <span className="text-gray-300">•</span>}
                  </>
                )}
                {assignedTeam && (
                  <span className="text-gray-600">{assignedTeam}</span>
                )}
              </div>
            </div>

            <button
              onClick={onClose}
              className="cursor-pointer active:scale-90 flex-shrink-0 w-10 h-10 rounded-full bg-white/80 hover:bg-white border border-gray-200 hover:border-gray-300 flex items-center justify-center text-gray-500 hover:text-gray-700 transition-all duration-200 shadow-sm hover:shadow-md"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-[380px_minmax(0,1fr)]">
          {/* Left Column - Enhanced Details */}
          <div className="border-r border-gray-200/60 p-6 overflow-y-auto bg-gradient-to-b from-gray-50/50 to-white">
            <div className="space-y-6">
              {/* Requester Card */}
              {/* <InfoCard>
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-br from-blue-100 to-blue-50 border border-blue-200 flex items-center justify-center text-lg font-bold text-blue-700">
                    {requesterInitial}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-gray-900 text-sm truncate">
                      {requesterName}
                    </h3>
                    <p className="text-sm text-gray-500 truncate">{requesterEmail}</p>
                    <p className="text-xs text-gray-400 mt-1">Requester</p>
                  </div>
                </div>
              </InfoCard> */}

              {/* Description Card */}
              <InfoCard>
                <h3 className="font-bold text-gray-900 text-base mb-4 flex items-center gap-2">
                  <span className="w-1 h-5 bg-gradient-to-b from-blue-500 to-indigo-600 rounded"></span>
                  Description
                </h3>
                <div className="prose prose-sm max-w-none text-gray-700 bg-gradient-to-br from-gray-50 to-white rounded-xl p-6 border border-gray-200/50 shadow-inner">
                  {content?.trim() ? (
                    <ReactMarkdown
                      components={{
                        h1: ({ children }) => (
                          <h1 className="text-lg font-bold text-gray-900 mt-5 mb-3 first:mt-0 border-b border-gray-200 pb-2">
                            {children}
                          </h1>
                        ),
                        h2: ({ children }) => (
                          <h2 className="text-base font-bold text-gray-900 mt-4 mb-2.5 first:mt-0 border-b border-gray-200/60 pb-1.5">
                            {children}
                          </h2>
                        ),
                        h3: ({ children }) => (
                          <h3 className="text-sm font-bold text-gray-900 mt-4 mb-2 first:mt-0">
                            {children}
                          </h3>
                        ),
                        h4: ({ children }) => (
                          <h4 className="text-sm font-bold text-gray-900 mt-3 mb-1.5 first:mt-0">
                            {children}
                          </h4>
                        ),
                        h5: ({ children }) => (
                          <h5 className="text-sm font-bold text-gray-900 mt-3 mb-1.5 first:mt-0">
                            {children}
                          </h5>
                        ),
                        h6: ({ children }) => (
                          <h6 className="text-sm font-bold text-gray-900 mt-2 mb-1 first:mt-0">
                            {children}
                          </h6>
                        ),
                        p: ({ children }) => (
                          <p className="text-gray-700 mb-3 leading-relaxed text-sm">
                            {children}
                          </p>
                        ),
                        strong: ({ children }) => (
                          <strong className="font-bold text-gray-900">
                            {children}
                          </strong>
                        ),
                        em: ({ children }) => (
                          <em className="italic text-gray-700">{children}</em>
                        ),
                        ul: ({ children }) => (
                          <ul className="list-disc list-outside text-gray-700 space-y-1.5 mb-3 ml-5">
                            {children}
                          </ul>
                        ),
                        ol: ({ children }) => (
                          <ol className="list-decimal list-outside text-gray-700 space-y-1.5 mb-3 ml-5">
                            {children}
                          </ol>
                        ),
                        li: ({ children }) => (
                          <li className="text-gray-700 text-sm leading-relaxed">
                            {children}
                          </li>
                        ),
                        code: ({ children }) => (
                          <code className="bg-gray-200 px-1.5 py-0.5 rounded text-xs font-mono text-gray-800">
                            {children}
                          </code>
                        ),
                        pre: ({ children }) => (
                          <pre className="bg-gray-100 p-3 rounded-lg overflow-x-auto mb-3 border border-gray-200">
                            {children}
                          </pre>
                        ),
                        blockquote: ({ children }) => (
                          <blockquote className="border-l-4 border-blue-400 pl-4 italic text-gray-600 my-3 bg-blue-50/50 py-2 rounded-r">
                            {children}
                          </blockquote>
                        ),
                        hr: () => <hr className="my-4 border-gray-300" />,
                        a: ({ children, href }) => (
                          <a
                            href={href}
                            className="text-blue-600 hover:text-blue-800 underline font-medium"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {children}
                          </a>
                        ),
                      }}
                    >
                      {formatDescription(content.trim())}
                    </ReactMarkdown>
                  ) : (
                    <p className="text-gray-400 italic text-sm">
                      No description provided
                    </p>
                  )}
                </div>
              </InfoCard>

              {/* Ticket Details Card */}
              <InfoCard>
                <h3 className="font-bold text-gray-900 text-base mb-4 pb-3 border-b border-gray-200 flex items-center gap-2">
                  <span className="w-1 h-5 bg-gradient-to-b from-blue-500 to-indigo-600 rounded"></span>
                  Ticket Details
                </h3>
                <div className="space-y-1">
                  <InfoRow label="Request Type" value={requesttypes_label} />
                  <InfoRow label="Category" value={category} />
                  <InfoRow label="Type" value={type_label} />
                  <InfoRow label="Assigned Team" value={assignedTeam} />
                  <InfoRow label="Urgency" value={urgency_label} />
                  <InfoRow label="Impact" value={impact_label} />
                </div>
              </InfoCard>

              {/* SLA Status Card */}
              <SlaStatusCard ticketId={id} />

              {/* Timeline Card */}
            </div>
          </div>

          {/* Right Column - Enhanced Timeline */}
          <div className="p-6 overflow-y-auto bg-gradient-to-b from-white to-gray-50/30 z-2">
            <div className="max-w-2xl mx-auto">
              <div className="mb-8">
                <h2 className="text-xl font-bold text-gray-900 mb-2 flex items-center gap-2">
                  <span className="w-1 h-6 bg-gradient-to-b from-blue-500 to-indigo-600 rounded"></span>
                  Activity Timeline
                </h2>
                <p className="text-sm text-gray-600 ml-3">
                  Recent updates and status changes
                </p>
              </div>

              <div className="space-y-4">
                {timeline.map((event, idx) => (
                  <div key={idx} className="relative flex gap-4 group">
                    {/* Timeline line */}
                    {idx !== timeline.length - 1 && (
                      <div className="absolute left-6 top-12 bottom-0 w-0.5 bg-gradient-to-b from-blue-200 to-gray-200 group-last:hidden" />
                    )}

                    {/* Icon */}
                    <div className="flex-shrink-0 w-12 h-12 rounded-full bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-200/60 flex items-center justify-center text-base shadow-md">
                      {event.icon}
                    </div>
                    {/* Content */}
                    <div className="flex-1 min-w-0 bg-white rounded-xl border border-gray-200/60 p-5 hover:shadow-lg hover:border-blue-200/60 transition-all duration-200 shadow-sm">
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="font-bold text-gray-900 text-sm">
                          {event.label}
                        </h4>
                        <span className="text-xs text-gray-500 font-medium flex-shrink-0 ml-3 bg-gray-50 px-2 py-1 rounded">
                          {formatDateTime(event.timestamp)}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mb-3 leading-relaxed">
                        {event.detail}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-gray-400 bg-gray-50/50 px-2 py-1 rounded">
                        <span>System</span>
                        <span>•</span>
                        <span>Automatic update</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Additional Info Section */}
              <div className="mt-8 p-5 bg-gradient-to-br from-amber-50 to-orange-50/50 border border-amber-200/60 rounded-xl shadow-md">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-6 h-6 text-amber-600 text-lg">
                    💡
                  </div>
                  <div>
                    <h4 className="font-bold text-amber-900 text-sm mb-1.5">
                      Need Help?
                    </h4>
                    <p className="text-amber-800 text-sm leading-relaxed">
                      Contact the support team if you need immediate assistance
                      with this ticket.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
const formatDescription = (text) => {
  if (!text) return "";
  const lines = String(text).split("\n");
  const transformed = lines.map((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return line; // Preserve empty lines

    // Pattern 1: Label: value (e.g., "Category: Software", "Status: Open")
    const labelPattern = /^\s*([A-Za-z][\w\s\/&()-]{1,50}):\s*(.*)$/;
    const labelMatch = trimmed.match(labelPattern);
    if (labelMatch) {
      const label = labelMatch[1].trim();
      const rest = labelMatch[2];
      // If there's content after the colon, make label bold
      if (rest) {
        return `**${label}:** ${rest}`;
      }
      // If it's just a label with colon, treat as heading
      return `### ${label}`;
    }

    // Pattern 2: All caps line (likely a heading) - but not if it's very long
    if (
      trimmed === trimmed.toUpperCase() &&
      trimmed.length < 80 &&
      /^[A-Z\s\-_]+$/.test(trimmed)
    ) {
      return `### ${trimmed}`;
    }

    // Pattern 3: Short line ending with colon (likely a heading)
    if (
      trimmed.endsWith(":") &&
      trimmed.length < 60 &&
      !trimmed.includes("://")
    ) {
      return `### ${trimmed.slice(0, -1)}`;
    }

    // Pattern 4: Lines that look like section headers (short, no punctuation except dashes/underscores)
    if (
      trimmed.length < 50 &&
      /^[A-Z][a-zA-Z\s\-_]+$/.test(trimmed) &&
      !trimmed.includes(".") &&
      !trimmed.includes(",")
    ) {
      // Check if next line has content (making this likely a heading)
      const nextLine = lines[index + 1]?.trim();
      if (nextLine && nextLine.length > 10) {
        return `### ${trimmed}`;
      }
    }

    return line;
  });
  return transformed.join("\n");
};
const handleCopy = (text) => {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(String(text || ""));
    }
  } catch {}
};