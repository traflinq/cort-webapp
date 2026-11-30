"use client";

import { useEffect, useState, createContext, useContext, useCallback } from "react";
import { Toaster } from "sonner";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "../lib/contexts/auth-context";
import { UserRole, VendorLink } from "../lib/types/auth-types";
import { Spinner } from "@/app/admin/ui/Spinner";
import { setThemeAnimated, useTheme } from "@/app/lib/theme-store";
import {
    LayoutDashboard,
    Inbox,
    Car,
    Users,
    MapIcon,
    LogOut,
    Menu,
    X,
    ChevronDown,
    ClipboardList,
    Moon,
    Sun,
} from "@/app/components/icons";

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

// ─── Vendor Context ──────────────────────────────────────────────────────────

interface VendorContextValue {
    selectedLink: VendorLink | null;
    setSelectedLink: (link: VendorLink) => void;
}

const VendorContext = createContext<VendorContextValue>({
    selectedLink: null,
    setSelectedLink: () => {},
});

export function useVendorContext() {
    return useContext(VendorContext);
}

// ─── Layout ──────────────────────────────────────────────────────────────────

export default function VendorLayout({ children }: { children: React.ReactNode }) {
    const { user, loading, isAuthenticated, logout } = useAuth();
    const router = useRouter();
    const pathname = usePathname();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [selectedLink, setSelectedLinkState] = useState<VendorLink | null>(null);
    const [showCompanySwitcher, setShowCompanySwitcher] = useState(false);
    const theme = useTheme();

    // Guard: only COMPANY_VENDOR
    useEffect(() => {
        if (loading || pathname === "/vendor/login") return;
        if (!isAuthenticated || user?.role !== UserRole.COMPANY_VENDOR) {
            router.replace("/vendor/login");
        }
    }, [loading, isAuthenticated, user, router, pathname]);

    // Initialize selected link from localStorage or first link
    useEffect(() => {
        if (!user?.vendor_links?.length) return;
        const stored = typeof window !== "undefined" ? localStorage.getItem("vendor_link_id") : null;
        const storedLink = stored ? user.vendor_links.find((l) => l.id === Number(stored)) : null;
        const activeLinks = user.vendor_links.filter((l) => l.is_active);
        setSelectedLinkState(storedLink ?? activeLinks[0] ?? user.vendor_links[0]);
    }, [user]);

    const setSelectedLink = useCallback((link: VendorLink) => {
        setSelectedLinkState(link);
        if (typeof window !== "undefined") {
            localStorage.setItem("vendor_link_id", String(link.id));
        }
        setShowCompanySwitcher(false);
    }, []);

    const isLogin = pathname === "/vendor/login";

    if (loading) {
        return <div className="flex items-center justify-center min-h-screen bg-page"><Spinner size="lg" /></div>;
    }

    if (isLogin) return <>{children}</>;

    if (!user || user.role !== UserRole.COMPANY_VENDOR) {
        return <div className="flex items-center justify-center min-h-screen bg-page"><Spinner size="lg" /></div>;
    }

    const links = user.vendor_links ?? [];
    const activeLinks = links.filter((l) => l.is_active);

    const navItems = [
        { href: "/vendor", label: "Dashboard", icon: LayoutDashboard, exact: true },
        { href: "/vendor/requests", label: "Booking Requests", icon: Inbox },
        { href: "/vendor/bookings", label: "Bookings", icon: ClipboardList },
        { href: "/vendor/fleet/vehicles", label: "Vehicles", icon: Car },
        { href: "/vendor/fleet/drivers", label: "Drivers", icon: Users },
        ...(selectedLink?.serves_shuttle ? [{ href: "/vendor/routes", label: "Routes", icon: MapIcon }] : []),
    ];

    const isActive = (href: string, exact?: boolean) => {
        if (exact) return pathname === href;
        return pathname.startsWith(href);
    };

    const logoSrc = theme === "light" ? "/traflinq_light_no_tagline-Photoroom.png" : "/traflinq_dark_no_tagline-Photoroom.png";

    const SidebarContent = () => (
        <div className="flex flex-col h-full bg-[var(--bg-sidebar)] border-r border-line">
            {/* Logo */}
            <div className="px-6 py-8 flex items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={logoSrc} alt="Traflinq" className="h-10 w-auto" />
            </div>

            {/* Company Switcher */}
            {activeLinks.length > 0 && (
                <div className="px-4 mb-6 relative">
                    <button
                        onClick={() => setShowCompanySwitcher(!showCompanySwitcher)}
                        className="w-full flex items-center justify-between bg-subtle rounded-xl px-4 py-3.5 text-left hover:bg-row-hover transition-colors border border-line"
                    >
                        <div className="flex-1 min-w-0">
                            <p className="text-[10px] text-fg-muted uppercase tracking-widest font-semibold mb-1">Current Partner</p>
                            <p className="text-sm font-semibold text-fg truncate pr-2">
                                {selectedLink?.companies?.name ?? `Link #${selectedLink?.id}`}
                            </p>
                            <div className="flex gap-1.5 mt-1.5">
                                {selectedLink?.serves_chauffeur && <span className="text-[9px] font-semibold bg-brand-soft text-brand-ink px-2 py-0.5 rounded-md uppercase">Chauffeur</span>}
                                {selectedLink?.serves_shuttle && <span className="text-[9px] font-semibold bg-info-soft text-info-ink px-2 py-0.5 rounded-md uppercase">Shuttle</span>}
                            </div>
                        </div>
                        <ChevronDown className={cx("w-4 h-4 text-fg-muted transition-transform duration-300", showCompanySwitcher && "rotate-180")} />
                    </button>
                    {showCompanySwitcher && (
                        <div className="absolute left-4 right-4 top-full mt-2 bg-elevated rounded-xl shadow-[var(--shadow-modal)] z-50 py-2 border border-line overflow-hidden animate-in fade-in slide-in-from-top-1 duration-200">
                            <div className="px-4 py-2 border-b border-line mb-1">
                                <p className="text-[10px] font-semibold text-fg-muted uppercase tracking-widest">Select Partner</p>
                            </div>
                            <div className="max-h-[300px] overflow-y-auto">
                                {activeLinks.map((link) => (
                                    <button
                                        key={link.id}
                                        onClick={() => setSelectedLink(link)}
                                        className={cx(
                                            "w-full text-left px-4 py-3 text-sm transition-colors flex flex-col gap-0.5",
                                            selectedLink?.id === link.id
                                                ? "bg-brand-soft text-brand-ink font-semibold border-l-4 border-brand"
                                                : "text-fg-secondary hover:bg-row-hover border-l-4 border-transparent"
                                        )}
                                    >
                                        <p className="font-semibold">{link.companies?.name ?? `Link #${link.id}`}</p>
                                        <p className="text-[10px] text-fg-muted font-medium">
                                            {[link.serves_chauffeur && "Chauffeur", link.serves_shuttle && "Shuttle"].filter(Boolean).join(" · ")}
                                        </p>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Nav */}
            <nav className="flex-1 px-4 space-y-1 overflow-y-auto py-2">
                <p className="text-[10px] text-[var(--nav-group-label)] font-semibold uppercase tracking-[0.2em] px-3 mb-3">Main Menu</p>
                {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.href, item.exact);
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setIsMobileMenuOpen(false)}
                            aria-current={active ? "page" : undefined}
                            className={cx(
                                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                                active
                                    ? "bg-nav-active text-nav-active-fg shadow-[var(--nav-active-shadow)]"
                                    : "text-[var(--nav-inactive-text)] hover:bg-[var(--nav-hover-bg)] hover:text-fg"
                            )}
                        >
                            <Icon className="w-5 h-5 shrink-0" />
                            {item.label}
                        </Link>
                    );
                })}
            </nav>

            {/* User / Theme / Logout */}
            <div className="px-4 py-6 border-t border-[var(--nav-border)] bg-[var(--nav-footer-bg)]">
                <div className="bg-subtle rounded-xl p-3 mb-3">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-primary flex items-center justify-center text-primary-foreground text-sm font-semibold">
                            {user.full_name?.[0]?.toUpperCase() ?? "V"}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-fg truncate">{user.full_name}</p>
                            <p className="text-[11px] text-fg-muted truncate">{user.email}</p>
                        </div>
                    </div>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={(e) => {
                            const r = e.currentTarget.getBoundingClientRect();
                            setThemeAnimated(theme === "dark" ? "light" : "dark", { x: r.left + r.width / 2, y: r.top + r.height / 2 });
                        }}
                        aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                        className="flex items-center justify-center px-3 py-2.5 rounded-lg text-fg-muted hover:text-fg hover:bg-[var(--nav-hover-bg)] transition-colors border border-line"
                    >
                        {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    </button>
                    <button
                        onClick={logout}
                        className="flex-1 flex items-center justify-center gap-2 text-xs font-semibold text-fg-muted hover:text-danger-ink px-4 py-2.5 rounded-lg hover:bg-danger-soft transition-colors border border-line hover:border-danger-line"
                    >
                        <LogOut className="w-4 h-4" />
                        Sign out
                    </button>
                </div>
            </div>
        </div>
    );

    return (
        <VendorContext.Provider value={{ selectedLink, setSelectedLink }}>
            <div className="flex h-screen bg-page text-fg">
                {/* Desktop Sidebar */}
                <aside className="hidden lg:flex w-64 shrink-0 flex-col">
                    <SidebarContent />
                </aside>

                {/* Mobile Sidebar */}
                {isMobileMenuOpen && (
                    <div className="fixed inset-0 z-50 lg:hidden">
                        <div className="absolute inset-0 bg-overlay" onClick={() => setIsMobileMenuOpen(false)} />
                        <aside className="absolute left-0 top-0 bottom-0 w-64 flex flex-col">
                            <SidebarContent />
                        </aside>
                    </div>
                )}

                {/* Main Content */}
                <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                    {/* Mobile Header */}
                    <header className="lg:hidden flex items-center justify-between bg-card border-b border-line px-4 py-3">
                        <button onClick={() => setIsMobileMenuOpen(true)} className="p-2 rounded-lg hover:bg-subtle" aria-label="Open menu">
                            <Menu className="w-5 h-5 text-fg-secondary" />
                        </button>
                        <span className="text-sm font-semibold text-fg">Vendor Portal</span>
                        <div className="w-9" />
                    </header>

                    <main className="flex-1 overflow-y-auto">
                        {children}
                    </main>
                </div>
            </div>
            <Toaster position="top-right" richColors theme={theme} />
        </VendorContext.Provider>
    );
}
