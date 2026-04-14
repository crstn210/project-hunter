"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { RefreshCw, Target, Loader2, Sparkles, CheckCircle2 } from "lucide-react";

export function ManualScrapeButton({ autoTrigger = false }: { autoTrigger?: boolean }) {
    const router = useRouter();
    const [loading, setLoading] = useState(autoTrigger);
    const [progress, setProgress] = useState(0);
    const [loadingText, setLoadingText] = useState("Trigger Manual Scan");
    const [result, setResult] = useState<{ jobsMatched?: number, error?: string } | null>(null);
    const hasTriggered = useRef(false);

    useEffect(() => {
        if (autoTrigger && !hasTriggered.current) {
            hasTriggered.current = true;
            handleScrape();
        }
    }, [autoTrigger]);

    const handleScrape = async () => {
        setLoading(true);
        setResult(null);
        setProgress(5);
        setLoadingText("Initializing connection...");
        try {
            // Fake progress interval to give user feedback during the long request
            const interval = setInterval(() => {
                setProgress(p => {
                    if (p < 30) {
                        setLoadingText("Scraping 15+ job boards...");
                        return p + 5;
                    }
                    if (p < 60) {
                        setLoadingText("Filtering irrelevant jobs...");
                        return p + 2;
                    }
                    if (p < 90) {
                        setLoadingText("AI Agent analyzing matches...");
                        return p + 1;
                    }
                    return p;
                });
            }, 1000);

            const res = await fetch("/api/manual-scrape", { method: "POST" });
            const data = await res.json();
            clearInterval(interval);
            setProgress(100);
            setLoadingText("Scan complete!");

            if (!res.ok) {
                setResult({ error: data.error || "Scrape failed" });
            } else {
                setResult({ jobsMatched: data.jobsMatched });
                // We use router.refresh() to update server components without full page reload
                if (data.jobsMatched > 0) {
                    setTimeout(() => router.refresh(), 1500);
                }
            }
        } catch (error: any) {
            setResult({ error: error.message });
        } finally {
            setLoading(false);
            // Fix closure issue by checking the current state via functional update or just not resetting if we matched jobs
            // We know if it was successful by checking loadingText or we can just rely on the next render
            setTimeout(() => {
                setResult(prev => {
                    if (!prev?.jobsMatched && !prev?.error) {
                        setProgress(0);
                        setLoadingText("Trigger Manual Scan");
                    }
                    return prev;
                });
            }, 3000);
        }
    };



    return (
        <div className="flex flex-col items-center gap-4 w-full max-w-sm mt-2">
            {!loading && progress === 0 && !result?.error && !autoTrigger && (
                <Button
                    onClick={handleScrape}
                    disabled={loading}
                    className="gap-2 w-full h-11 text-sm font-semibold shadow-sm transition-all"
                >
                    <RefreshCw className="h-4 w-4" />
                    {loadingText}
                </Button>
            )}

            {(loading || progress > 0) && (
                <div className="w-full bg-slate-50 border rounded-xl p-4 shadow-sm animate-in fade-in zoom-in duration-300">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-slate-700 flex items-center gap-2">
                            {progress === 100 ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            ) : (
                                <Loader2 className="h-4 w-4 text-primary animate-spin" />
                            )}
                            {loadingText}
                        </span>
                        <span className="text-xs font-medium text-slate-500">{progress}%</span>
                    </div>
                    <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-primary transition-all duration-500 ease-out rounded-full relative"
                            style={{ width: `${progress}%` }}
                        >
                            <div className="absolute inset-0 bg-white/20 animate-pulse" />
                        </div>
                    </div>
                </div>
            )}

            {result?.error && (
                <div className="w-full text-center animate-in fade-in">
                    <p className="text-red-500 text-sm bg-red-50 border border-red-100 p-3 rounded-lg">{result.error}</p>
                    <Button onClick={() => window.location.reload()} variant="outline" className="mt-3 text-xs h-8">
                        Refresh & Try Again
                    </Button>
                </div>
            )}

            {result?.jobsMatched === 0 && progress === 100 && (
                <div className="bg-amber-50 border border-amber-100 p-4 rounded-xl text-center shadow-sm animate-in fade-in slide-in-from-bottom-2 duration-500">
                    <div className="flex justify-center mb-2">
                        <Target className="h-8 w-8 text-amber-500/50" />
                    </div>
                    <p className="text-amber-800 font-semibold text-sm mb-1">No strong matches found</p>
                    <p className="text-amber-700/80 text-xs">
                        Scraping finished, but DeepSeek gave all current jobs a score below 80% for your exact profile. Rest assured, your AI agent remains active and will automatically notify you when the right job is posted.
                    </p>
                </div>
            )}

            {result?.jobsMatched !== undefined && result.jobsMatched > 0 && progress === 100 && (
                <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-xl text-center shadow-sm animate-in fade-in slide-in-from-bottom-2 duration-500 w-full">
                    <div className="flex justify-center mb-2">
                        <Sparkles className="h-8 w-8 text-emerald-500" />
                    </div>
                    <p className="text-emerald-800 font-bold mb-1">Found {result.jobsMatched} Matches!</p>
                    <p className="text-emerald-700/80 text-xs">Loading your dashboard...</p>
                </div>
            )}
        </div>
    );
}
