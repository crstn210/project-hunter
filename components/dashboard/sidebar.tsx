"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Briefcase,
  FileText,
  LayoutDashboard,
  Mail,
  Settings,
  Sparkles,
  User,
  Users,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Profile", href: "/dashboard/profile", icon: User },
  { label: "Jobs", href: "/dashboard/jobs", icon: Briefcase },
  { label: "Applications", href: "/dashboard/applications", icon: FileText },
  { label: "Artifacts", href: "/dashboard/artifacts", icon: Mail },
  { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
  { label: "Candidates", href: "/dashboard/candidates", icon: Users },
];

const bottomItems = [
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

export function DashboardSidebar() {
  const pathname = usePathname();

  return (
    <aside
      className="hidden lg:flex flex-col w-60 min-h-screen border-r"
      style={{
        background: "hsl(var(--sidebar))",
        borderColor: "hsl(var(--sidebar-border))",
      }}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-5 border-b" style={{ borderColor: "hsl(var(--sidebar-border))" }}>
        <div className="relative w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg">
          <Zap className="h-4 w-4 text-white" />
          <div className="absolute inset-0 rounded-xl bg-blue-500 blur-md opacity-40" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-foreground tracking-tight leading-none">Project Hunter</p>
          <p className="text-[10px] text-muted-foreground mt-0.5 tracking-widest uppercase">AI Automation</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "nav-item group relative",
                isActive ? "nav-item-active" : "nav-item-inactive"
              )}
            >
              {/* Active indicator */}
              {isActive && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r-full bg-primary" />
              )}
              <Icon className={cn("h-4 w-4 shrink-0 transition-colors", isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Pro Upgrade CTA (bottom) */}
      <div className="px-3 pb-3">
        <div className="rounded-xl p-3 bg-gradient-to-br from-blue-500/10 via-purple-500/5 to-blue-500/10 border border-blue-500/20">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="h-3.5 w-3.5 text-blue-400" />
            <span className="text-xs font-semibold text-blue-400">Upgrade to Pro</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Unlimited jobs, AI cover letters, CV Boost & more.
          </p>
          <Link
            href="/api/billing"
            target="_blank"
            className="mt-2.5 flex items-center justify-center w-full py-1.5 px-3 rounded-lg text-xs font-semibold bg-blue-500 hover:bg-blue-400 text-white transition-colors"
          >
            Upgrade — $29/mo
          </Link>
        </div>
      </div>

      {/* Bottom nav */}
      <div className="px-3 pb-4 border-t pt-3 space-y-0.5" style={{ borderColor: "hsl(var(--sidebar-border))" }}>
        {bottomItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "nav-item group",
                isActive ? "nav-item-active" : "nav-item-inactive"
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0", isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </aside>
  );
}
