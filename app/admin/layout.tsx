"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AdminShell } from "./ui/AdminShell";
import { AdminAbilityProvider } from "../lib/abilities/AdminAbilityProvider";
import { ConfirmProvider } from "./components/ConfirmProvider";
import { ProtectedRoute } from "../lib/components/protected-route";
import { UserRole } from "../lib/types/auth-types";
import { makeAdminStore } from "../lib/store/admin-store";
import { UserScopedStoreProvider } from "../lib/store/UserScopedStoreProvider";
import { AdminThemeProvider } from "./lib/theme-context";
import { TooltipProvider } from "./ui/Tooltip";

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isLoginPage =
    pathname === "/login" ||
    pathname === "/admin/login" ||
    pathname === "/admin/forgot-password" ||
    pathname === "/admin/reset-password" ||
    pathname === "/";

  if (isLoginPage) {
    return <>{children}</>;
  }

  return (
    // .admin-portal sits outside ProtectedRoute so its auth spinner and the blank frame before a
    // redirect (e.g. on logout) keep the portal palette instead of the :root fallback colours.
    <div className="admin-portal">
      <ProtectedRoute allowedRoles={[UserRole.SUPER_ADMIN, UserRole.INTERNAL_STAFF]} redirectTo="/admin/login">
        <UserScopedStoreProvider makeStore={makeAdminStore}>
          <AdminThemeProvider>
            <AdminAbilityProvider>
              <TooltipProvider delayDuration={300} skipDelayDuration={200}>
                <ConfirmProvider>
                  <AdminShell>{children}</AdminShell>
                </ConfirmProvider>
              </TooltipProvider>
            </AdminAbilityProvider>
          </AdminThemeProvider>
        </UserScopedStoreProvider>
      </ProtectedRoute>
    </div>
  );
}
