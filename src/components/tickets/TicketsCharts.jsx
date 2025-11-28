"use client";

import { useMemo } from "react";
import { Line, Doughnut, Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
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
  ArcElement,
  BarElement
);

/**
 * Tickets Over Time Chart
 * Shows ticket creation trends over the selected time period
 */
export function TicketsOverTimeChart({ tickets, timeRange = "7days" }) {
  const chartData = useMemo(() => {
    const now = new Date();
    const bucketMap = new Map();

    const getBucketKey = (date) => {
      const d = new Date(date);
      if (timeRange === "24h") {
        d.setMinutes(0, 0, 0);
        return d.toISOString();
      } else if (timeRange === "7days" || timeRange === "30days") {
        d.setHours(0, 0, 0, 0);
        return d.toISOString();
      } else {
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      }
    };

    const formatLabel = (date) => {
      const d = new Date(date);
      if (timeRange === "24h") {
        return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      } else if (timeRange === "7days" || timeRange === "30days") {
        return d.toLocaleDateString([], { month: "short", day: "numeric" });
      } else {
        return d.toLocaleDateString([], { month: "short", year: "numeric" });
      }
    };

    // Create buckets
    if (timeRange === "24h") {
      for (let i = 23; i >= 0; i--) {
        const d = new Date(now);
        d.setHours(now.getHours() - i, 0, 0, 0);
        const key = getBucketKey(d);
        const label = formatLabel(d);
        bucketMap.set(key, { label, count: 0 });
      }
    } else if (timeRange === "7days") {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        d.setHours(0, 0, 0, 0);
        const key = getBucketKey(d);
        const label = formatLabel(d);
        bucketMap.set(key, { label, count: 0 });
      }
    } else if (timeRange === "30days") {
      for (let i = 29; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        d.setHours(0, 0, 0, 0);
        const key = getBucketKey(d);
        const label = formatLabel(d);
        bucketMap.set(key, { label, count: 0 });
      }
    }

    // Count tickets
    tickets.forEach((ticket) => {
      const ticketDate = new Date(ticket.created_at);
      const key = getBucketKey(ticketDate);
      if (bucketMap.has(key)) {
        bucketMap.get(key).count++;
      }
    });

    const labels = [];
    const data = [];
    bucketMap.forEach((value) => {
      labels.push(value.label);
      data.push(value.count);
    });

    return {
      labels,
      datasets: [
        {
          label: "Tickets Created",
          data,
          fill: true,
          backgroundColor: "rgba(59, 130, 246, 0.1)",
          borderColor: "rgba(59, 130, 246, 0.8)",
          tension: 0.4,
          pointBackgroundColor: "rgba(59, 130, 246, 1)",
          pointBorderColor: "#fff",
          pointBorderWidth: 2,
          pointRadius: 4,
        },
      ],
    };
  }, [tickets, timeRange]);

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
            text: "Tickets Created Over Time",
            font: { size: 16, weight: "bold" },
          },
          tooltip: {
            mode: "index",
            intersect: false,
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              stepSize: 1,
            },
            title: {
              display: true,
              text: "Number of Tickets",
            },
          },
          x: {
            title: {
              display: true,
              text: timeRange === "24h" ? "Hour" : "Date",
            },
          },
        },
      }}
    />
  );
}

/**
 * Status Distribution Chart
 * Shows breakdown of tickets by status
 */
export function StatusDistributionChart({ tickets }) {
  const chartData = useMemo(() => {
    const statusOrder = [
      "New",
      "Processing (assigned)",
      "Processing (planned)",
      "Pending",
      "Solved",
      "Closed",
    ];

    const statusCounts = {
      New: 0,
      "Processing (assigned)": 0,
      "Processing (planned)": 0,
      Pending: 0,
      Solved: 0,
      Closed: 0,
    };

    tickets.forEach((ticket) => {
      const status = ticket.status_label || "New";
      if (statusCounts.hasOwnProperty(status)) {
        statusCounts[status]++;
      }
    });

    const labels = [];
    const data = [];
    const colors = {
      New: ["rgba(59, 130, 246, 0.8)", "rgba(59, 130, 246, 1)"],
      "Processing (assigned)": ["rgba(245, 158, 11, 0.8)", "rgba(245, 158, 11, 1)"],
      "Processing (planned)": ["rgba(139, 92, 246, 0.8)", "rgba(139, 92, 246, 1)"],
      Pending: ["rgba(239, 68, 68, 0.8)", "rgba(239, 68, 68, 1)"],
      Solved: ["rgba(16, 185, 129, 0.8)", "rgba(16, 185, 129, 1)"],
      Closed: ["rgba(107, 114, 128, 0.8)", "rgba(107, 114, 128, 1)"],
    };

    statusOrder.forEach((status) => {
      if (statusCounts[status] > 0) {
        labels.push(status);
        data.push(statusCounts[status]);
      }
    });

    return {
      labels,
      datasets: [
        {
          label: "Tickets by Status",
          data,
          backgroundColor: labels.map(
            (status) => colors[status]?.[0] || "rgba(156, 163, 175, 0.8)"
          ),
          borderColor: labels.map(
            (status) => colors[status]?.[1] || "rgba(156, 163, 175, 1)"
          ),
          borderWidth: 2,
        },
      ],
    };
  }, [tickets]);

  return (
    <Doughnut
      data={chartData}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom",
            display: true,
          },
          title: {
            display: true,
            text: "Status Distribution",
            font: { size: 16, weight: "bold" },
          },
          tooltip: {
            callbacks: {
              label: function (context) {
                const label = context.label || "";
                const value = context.parsed || 0;
                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                return `${label}: ${value} (${percentage}%)`;
              },
            },
          },
        },
      }}
    />
  );
}

/**
 * Priority Distribution Chart
 * Shows breakdown of tickets by priority level
 */
export function PriorityDistributionChart({ tickets }) {
  const chartData = useMemo(() => {
    const priorityOrder = ["Very High", "High", "Medium", "Low", "Very Low"];
    const priorityCounts = {
      "Very High": 0,
      High: 0,
      Medium: 0,
      Low: 0,
      "Very Low": 0,
    };

    tickets.forEach((ticket) => {
      const priority = ticket.priority_label || "Medium";
      if (priorityCounts.hasOwnProperty(priority)) {
        priorityCounts[priority]++;
      }
    });

    const labels = [];
    const data = [];
    const colors = {
      "Very High": "rgba(239, 68, 68, 0.8)",
      High: "rgba(249, 115, 22, 0.8)",
      Medium: "rgba(245, 158, 11, 0.8)",
      Low: "rgba(16, 185, 129, 0.8)",
      "Very Low": "rgba(107, 114, 128, 0.8)",
    };

    priorityOrder.forEach((priority) => {
      if (priorityCounts[priority] > 0) {
        labels.push(priority);
        data.push(priorityCounts[priority]);
      }
    });

    return {
      labels,
      datasets: [
        {
          label: "Tickets by Priority",
          data,
          backgroundColor: labels.map(
            (priority) => colors[priority] || "rgba(156, 163, 175, 0.8)"
          ),
          borderColor: labels.map(
            (priority) => colors[priority]?.replace("0.8", "1") || "rgba(156, 163, 175, 1)"
          ),
          borderWidth: 1,
        },
      ],
    };
  }, [tickets]);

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
            text: "Priority Distribution",
            font: { size: 16, weight: "bold" },
          },
          tooltip: {
            callbacks: {
              label: function (context) {
                return `${context.parsed.y} tickets`;
              },
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              stepSize: 1,
            },
            title: {
              display: true,
              text: "Number of Tickets",
            },
          },
          x: {
            title: {
              display: true,
              text: "Priority Level",
            },
          },
        },
      }}
    />
  );
}

/**
 * Source Distribution Chart
 * Shows breakdown of tickets by source (GLPI, Email, Chat, Solman)
 */
export function SourceDistributionChart({ tickets }) {
  const chartData = useMemo(() => {
    const sourceCounts = {
      GLPI: 0,
      Email: 0,
      Chat: 0,
      Solman: 0,
      Helpdesk: 0,
    };

    tickets.forEach((ticket) => {
      const source = ticket._source || "GLPI";
      const sourceMap = {
        glpi: "GLPI",
        email: "Email",
        chat: "Chat",
        solman: "Solman",
        helpdesk: "Helpdesk",
      };
      const mappedSource = sourceMap[source.toLowerCase()] || "GLPI";
      if (sourceCounts.hasOwnProperty(mappedSource)) {
        sourceCounts[mappedSource]++;
      }
    });

    const labels = [];
    const data = [];
    const colors = [
      "rgba(59, 130, 246, 0.8)",
      "rgba(16, 185, 129, 0.8)",
      "rgba(245, 158, 11, 0.8)",
      "rgba(139, 92, 246, 0.8)",
      "rgba(239, 68, 68, 0.8)",
    ];

    Object.entries(sourceCounts).forEach(([source, count], index) => {
      if (count > 0) {
        labels.push(source);
        data.push(count);
      }
    });

    return {
      labels,
      datasets: [
        {
          label: "Tickets by Source",
          data,
          backgroundColor: colors.slice(0, labels.length),
          borderColor: colors.slice(0, labels.length).map((c) => c.replace("0.8", "1")),
          borderWidth: 1,
        },
      ],
    };
  }, [tickets]);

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
            text: "Source Distribution",
            font: { size: 16, weight: "bold" },
          },
          tooltip: {
            callbacks: {
              label: function (context) {
                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                const percentage = total > 0
                  ? ((context.parsed.y / total) * 100).toFixed(1)
                  : 0;
                return `${context.label}: ${context.parsed.y} (${percentage}%)`;
              },
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              stepSize: 1,
            },
            title: {
              display: true,
              text: "Number of Tickets",
            },
          },
          x: {
            title: {
              display: true,
              text: "Source",
            },
          },
        },
      }}
    />
  );
}

/**
 * SLA Compliance Chart
 * Shows SLA compliance metrics (met, pending, breached)
 */
export function SLAComplianceChart({ tickets, slaTrackingMap }) {
  const chartData = useMemo(() => {
    const complianceCounts = {
      Met: 0,
      Pending: 0,
      Breached: 0,
    };

    tickets.forEach((ticket) => {
      const tracking = slaTrackingMap[ticket.id];
      if (tracking) {
        if (tracking.resolution_status === "met") {
          complianceCounts.Met++;
        } else if (tracking.resolution_status === "breached") {
          complianceCounts.Breached++;
        } else {
          complianceCounts.Pending++;
        }
      } else {
        // If no tracking data, consider as pending
        complianceCounts.Pending++;
      }
    });

    const labels = Object.keys(complianceCounts).filter(
      (key) => complianceCounts[key] > 0
    );
    const data = labels.map((label) => complianceCounts[label]);

    return {
      labels,
      datasets: [
        {
          label: "SLA Compliance",
          data,
          backgroundColor: [
            "rgba(16, 185, 129, 0.8)", // Met - Green
            "rgba(245, 158, 11, 0.8)", // Pending - Amber
            "rgba(239, 68, 68, 0.8)", // Breached - Red
          ].slice(0, labels.length),
          borderColor: [
            "rgba(16, 185, 129, 1)",
            "rgba(245, 158, 11, 1)",
            "rgba(239, 68, 68, 1)",
          ].slice(0, labels.length),
          borderWidth: 2,
        },
      ],
    };
  }, [tickets, slaTrackingMap]);

  if (Object.keys(slaTrackingMap).length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <p>No SLA tracking data available</p>
      </div>
    );
  }

  return (
    <Doughnut
      data={chartData}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom",
            display: true,
          },
          title: {
            display: true,
            text: "SLA Compliance",
            font: { size: 16, weight: "bold" },
          },
          tooltip: {
            callbacks: {
              label: function (context) {
                const label = context.label || "";
                const value = context.parsed || 0;
                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                return `${label}: ${value} (${percentage}%)`;
              },
            },
          },
        },
      }}
    />
  );
}

/**
 * Resolution Time Chart
 * Shows average resolution time by category or status
 */
export function ResolutionTimeChart({ tickets }) {
  const chartData = useMemo(() => {
    const categoryTimes = {};

    tickets
      .filter((t) => t.status_label === "Solved" || t.status_label === "Closed")
      .forEach((ticket) => {
        const category = ticket.itilcategory_label || "Uncategorized";
        const created = new Date(ticket.created_at);
        const updated = new Date(ticket.updated_at);
        const hours = (updated - created) / (1000 * 60 * 60);

        if (!categoryTimes[category]) {
          categoryTimes[category] = { total: 0, count: 0 };
        }
        categoryTimes[category].total += hours;
        categoryTimes[category].count++;
      });

    const labels = [];
    const data = [];

    Object.entries(categoryTimes)
      .sort((a, b) => b[1].total / b[1].count - a[1].total / a[1].count)
      .slice(0, 10) // Top 10 categories
      .forEach(([category, stats]) => {
        labels.push(category);
        data.push(parseFloat((stats.total / stats.count).toFixed(1)));
      });

    return {
      labels,
      datasets: [
        {
          label: "Average Resolution Time (hours)",
          data,
          backgroundColor: "rgba(59, 130, 246, 0.8)",
          borderColor: "rgba(59, 130, 246, 1)",
          borderWidth: 1,
        },
      ],
    };
  }, [tickets]);

  if (chartData.labels.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <p>No resolved tickets available for analysis</p>
      </div>
    );
  }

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
            text: "Average Resolution Time by Category",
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
              text: "Category",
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

