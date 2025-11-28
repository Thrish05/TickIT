"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";

const getStatusColor = (status) => {
  switch (status) {
    case "met":
      return "bg-green-500";
    case "breached":
      return "bg-red-500";
    case "pending":
      return "bg-blue-500";
    default:
      return "bg-gray-500";
  }
};

const getStatusBadge = (status) => {
  switch (status) {
    case "met":
      return "bg-green-100 text-green-700 border border-green-200";
    case "breached":
      return "bg-red-100 text-red-700 border border-red-200";
    case "pending":
      return "bg-blue-100 text-blue-700 border border-blue-200";
    default:
      return "bg-gray-100 text-gray-700 border border-gray-200";
  }
};

const getAlertColor = (alertType) => {
  switch (alertType) {
    case "warning":
      return "bg-yellow-100 text-yellow-800 border border-yellow-300";
    case "critical":
      return "bg-orange-100 text-orange-800 border border-orange-300";
    case "breached":
      return "bg-red-100 text-red-800 border border-red-300";
    default:
      return "bg-gray-100 text-gray-800 border border-gray-300";
  }
};

const formatTime = (minutes) => {
  if (minutes === null || minutes === undefined) return "N/A";
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return `${hours}h ${mins}m`;
};

const formatDate = (dateString) => {
  if (!dateString) return "N/A";
  try {
    const date = new Date(dateString);
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateString;
  }
};

const ProgressBar = ({ remaining, total, status, label }) => {
  const percentage = total > 0 ? (remaining / total) * 100 : 0;
  const isLow = percentage <= 20;
  const isCritical = percentage <= 10;

  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center text-sm">
        <span className="font-medium text-gray-700">{label}</span>
        <span
          className={`font-semibold ${
            isCritical
              ? "text-red-600"
              : isLow
              ? "text-orange-600"
              : "text-gray-700"
          }`}
        >
          {formatTime(remaining)}
        </span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-2.5 overflow-hidden">
        <motion.div
          className={`h-full ${getStatusColor(status)}`}
          initial={{ width: 0 }}
          animate={{ width: `${Math.max(0, Math.min(100, percentage))}%` }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          style={{
            backgroundColor:
              status === "breached"
                ? "#ef4444"
                : isCritical
                ? "#f97316"
                : isLow
                ? "#f59e0b"
                : status === "met"
                ? "#10b981"
                : "#3b82f6",
          }}
        />
      </div>
      {status === "pending" && (
        <div className="text-xs text-gray-500">
          {percentage > 0
            ? `${percentage.toFixed(1)}% time remaining`
            : "Deadline passed"}
        </div>
      )}
    </div>
  );
};

export default function SlaStatusCard({ ticketId }) {
  const [slaData, setSlaData] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!ticketId) return;

    const fetchSlaStatus = async () => {
      try {
        setLoading(true);
        const response = await fetch(`/api/sla/process?ticket_id=${ticketId}`);
        const data = await response.json();

        if (data.success) {
          setSlaData(data.status);
          setAlerts(data.alerts || []);
        } else {
          setError(data.error || "Failed to fetch SLA status");
        }
      } catch (err) {
        console.error("Error fetching SLA status:", err);
        setError("Failed to load SLA information");
      } finally {
        setLoading(false);
      }
    };

    fetchSlaStatus();
    // Refresh every 30 seconds
    const interval = setInterval(fetchSlaStatus, 30000);
    return () => clearInterval(interval);
  }, [ticketId]);

  if (loading) {
    return (
      <div className="bg-white/35 backdrop-blur-3xl border border-white/60 rounded-2xl p-4 shadow-xl ring-2 ring-white/30">
        <div className="animate-pulse space-y-4">
          <div className="h-4 bg-gray-200 rounded w-1/3"></div>
          <div className="h-20 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  if (error || !slaData) {
    return (
      <div className="bg-white/35 backdrop-blur-3xl border border-white/60 rounded-2xl p-4 shadow-xl ring-2 ring-white/30">
        <h3 className="font-semibold text-gray-900 text-sm mb-2">SLA Status</h3>
        <p className="text-sm text-gray-500">
          {error || "No SLA tracking available for this ticket"}
        </p>
      </div>
    );
  }

  const slaDef = slaData.sla_definitions || {};
  const responseTotal = slaDef.response_time || 60;
  const resolutionTotal = slaDef.resolution_time || 480;

  return (
    <div className="bg-white/35 backdrop-blur-3xl border border-white/60 rounded-2xl p-4 shadow-xl ring-2 ring-white/30 space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-gray-200/50">
        <h3 className="font-semibold text-gray-900 text-sm flex items-center gap-2">
          <span className="w-1 h-5 bg-gradient-to-b from-blue-500 to-indigo-600 rounded"></span>
          SLA Status
        </h3>
        {slaDef.name && (
          <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
            {slaDef.name}
          </span>
        )}
      </div>

      {/* Response SLA - REMOVED: Since tickets are auto-assigned, response is always instant */}
      {/* Response time = Resolution time now, so we only show resolution time */}

      {/* Resolution SLA */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-gray-600">
            Resolution Time
          </span>
          <span
            className={`text-xs px-2 py-1 rounded font-semibold ${getStatusBadge(
              slaData.resolution_status
            )}`}
          >
            {slaData.resolution_status?.toUpperCase() || "PENDING"}
          </span>
        </div>
        <ProgressBar
          remaining={slaData.time_remaining_resolution || 0}
          total={resolutionTotal}
          status={slaData.resolution_status}
          label="Time Remaining"
        />
        <div className="text-xs text-gray-500">
          Deadline: {formatDate(slaData.resolution_deadline)}
        </div>
        {slaData.resolved_at && (
          <div className="text-xs text-green-600">
            ✓ Resolved: {formatDate(slaData.resolved_at)}
          </div>
        )}
      </div>

      {/* Time Statistics */}
      <div className="border-t border-gray-200/50 pt-3 space-y-2">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <span className="text-gray-500">Elapsed:</span>
            <span className="ml-1 font-semibold text-gray-700">
              {formatTime(slaData.time_elapsed)}
            </span>
          </div>
          <div>
            <span className="text-gray-500">Business:</span>
            <span className="ml-1 font-semibold text-gray-700">
              {formatTime(slaData.business_time_elapsed)}
            </span>
          </div>
        </div>
      </div>

      {/* Alerts - Only show resolution alerts (response alerts are disabled) */}
      {alerts.filter((alert) => alert.alert_category !== "response").length >
        0 && (
        <div className="border-t border-gray-200/50 pt-3 space-y-2">
          <h4 className="text-xs font-semibold text-gray-700">Recent Alerts</h4>
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {alerts
              .filter((alert) => alert.alert_category !== "response") // Filter out response alerts
              .slice(0, 3)
              .map((alert) => (
                <div
                  key={alert.id}
                  className={`text-xs px-2 py-1 rounded ${getAlertColor(
                    alert.alert_type
                  )}`}
                >
                  <div className="font-medium">{alert.alert_category}</div>
                  <div className="text-xs opacity-90">{alert.message}</div>
                  <div className="text-xs opacity-75 mt-1">
                    {formatDate(alert.sent_at)}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
