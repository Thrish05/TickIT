"use client";

import { useRouter, usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { clearUser, getUser } from "@/lib/auth";

export default function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [user, setUser] = useState(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setUser(getUser());
  }, []);

  // Example dataset (replace with API, tickets, or DB query)
  const data = [
    "Network Issue",
    "Password Reset",
    "VPN Access",
    "Email Error",
    "Printer Not Working",
  ];

  // Filtered results (quick search on type)
  const filtered = data.filter((item) =>
    item.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <header className="max-w-full fixed top-0 left-0 right-0 bg-white-600 rounded-md bg-clip-padding backdrop-filter backdrop-blur-lg bg-opacity-100 shadow-sm z-1">
      <div className="flex flex-row px-2 sm:px-3">
        <div className="flex justify-between w-full items-center h-16">
          {/* Logo */}
          <div className="md:scale-100 flex items-center scale-75">
            <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-blue-700 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-lg">PG</span>
            </div>
            <div className="ml-3">
              <h1 className="text-xl font-bold text-gray-900">POWERGRID</h1>
              <p className="text-xs text-gray-500">IT Support</p>
            </div>
          </div>

          <div className="flex flex-row items-center gap-2 right-0">
            {/* Home Button */}
            <button
              onClick={() => {
                // Determine home route based on user role
                const userRole = user?.role?.toLowerCase() || "";
                let destination = "/employee";
                
                if (userRole === "admin") {
                  // All admins (including team admins) should go to /admin
                  destination = "/admin";
                } else if (userRole === "support employee") {
                  destination = "/support";
                }
                
                router.push(destination);
              }}
              className={`px-4 py-2 rounded-lg md:text-sm text-xs font-medium transition-all duration-200 cursor-pointer    ${
                pathname === "/"
                  ? "bg-blue-100 text-blue-700 border border-blue-200"
                  : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              }`}
            >
              Home
            </button>

            {/* User name and role */}
            <div className="flex flex-col md:text-sm text-xs">
              <span className="bg-[linear-gradient(270deg,#1d4ed8,#10b981,#8b5cf6)] bg-[length:200%_200%] bg-clip-text text-transparent text-md w-full text-right animate-[gradientMove_2s_ease_infinite]">
                {mounted ? (user?.full_name || "User") : "User"}
              </span>
              <span className="text-gray-400">
                {mounted ? (user?.role === "admin" ? "Administrator" : user?.role === "support employee" ? "Support Employee" : "Employee") : "Employee"}
              </span>
            </div>
            {/* Inline keyframes for the moving gradient */}
            <style jsx>{`
              @keyframes gradientMove {
                0% {
                  background-position: 0% 50%;
                }
                50% {
                  background-position: 100% 50%;
                }
                100% {
                  background-position: 0% 50%;
                }
              }
            `}</style>

            {/* User Icon & SignOut Dropdown */}
            <div className="">
              <button
                onClick={() => setOpen(!open)}
                className="rounded-full aspect-square w-12 h-12 border border-gray-200 hover:scale-105 transition-all duration-300 overflow-hidden cursor-pointer"
              >
                <img
                  src="/profile.png"
                  alt="Profile"
                  className="w-12 h-12 object-cover rounded-full"
                />
              </button>

              {open && (
                <div className="absolute right-0 mb-2 w-25 bg-white border border-gray-200 rounded-xl shadow-lg align-center bg-white-600 rounded-md bg-clip-padding backdrop-filter backdrop-blur-lg bg-opacity-100 border border-gray-100">
                  <button
                    onClick={() => {
                      clearUser();
                      if (typeof window !== "undefined") {
                        localStorage.clear();
                      }
                      setOpen(false);
                      router.push("/login");
                    }}
                    className="w-full px-2 py-2 text-red-700 rounded-xl hover:scale-105 active:scale-95 cursor-pointer transition-all duration-200"
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
