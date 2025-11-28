"use client";

import { useMemo } from "react";
import { Line, Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  BarElement,
} from "chart.js";

// Register ChartJS components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  BarElement
);

/**
 * Ticket Timeline Chart
 * Shows the progression of ticket status over time
 */
export function TicketTimelineChart({ ticket, history = [] }) {
  const chartData = useMemo(() => {
    if (!ticket) return null;

    const timeline = [];
    
    // Add creation event
    timeline.push({
      date: new Date(ticket.created_at),
      status: "Created",
      label: "Ticket Created",
    });

    // Add status changes from history if available
    if (history && history.length > 0) {
      history.forEach((event) => {
        timeline.push({
          date: new Date(event.created_at || event.timestamp),
          status: event.status || event.action,
          label: event.description || `${event.status || event.action}`,
        });
      });
    } else {
      // Fallback: use current status
      timeline.push({
        date: new Date(ticket.updated_at || ticket.created_at),
        status: ticket.status_label || ticket.status || "Current",
        label: `Current: ${ticket.status_label || ticket.status}`,
      });
    }

    // Sort by date
    timeline.sort((a, b) => a.date - b.date);

    const labels = timeline.map((item) => {
      const date = item.date;
      return date.toLocaleDateString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    });

    // Create a numeric progression for visualization
    const data = timeline.map((_, index) => index + 1);

    return {
      labels,
      timeline, // Store timeline for tooltip
      datasets: [
        {
          label: "Status Progression",
          data,
          fill: false,
          backgroundColor: "rgba(59, 130, 246, 0.1)",
          borderColor: "rgba(59, 130, 246, 0.8)",
          tension: 0.4,
          pointBackgroundColor: "rgba(59, 130, 246, 1)",
          pointBorderColor: "#fff",
          pointBorderWidth: 2,
          pointRadius: 6,
          pointHoverRadius: 8,
        },
      ],
    };
  }, [ticket, history]);

  if (!chartData) return null;

  return (
    <Line
      data={chartData}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false,
          },
          title: {
            display: true,
            text: "Ticket Timeline",
            font: { size: 16, weight: "bold" },
          },
          tooltip: {
            callbacks: {
              label: function (context) {
                return `Event ${context.parsed.y}: ${context.label}`;
              },
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              stepSize: 1,
              callback: function (value) {
                return `Event ${value}`;
              },
            },
            title: {
              display: true,
              text: "Timeline Events",
            },
          },
          x: {
            title: {
              display: true,
              text: "Date & Time",
            },
            ticks: {
              maxRotation: 45,
              minRotation: 45,
            },
          },
        },
      }}
    />
  );
}

/**
 * SLA Progress Chart
 * Visualizes SLA deadlines and current status
 */
export function SLAProgressChart({ ticket, slaTracking }) {
  const chartData = useMemo(() => {
    if (!slaTracking || !ticket) return null;

    const now = new Date();
    const created = new Date(ticket.created_at);
    const responseDeadline = slaTracking.response_deadline
      ? new Date(slaTracking.response_deadline)
      : null;
    const resolutionDeadline = slaTracking.resolution_deadline
      ? new Date(slaTracking.resolution_deadline)
      : null;

    const labels = [];
    const responseData = [];
    const resolutionData = [];
    const currentTime = [];

    // Create time points
    const timePoints = [];
    timePoints.push({ date: created, label: "Created" });
    if (responseDeadline) {
      timePoints.push({ date: responseDeadline, label: "Response Deadline" });
    }
    if (resolutionDeadline) {
      timePoints.push({ date: resolutionDeadline, label: "Resolution Deadline" });
    }
    timePoints.push({ date: now, label: "Now" });

    timePoints.sort((a, b) => a.date - b.date);

    timePoints.forEach((point, index) => {
      labels.push(point.label);
      const hoursFromStart = (point.date - created) / (1000 * 60 * 60);
      
      if (responseDeadline) {
        const responseHours = (responseDeadline - created) / (1000 * 60 * 60);
        responseData.push(point.date <= responseDeadline ? hoursFromStart : responseHours);
      } else {
        responseData.push(null);
      }

      if (resolutionDeadline) {
        const resolutionHours = (resolutionDeadline - created) / (1000 * 60 * 60);
        resolutionData.push(point.date <= resolutionDeadline ? hoursFromStart : resolutionHours);
      } else {
        resolutionData.push(null);
      }

      currentTime.push(hoursFromStart);
    });

    return {
      labels,
      datasets: [
        ...(responseDeadline
          ? [
              {
                label: "Response SLA",
                data: responseData,
                borderColor: "rgba(245, 158, 11, 0.8)",
                backgroundColor: "rgba(245, 158, 11, 0.1)",
                borderDash: [5, 5],
                fill: false,
              },
            ]
          : []),
        ...(resolutionDeadline
          ? [
              {
                label: "Resolution SLA",
                data: resolutionData,
                borderColor: "rgba(239, 68, 68, 0.8)",
                backgroundColor: "rgba(239, 68, 68, 0.1)",
                borderDash: [5, 5],
                fill: false,
              },
            ]
          : []),
        {
          label: "Current Time",
          data: currentTime,
          borderColor: "rgba(59, 130, 246, 0.8)",
          backgroundColor: "rgba(59, 130, 246, 0.1)",
          fill: false,
          pointRadius: 6,
          pointBackgroundColor: "rgba(59, 130, 246, 1)",
        },
      ],
    };
  }, [ticket, slaTracking]);

  if (!chartData) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <p>No SLA tracking data available</p>
      </div>
    );
  }

  return (
    <Line
      data={chartData}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: "top",
          },
          title: {
            display: true,
            text: "SLA Progress",
            font: { size: 16, weight: "bold" },
          },
          tooltip: {
            callbacks: {
              label: function (context) {
                return `${context.dataset.label}: ${context.parsed.y?.toFixed(1) || "N/A"} hours`;
              },
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: "Hours Since Creation",
            },
          },
          x: {
            title: {
              display: true,
              text: "Timeline",
            },
          },
        },
      }}
    />
  );
}

/**
 * Response Time Metrics
 * Shows response and resolution time breakdown
 */
export function ResponseTimeMetrics({ ticket, slaTracking }) {
  const chartData = useMemo(() => {
    if (!ticket) return null;

    const created = new Date(ticket.created_at);
    const now = new Date();
    const respondedAt = slaTracking?.responded_at
      ? new Date(slaTracking.responded_at)
      : null;
    const resolvedAt = ticket.updated_at ? new Date(ticket.updated_at) : null;

    const metrics = [];

    // Response time
    if (respondedAt) {
      const responseHours = (respondedAt - created) / (1000 * 60 * 60);
      metrics.push({
        label: "Response Time",
        value: responseHours,
        color: "rgba(16, 185, 129, 0.8)",
      });
    } else {
      const pendingHours = (now - created) / (1000 * 60 * 60);
      metrics.push({
        label: "Pending Response",
        value: pendingHours,
        color: "rgba(245, 158, 11, 0.8)",
      });
    }

    // Resolution time (if resolved)
    if (resolvedAt && (ticket.status_label === "Solved" || ticket.status_label === "Closed")) {
      const resolutionHours = (resolvedAt - created) / (1000 * 60 * 60);
      metrics.push({
        label: "Resolution Time",
        value: resolutionHours,
        color: "rgba(59, 130, 246, 0.8)",
      });
    } else if (ticket.status_label !== "Solved" && ticket.status_label !== "Closed") {
      const pendingHours = (now - created) / (1000 * 60 * 60);
      metrics.push({
        label: "Time Open",
        value: pendingHours,
        color: "rgba(239, 68, 68, 0.8)",
      });
    }

    return {
      labels: metrics.map((m) => m.label),
      datasets: [
        {
          label: "Time (hours)",
          data: metrics.map((m) => parseFloat(m.value.toFixed(1))),
          backgroundColor: metrics.map((m) => m.color),
          borderColor: metrics.map((m) => m.color.replace("0.8", "1")),
          borderWidth: 1,
        },
      ],
    };
  }, [ticket, slaTracking]);

  if (!chartData) return null;

  return (
    <Bar
      data={chartData}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false,
          },
          title: {
            display: true,
            text: "Time Metrics",
            font: { size: 16, weight: "bold" },
          },
          tooltip: {
            callbacks: {
              label: function (context) {
                return `${context.parsed.y} hours`;
              },
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: "Hours",
            },
          },
          x: {
            title: {
              display: true,
              text: "Metric",
            },
          },
        },
      }}
    />
  );
}

