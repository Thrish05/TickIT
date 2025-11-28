"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, BarChart3 } from "lucide-react";
import { useRouter } from "next/navigation";
import TicketsList from "@/components/tickets/TicketsList";
import TicketsChartsSection from "@/components/tickets/TicketsChartsSection";
import Header from "@/components/Header";

export default function TicketsPage() {
  const router = useRouter();
  const [showCharts, setShowCharts] = useState(true);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20">
      <Header />
      <div className="p-3 mt-15 sm:p-4 md:p-5">
        {/* <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-3"
        >
          <div className="flex items-center justify-between mb-2">
            <button
              onClick={() => router.back()}
              className="flex items-center gap-1.5 text-gray-600 hover:text-gray-900 transition-colors text-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="text-xs font-medium">Back</span>
            </button>
            <button
              onClick={() => setShowCharts(!showCharts)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors text-xs font-medium"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              {showCharts ? "Hide Charts" : "Show Charts"}
            </button>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold bg-gradient-to-br from-gray-900 to-gray-700 bg-clip-text text-transparent">
            All Tickets
          </h1>
          <p className="text-xs text-gray-600 mt-0.5">
            View and manage all tickets from GLPI, Email, Chat, and Solman
          </p>
        </motion.div> */}

        {/* Charts Section */}
        {showCharts && <TicketsChartsSection />}

        {/* Tickets List */}
        <TicketsList />
      </div>
    </div>
  );
}

