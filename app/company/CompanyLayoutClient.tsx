"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { TooltipProvider } from "@/app/admin/ui/Tooltip";
import { CompanyShell } from "./ui/CompanyShell";
import { CompanyAccessProvider } from "./lib/access-context";
import { CompanyThemeProvider } from "./lib/theme-context";
import { CompanyLocaleProvider } from "./lib/locale-context";
import { makeCompanyStore } from "../lib/store/company-store";
import { UserScopedStoreProvider } from "../lib/store/UserScopedStoreProvider";
import { ProtectedRoute } from "../lib/components/protected-route";
import { UserRole } from "../lib/types/auth-types";
import { getCompanyLoginPath, isSaudiRoute, stripSaudiPrefix } from "../lib/i18n/saudi-route";

function CompanyLoginWrapper({ children }: { children: ReactNode }) {
  return <CompanyLocaleProvider>{children}</CompanyLocaleProvider>;
}

function CompanyAppWrapper({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    // .company-portal sits outside ProtectedRoute so its auth spinner and the blank frame before a
    // redirect (e.g. on logout) keep the portal palette instead of the :root fallback colours.
    <div className="company-portal">
      <ProtectedRoute
        allowedRoles={[UserRole.COMPANY_ADMIN, UserRole.EMPLOYEE, UserRole.SUPER_ADMIN]}
        redirectTo={getCompanyLoginPath(pathname)}
      >
        <UserScopedStoreProvider makeStore={makeCompanyStore}>
          <CompanyLocaleProvider>
            <CompanyThemeProvider>
              <CompanyAccessProvider>
                <TooltipProvider delayDuration={300}>
                  <CompanyShell>{children}</CompanyShell>
                </TooltipProvider>
              </CompanyAccessProvider>
            </CompanyThemeProvider>
          </CompanyLocaleProvider>
        </UserScopedStoreProvider>
      </ProtectedRoute>
    </div>
  );
}

function isPublicCompanyPath(pathname: string | null): boolean {
  if (!pathname) return false;

  const normalized = isSaudiRoute(pathname) ? stripSaudiPrefix(pathname) : pathname;

  return (
    pathname === "/sa" ||
    pathname === "/sa/" ||
    normalized === "/login" ||
    normalized === "/company/login" ||
    normalized === "/company/trial" ||
    normalized === "/company/impersonate" ||
    normalized === "/impersonate" ||
    pathname === "/"
  );
}

export default function CompanyLayoutClient({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (isPublicCompanyPath(pathname)) {
    return <CompanyLoginWrapper>{children}</CompanyLoginWrapper>;
  }

  return <CompanyAppWrapper>{children}</CompanyAppWrapper>;
}
