import Link from "next/link";
import { ArrowRight, Zap, Brain, Target, FileText, Sparkles, ChevronRight, Check, Shield, Clock, TrendingUp } from "lucide-react";
import { MagicDropzone } from "@/components/auth/magic-dropzone";
import { LoginModal } from "@/components/auth/login-modal";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function HomePage() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">

      {/* ──────────────────────────────────────────
          NAV
      ────────────────────────────────────────── */}
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-white/5"
        style={{ background: "hsl(var(--background) / 0.8)", backdropFilter: "blur(20px)" }}>
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-blue-500/30">
              <Zap className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="font-bold text-sm tracking-tight">Project Hunter</span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
            <a href="#how-it-works" className="hover:text-foreground transition-colors">How it works</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a>
            <a href="#features" className="hover:text-foreground transition-colors">Features</a>
          </div>
          <div className="flex items-center gap-3">
            <LoginModal />
            <Link
              href="#hero"
              className="text-sm font-semibold px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white transition-colors"
            >
              Get started free
            </Link>
          </div>
        </div>
      </nav>

      {/* ──────────────────────────────────────────
          HERO
      ────────────────────────────────────────── */}
      <section id="hero" className="relative min-h-screen flex flex-col items-center justify-center px-6 pt-14 overflow-hidden">

        {/* Background */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {/* Radial glow */}
          <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] rounded-full"
            style={{ background: "radial-gradient(ellipse, rgba(59,130,246,0.12) 0%, transparent 70%)" }} />
          {/* Grid */}
          <div className="absolute inset-0 opacity-30"
            style={{
              backgroundImage: "linear-gradient(hsl(var(--border)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--border)) 1px, transparent 1px)",
              backgroundSize: "80px 80px",
            }} />
          {/* Vignette */}
          <div className="absolute inset-0" style={{
            background: "radial-gradient(ellipse at center, transparent 40%, hsl(var(--background)) 100%)"
          }} />
        </div>

        <div className="relative z-10 max-w-4xl mx-auto text-center space-y-8">

          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-blue-500/30 bg-blue-500/8 text-blue-400 text-xs font-semibold">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-400 animate-pulse" />
            Powered by our Advanced AI Engine · Monitors 15+ job boards 24/7
            <ChevronRight className="h-3 w-3 opacity-60" />
          </div>

          {/* Headline */}
          <div className="space-y-3">
            <h1 className="text-5xl sm:text-6xl md:text-7xl font-black tracking-tight leading-[1.04]">
              Your personal
              <br />
              <span style={{
                background: "linear-gradient(135deg, #60a5fa 0%, #a78bfa 50%, #38bdf8 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}>
                AI job hunter
              </span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
              Drop your CV once. Our AI scrapes 15+ job boards every hour, scores every match against your exact profile, and writes personalized cover letters — automatically.
            </p>
          </div>

          {/* The hero CTA — MagicDropzone */}
          <div className="w-full max-w-lg mx-auto mt-4">
            {/* Subtle glow ring behind the dropzone */}
            <div className="relative">
              <div className="absolute -inset-4 rounded-3xl opacity-30"
                style={{ background: "radial-gradient(ellipse, rgba(59,130,246,0.3) 0%, transparent 70%)" }} />
              <MagicDropzone />
            </div>
          </div>

          {/* Trust signals */}
          <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><Shield className="h-3.5 w-3.5 text-emerald-400" />No passwords</span>
            <span className="w-px h-4 bg-border" />
            <span className="flex items-center gap-1.5"><Zap className="h-3.5 w-3.5 text-blue-400" />60-second setup</span>
            <span className="w-px h-4 bg-border" />
            <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-violet-400" />Runs 24/7</span>
            <span className="w-px h-4 bg-border" />
            <span className="flex items-center gap-1.5"><TrendingUp className="h-3.5 w-3.5 text-amber-400" />Free to start</span>
          </div>
        </div>
      </section>

      {/* ──────────────────────────────────────────
          STATS BAR
      ────────────────────────────────────────── */}
      <div className="border-y border-border/50 py-10 px-6">
        <div className="max-w-4xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {[
            { value: "15+", label: "Job boards monitored" },
            { value: "24/7", label: "Continuous scanning" },
            { value: "<60s", label: "Setup time" },
            { value: "80%+", label: "Match score threshold" },
          ].map(({ value, label }) => (
            <div key={label}>
              <p className="text-3xl font-black tracking-tight"
                style={{ background: "linear-gradient(135deg, #60a5fa, #a78bfa)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
                {value}
              </p>
              <p className="text-xs text-muted-foreground mt-1">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ──────────────────────────────────────────
          HOW IT WORKS
      ────────────────────────────────────────── */}
      <section id="how-it-works" className="py-28 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16 space-y-3">
            <p className="text-xs font-bold tracking-[0.2em] uppercase text-blue-400">How It Works</p>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight">Three steps, zero effort</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                step: "01",
                icon: FileText,
                title: "Drop your CV",
                description: "Upload your PDF. Our AI instantly extracts your skills, experience level, and target industry — no forms.",
                color: "blue",
                gradient: "from-blue-500/15 to-transparent",
                border: "border-blue-500/20",
                glow: "rgba(59,130,246,0.15)",
              },
              {
                step: "02",
                icon: Brain,
                title: "AI hunts for you",
                description: "DeepSeek evaluates every job opening across 3+ tech job boards against your profile and scores them 0–100.",
                color: "violet",
                gradient: "from-violet-500/15 to-transparent",
                border: "border-violet-500/20",
                glow: "rgba(139,92,246,0.15)",
              },
              {
                step: "03",
                icon: Target,
                title: "Apply with confidence",
                description: "Get personalized cover letters, cold emails, and LinkedIn messages generated for every 80+ scored match.",
                color: "emerald",
                gradient: "from-emerald-500/15 to-transparent",
                border: "border-emerald-500/20",
                glow: "rgba(16,185,129,0.15)",
              },
            ].map(({ step, icon: Icon, title, description, gradient, border, glow }) => (
              <div key={step}
                className={`relative rounded-2xl border bg-gradient-to-br ${gradient} ${border} p-7 overflow-hidden group hover:scale-[1.01] transition-transform duration-300`}>
                <div className="absolute -top-8 -right-8 text-8xl font-black text-white/3 select-none">{step}</div>
                <div className="p-2.5 rounded-xl mb-5 inline-flex" style={{ background: glow }}>
                  <Icon className="h-5 w-5" style={{ color: `var(--tw-gradient-to)` }} />
                </div>
                <h3 className="text-lg font-bold mb-2">{title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ──────────────────────────────────────────
          FEATURES
      ────────────────────────────────────────── */}
      <section id="features" className="py-20 px-6 border-t border-border/50">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16 space-y-3">
            <p className="text-xs font-bold tracking-[0.2em] uppercase text-blue-400">Features</p>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight">Everything you need</h2>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              { icon: Brain, title: "DeepSeek AI Matching", desc: "Every job is scored 0–100 with full reasoning. See exactly why you're a fit — or not." },
              { icon: FileText, title: "AI Cover Letters", desc: "Personalized for each company. Sounds like you, not like a template." },
              { icon: Sparkles, title: "CV Boost (Pro)", desc: "Our AI Engine rewrites your resume with stronger action verbs and ATS-optimized keywords." },
              { icon: Zap, title: "Multi-board Scraping", desc: "Y-Combinator, RemoteOK, and Remotive scraped continuously for fresh matches." },
              { icon: Target, title: "Cold Email Generator", desc: "Personalized cold outreach with LinkedIn message variants. One click, sent." },
              { icon: TrendingUp, title: "Application Tracker", desc: "Pipeline view from applied → interview → offer. Know your conversion rate." },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title}
                className="rounded-2xl border border-border/60 p-6 hover:border-blue-500/30 hover:bg-blue-500/3 transition-all duration-300 group">
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 flex items-center justify-center mb-4 group-hover:bg-blue-500/20 transition-colors">
                  <Icon className="h-4.5 w-4.5 text-blue-400" />
                </div>
                <h3 className="font-bold text-sm mb-1.5">{title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ──────────────────────────────────────────
          PRICING
      ────────────────────────────────────────── */}
      <section id="pricing" className="py-28 px-6 border-t border-border/50">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-16 space-y-3">
            <p className="text-xs font-bold tracking-[0.2em] uppercase text-blue-400">Pricing</p>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight">Start free, scale when ready</h2>
            <p className="text-muted-foreground">No credit card. No commitment. Cancel anytime.</p>
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            {/* Free */}
            <div className="rounded-2xl border border-border p-8" style={{ background: "hsl(var(--card))" }}>
              <div className="mb-6">
                <p className="text-xs font-bold tracking-widest uppercase text-muted-foreground mb-3">Starter</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-5xl font-black">Free</span>
                </div>
                <p className="text-sm text-muted-foreground mt-2">Get started with no risk.</p>
              </div>
              <ul className="space-y-3 mb-8">
                {[
                  "5 job applications / month",
                  "3 AI artifact generations",
                  "All AI-matched jobs visible",
                  "Match score + basic reasoning",
                  "Magic link login (no password)",
                ].map(item => (
                  <li key={item} className="flex items-center gap-3 text-sm text-muted-foreground">
                    <Check className="h-4 w-4 text-muted-foreground/50 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
              <a href="#hero"
                className="flex items-center justify-center w-full py-3 rounded-xl border border-border text-sm font-semibold hover:bg-white/5 transition-colors">
                Get started free
              </a>
            </div>

            {/* Pro */}
            <div className="relative rounded-2xl p-8 overflow-hidden border border-blue-500/40"
              style={{ background: "linear-gradient(135deg, hsl(var(--card)) 0%, rgba(59,130,246,0.08) 100%)" }}>
              {/* Glow */}
              <div className="absolute inset-0 opacity-50 pointer-events-none"
                style={{ background: "radial-gradient(ellipse at top right, rgba(59,130,246,0.15) 0%, transparent 60%)" }} />
              <div className="absolute top-4 right-4 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-blue-500 text-white">
                Popular
              </div>
              <div className="relative mb-6">
                <p className="text-xs font-bold tracking-widest uppercase text-blue-400 mb-3">Hunter Pro</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-5xl font-black">$29</span>
                  <span className="text-muted-foreground text-sm">/month</span>
                </div>
                <p className="text-sm text-muted-foreground mt-2">Land interviews faster.</p>
              </div>
              <ul className="relative space-y-3 mb-8">
                {[
                  "Unlimited applications",
                  "Unlimited AI cover letters & cold emails",
                  "AI Resume Boost (Advanced LLM rewrite)",
                  "Full match reasoning & skill gap analysis",
                  "Priority email alerts for 90+ matches",
                  "Everything in Free",
                ].map(item => (
                  <li key={item} className="flex items-center gap-3 text-sm">
                    <div className="h-4 w-4 rounded-full bg-blue-500/20 flex items-center justify-center shrink-0">
                      <Check className="h-2.5 w-2.5 text-blue-400" />
                    </div>
                    {item}
                  </li>
                ))}
              </ul>
              <a href="#hero"
                className="relative flex items-center justify-center gap-2 w-full py-3.5 rounded-xl text-sm font-bold bg-blue-500 hover:bg-blue-400 text-white transition-all shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40">
                Start with Pro
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ──────────────────────────────────────────
          FINAL CTA
      ────────────────────────────────────────── */}
      <section className="py-28 px-6 border-t border-border/50">
        <div className="max-w-2xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-400 animate-pulse" />
            Takes 60 seconds
          </div>
          <h2 className="text-4xl md:text-5xl font-black tracking-tight">
            Done applying manually.<br />
            <span style={{
              background: "linear-gradient(135deg, #60a5fa 0%, #a78bfa 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}>
              Let AI do it.
            </span>
          </h2>
          <p className="text-muted-foreground">
            Drop your CV below. Your AI agent starts hunting in under a minute.
          </p>
          <div className="w-full max-w-md mx-auto">
            <MagicDropzone />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/50 py-10 px-6 text-center text-xs text-muted-foreground">
        <div className="flex items-center justify-center gap-2 mb-4">
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
            <Zap className="h-3 w-3 text-white" />
          </div>
          <span className="font-semibold text-foreground">Project Hunter</span>
        </div>
        <p>© 2025 Project Hunter. Built with Next.js, AI & Neon Postgres.</p>
      </footer>
    </div>
  );
}
