"use client";

import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Search,
  ChevronDown,
  LogOut,
  Sparkles,
  CalendarClock,
  Briefcase
} from "lucide-react";
import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function DashboardHeader() {
  const { data: session } = useSession();
  const [showMenu, setShowMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [unreadCount, setUnreadCount] = useState(3);
  const router = useRouter();

  const userInitial = session?.user?.email?.charAt(0).toUpperCase() || "U";
  const userEmail = session?.user?.email || "";
  const username = userEmail.split("@")[0];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/dashboard/jobs?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      router.push(`/dashboard/jobs`);
    }
  };

  return (
    <header
      className="sticky top-0 z-50 border-b flex-shrink-0"
      style={{
        background: "hsl(var(--sidebar) / 0.8)",
        borderColor: "hsl(var(--sidebar-border))",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
      }}
    >
      <div className="flex h-14 items-center justify-between px-5 gap-4">
        {/* Search bar */}
        <form onSubmit={handleSearch} className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search jobs, companies, skills..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border bg-white/5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 transition-all"
            style={{ borderColor: "hsl(var(--border))" }}
          />
        </form>

        {/* Right side */}
        <div className="flex items-center gap-2">
          {/* Notifications */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="relative p-2 rounded-xl hover:bg-white/5 transition-colors text-muted-foreground hover:text-foreground focus:outline-none"
                title="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-blue-500" />}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 rounded-xl" style={{ background: "hsl(var(--card))", borderColor: "hsl(var(--border))" }}>
              <DropdownMenuLabel className="flex justify-between items-center px-4 py-2">
                <span className="font-semibold text-slate-800 dark:text-slate-200">Notifications <span className="text-xs font-normal text-muted-foreground ml-1">(Ideas)</span></span>
                {unreadCount > 0 && (
                  <Button variant="ghost" size="sm" onClick={(e) => { e.preventDefault(); setUnreadCount(0); }} className="h-auto p-0 text-xs text-blue-500 hover:text-blue-600">
                    Mark all as read
                  </Button>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="max-h-[300px] overflow-y-auto">
                <DropdownMenuItem className="p-3 cursor-pointer focus:bg-slate-50 dark:focus:bg-slate-900 border-b border-transparent">
                  <div className="flex gap-3">
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/30">
                      <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">New 95% Match Found</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">We found a new Senior Frontend role at Level that matches your profile perfectly.</span>
                    </div>
                  </div>
                </DropdownMenuItem>

                <DropdownMenuItem className="p-3 cursor-pointer focus:bg-slate-50 dark:focus:bg-slate-900 border-b border-transparent">
                  <div className="flex gap-3">
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/30">
                      <CalendarClock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">Daily Scan Complete</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">Analyzed 150 jobs across 4 platforms. 3 new matches added to your pendings.</span>
                    </div>
                  </div>
                </DropdownMenuItem>

                <DropdownMenuItem className="p-3 cursor-pointer focus:bg-slate-50 dark:focus:bg-slate-900 border-b border-transparent">
                  <div className="flex gap-3">
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-900/30">
                      <Briefcase className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">Application Follow-up</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">It's been 3 days since you applied at RemoteOK. Generate a follow-up email?</span>
                    </div>
                  </div>
                </DropdownMenuItem>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* User menu */}
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="flex items-center gap-2.5 pl-1 pr-2.5 py-1 rounded-xl hover:bg-white/5 transition-colors"
            >
              <Avatar className="h-7 w-7">
                <AvatarFallback className="text-xs font-bold" style={{ background: "linear-gradient(135deg, hsl(217,91%,60%), hsl(193,91%,60%))", color: "white" }}>
                  {userInitial}
                </AvatarFallback>
              </Avatar>
              <div className="hidden md:block text-left">
                <p className="text-xs font-semibold text-foreground leading-none">{username}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-none">{userEmail}</p>
              </div>
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            </button>

            {showMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
                <div
                  className="absolute right-0 top-full mt-2 w-48 rounded-xl border shadow-2xl z-20 py-1 overflow-hidden"
                  style={{ background: "hsl(var(--card))", borderColor: "hsl(var(--border))" }}
                >
                  <button
                    onClick={() => signOut({ callbackUrl: "/auth/login" })}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
