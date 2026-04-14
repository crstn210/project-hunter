import { ArrowUpRight, Briefcase, FileText, Mail, TrendingUp, Zap, Target, Clock, Sparkles } from "lucide-react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ManualScrapeButton } from "@/components/dashboard/manual-scrape-button";

async function getDashboardData(userId: string) {
  const [jobs, applications, artifacts, stats] = await Promise.all([
    prisma.job.findMany({
      where: {
        userId,
        matchAnalysis: { score: { gte: 80 } }
      },
      include: { matchAnalysis: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.application.findMany({
      where: { userId },
      include: { job: true },
      orderBy: { appliedAt: "desc" },
      take: 5,
    }),
    prisma.artifact.findMany({
      where: { userId },
      include: { job: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    Promise.all([
      prisma.job.count({ where: { userId } }),
      prisma.job.count({ where: { userId, matchAnalysis: { score: { gte: 80 } } } }),
      prisma.application.count({ where: { userId } }),
      prisma.application.count({ where: { userId, status: "APPLIED" } }),
    ]).then(([total, matched, apps, pending]) => ({
      totalJobs: total,
      matchedJobs: matched,
      totalApplications: apps,
      pendingApplications: pending,
    })),
  ]);

  return { jobs, applications, artifacts, stats };
}

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/login");

  const userId = session.user.id;
  const { jobs, applications, artifacts, stats } = await getDashboardData(userId);

  // Load real name: from User.name (set during CV processing) or profile prefs, fallback to email prefix
  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  let displayName = (dbUser as any)?.name || "";
  if (!displayName && dbUser?.profile?.preferences) {
    try { displayName = JSON.parse(dbUser.profile.preferences).name || ""; } catch { /* */ }
  }
  if (!displayName) displayName = dbUser?.email?.split("@")[0] || "User";


  const statCards = [
    {
      label: "Jobs Scraped",
      value: stats.totalJobs,
      icon: Briefcase,
      href: "/dashboard/jobs",
      color: "blue",
      gradient: "from-blue-500/20 to-blue-600/5",
      border: "border-blue-500/20",
      iconBg: "bg-blue-500/15 text-blue-400",
    },
    {
      label: "AI Matches",
      value: stats.matchedJobs,
      icon: Target,
      href: "/dashboard/jobs",
      color: "emerald",
      gradient: "from-emerald-500/20 to-emerald-600/5",
      border: "border-emerald-500/20",
      iconBg: "bg-emerald-500/15 text-emerald-400",
    },
    {
      label: "Applications",
      value: stats.totalApplications,
      icon: FileText,
      href: "/dashboard/applications",
      color: "violet",
      gradient: "from-violet-500/20 to-violet-600/5",
      border: "border-violet-500/20",
      iconBg: "bg-violet-500/15 text-violet-400",
    },
    {
      label: "Artifacts",
      value: artifacts.length,
      icon: Mail,
      href: "/dashboard/artifacts",
      color: "amber",
      gradient: "from-amber-500/20 to-amber-600/5",
      border: "border-amber-500/20",
      iconBg: "bg-amber-500/15 text-amber-400",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Hero greeting */}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted-foreground mb-1">Good afternoon</p>
          <h1 className="text-3xl font-bold tracking-tight">
            Welcome back, <span className="gradient-text">{displayName}</span> 👋
          </h1>
          <p className="text-muted-foreground mt-2 text-sm max-w-lg">
            Your AI is actively scanning 15+ job boards.{" "}
            <span className="text-foreground font-medium">{stats.matchedJobs} matches</span> score above 80% for your profile.
          </p>
        </div>
        <Link
          href="/dashboard/jobs"
          className="hidden md:flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors"
        >
          <Sparkles className="h-4 w-4" />
          View matches
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className={`group relative rounded-2xl border p-5 bg-gradient-to-br ${card.gradient} ${card.border} hover:scale-[1.02] transition-all duration-200 cursor-pointer overflow-hidden`}
            >
              <div className="flex items-start justify-between mb-4">
                <div className={`p-2 rounded-xl ${card.iconBg}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              <p className="text-3xl font-bold tabular-nums mb-1">{card.value}</p>
              <p className="text-xs text-muted-foreground font-medium tracking-wide uppercase">{card.label}</p>
            </Link>
          );
        })}
      </div>

      {/* Activity Feed + Recent Jobs */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Recent top matches */}
        <div className="lg:col-span-2 rounded-2xl border bg-card overflow-hidden" style={{ borderColor: "hsl(var(--border))" }}>
          <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: "hsl(var(--border))" }}>
            <div>
              <h2 className="font-semibold text-sm">Top Matches</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Jobs scoring 80+ from your profile</p>
            </div>
            <Link href="/dashboard/jobs" className="text-xs text-primary hover:underline flex items-center gap-1">
              View all <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>

          {jobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                <Zap className="h-6 w-6 text-primary" />
              </div>
              <p className="font-semibold text-sm">Welcome aboard! Let's find your top matches.</p>
              <p className="text-xs text-muted-foreground mt-1 mb-6 max-w-sm">
                Your AI agent is ready to scan 15+ job boards. Run your initial scan to populate your dashboard with highly relevant opportunities.
              </p>
              <ManualScrapeButton autoTrigger={Boolean(dbUser?.profile)} />
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
              {jobs.slice(0, 5).map((job) => {
                const score = job.matchAnalysis?.score;
                const scoreClass = !score ? "" : score >= 85 ? "score-excellent" : score >= 70 ? "score-good" : "score-low";
                return (
                  <Link
                    key={job.id}
                    href={`/dashboard/jobs/${job.id}`}
                    className="flex items-center gap-4 px-6 py-4 hover:bg-white/3 transition-colors group"
                  >
                    <div className="w-9 h-9 rounded-xl bg-card border flex items-center justify-center shrink-0 text-xs font-bold text-muted-foreground" style={{ borderColor: "hsl(var(--border))" }}>
                      {job.company?.slice(0, 2).toUpperCase() || "JB"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate group-hover:text-primary transition-colors">{job.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">{job.company} · {job.location || "Remote"}</p>
                    </div>
                    {score !== undefined && score !== null && (
                      <span className={`pill shrink-0 ${scoreClass}`}>
                        {score}%
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent applications */}
        <div className="rounded-2xl border bg-card overflow-hidden" style={{ borderColor: "hsl(var(--border))" }}>
          <div className="px-5 py-4 border-b" style={{ borderColor: "hsl(var(--border))" }}>
            <h2 className="font-semibold text-sm">Recent Applications</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Your tracked submissions</p>
          </div>

          {applications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-5 text-center">
              <Clock className="h-8 w-8 text-muted-foreground/40 mb-3" />
              <p className="text-xs text-muted-foreground">No applications yet. Start applying to matched jobs.</p>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
              {applications.slice(0, 5).map((app) => (
                <div key={app.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate">{app.job.title}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{app.job.company}</p>
                  </div>
                  <span className="pill bg-blue-500/10 text-blue-400 border border-blue-500/20 shrink-0">
                    {app.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* AI Status Banner */}
      <div className="rounded-2xl p-5 border bg-gradient-to-r from-blue-500/8 via-purple-500/5 to-blue-500/8 border-blue-500/20 flex items-center gap-4">
        <div className="relative p-3 bg-blue-500/15 rounded-xl">
          <Zap className="h-5 w-5 text-blue-400" />
          <div className="absolute inset-0 rounded-xl bg-blue-500 blur-md opacity-25 animate-pulse" />
        </div>
        <div className="flex-1">
          <p className="font-semibold text-sm">AI Agent Active</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Continuously scanning YC WorkAtAStartup, Wellfound, Remotive, and 12 more boards for your next opportunity.
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium shrink-0">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Live
        </div>
      </div>
    </div>
  );
}
