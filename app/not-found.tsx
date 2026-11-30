"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "@/app/lib/theme-store";

export default function NotFound() {
    const router = useRouter();
    const theme = useTheme();
    const logoSrc = theme === "light" ? "/traflinq_light_no_tagline-Photoroom.png" : "/traflinq_dark_no_tagline-Photoroom.png";

    return (
        <div className="min-h-screen bg-page text-fg flex flex-col items-center justify-center p-4 relative overflow-hidden">
            {/* Background Glows */}
            <div className="absolute top-1/4 -left-20 w-80 h-80 bg-brand rounded-full blur-[120px] opacity-10" />
            <div className="absolute bottom-1/4 -right-20 w-80 h-80 bg-brand rounded-full blur-[120px] opacity-10" />

            <div className="text-center max-w-md mx-auto relative z-10">
                <div className="mb-12 flex justify-center">
                    <img
                        src={logoSrc}
                        alt="TrafLinq Logo"
                        className="h-28 w-auto"
                    />
                </div>

                <div className="relative inline-block mb-8">
                    <h1 className="text-[12rem] font-black leading-none tracking-tighter text-fg/5 select-none">
                        404
                    </h1>
                    <div className="absolute inset-0 flex items-center justify-center">
                        <div className="h-px w-24 bg-gradient-to-r from-transparent via-brand to-transparent opacity-50" />
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="space-y-2">
                        <h2 className="text-4xl font-bold text-fg tracking-tight">
                            Lost your way?
                        </h2>
                        <p className="text-fg-muted max-w-sm mx-auto text-lg">
                            Sorry, we couldn&apos;t find that page. You&apos;ll find lots to explore on the dashboards.
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
                        <button
                            onClick={() => router.back()}
                            className="px-8 py-4 rounded-xl border border-line bg-subtle text-fg font-medium hover:bg-row-hover hover:border-line-strong transition-all duration-300 backdrop-blur-sm"
                        >
                            Go Back
                        </button>
                        <Link
                            href="/"
                            className="px-8 py-4 rounded-xl bg-primary text-primary-foreground font-bold hover:bg-primary-hover transition-all duration-300 shadow-[0_0_20px_var(--tone-brand-soft)] hover:shadow-[0_0_30px_var(--tone-brand-line)] transform hover:-translate-y-0.5 active:translate-y-0"
                        >
                            Back to Home
                        </Link>
                    </div>
                </div>
            </div>

            <div className="absolute bottom-8 text-xs text-fg-placeholder font-medium tracking-widest uppercase">
                &copy; {new Date().getFullYear()} TrafLinq Corporate Transportation
            </div>
        </div>
    );
}
