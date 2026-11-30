"use client";

import type { ReactNode } from "react";
import { ProtectedRoute } from "../lib/components/protected-route";
import { UserRole } from "../lib/types/auth-types";
import { AdminThemeProvider } from "../admin/lib/theme-context";
import { TooltipProvider } from "../admin/ui/Tooltip";
import { AdminToaster } from "../admin/ui";
import { CortVendorShell } from "./components/CortVendorShell";

/** Portal for Cort's own supplier vendors (CORT_VENDOR): read-only view of their fleet, routes and trips. */
export default function CortVendorLayout({ children }: { children: ReactNode }) {
  return (
    // .admin-portal opts into the shared admin design tokens (light/dark). It sits outside
    // ProtectedRoute so the auth spinner and logout redirect frame use the same palette.
    <div className="admin-portal">
      <ProtectedRoute allowedRoles={[UserRole.CORT_VENDOR]} redirectTo="/vendor/login">
        <AdminThemeProvider>
          <TooltipProvider delayDuration={300} skipDelayDuration={200}>
            <CortVendorShell>{children}</CortVendorShell>
            <AdminToaster />
          </TooltipProvider>
        </AdminThemeProvider>
      </ProtectedRoute>
    </div>
  );
}
