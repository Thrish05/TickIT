"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { getUser, isAuthenticated, requireRole } from "@/lib/auth";

export default function RouteGuard({ children, allowedRoles = [] }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isChecking, setIsChecking] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);

  useEffect(() => {
    const checkAuth = () => {
      // Allow access to login page without authentication
      if (pathname === "/login") {
        // If already logged in, redirect based on role
        if (isAuthenticated()) {
          const user = getUser();
          const userRole = user?.role?.toLowerCase() || "";
          let destination = "/employee";
          if (userRole === "super admin" || userRole === "super_admin") {
            destination = "/super_admin";
          } else if (userRole === "admin") {
            // If admin has team_id, they're a team head - send to support dashboard
            if (user?.team_id) {
              destination = "/support";
            } else {
              destination = "/dashboard";
            }
          }
          router.push(destination);
          return;
        }
        setIsAuthorized(true);
        setIsChecking(false);
        return;
      }

      // Check if user is authenticated
      if (!isAuthenticated()) {
        router.push("/login");
        return;
      }

      // Check role-based access
      if (allowedRoles.length > 0) {
        const user = getUser();
        if (!requireRole(allowedRoles)) {
          // Redirect to appropriate dashboard based on role
          const userRole = user?.role?.toLowerCase() || "";
          let destination = "/employee";
          if (userRole === "super admin" || userRole === "super_admin") {
            destination = "/super_admin";
          } else if (userRole === "admin") {
            // If admin has team_id, they're a team head - send to support dashboard
            if (user?.team_id) {
              destination = "/support";
            } else {
              destination = "/dashboard";
            }
          }
          router.push(destination);
          return;
        }
      }

      setIsAuthorized(true);
      setIsChecking(false);
    };

    checkAuth();
  }, [pathname, router, allowedRoles]);

  if (isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
          <p className="mt-4 text-gray-600">Verifying access...</p>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return null;
  }

  return <>{children}</>;
}
