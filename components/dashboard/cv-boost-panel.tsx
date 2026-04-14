"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sparkles, Lock, CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import { boostCvAction } from "@/app/actions/cv-boost";
import { toast } from "sonner";

interface CvBoostPanelProps {
    isPro: boolean;
    checkoutUrl: string; // The Lemon Squeezy checkout URL
    hasCv: boolean;
}

export function CvBoostPanel({ isPro, hasCv }: Omit<CvBoostPanelProps, "checkoutUrl">) {
    const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
    const [checkoutLoading, setCheckoutLoading] = useState<"weekly" | "monthly" | null>(null);
    const [errorMsg, setErrorMsg] = useState("");

    const handleBoost = async () => {
        setState("loading");
        setErrorMsg("");

        const res = await boostCvAction();

        if (!res.success) {
            setErrorMsg(res.error || "Unknown error");
            setState("error");
            toast.error("CV Boost Failed", { description: res.error });
            return;
        }

        setState("done");
        toast.success("CV Optimized! 🚀", {
            description: "Your resume has been rewritten by AI. All future job matches will benefit from this.",
            duration: 6000,
        });
    };

    if (!isPro) {
        return (
            <div className="relative rounded-xl overflow-hidden">
                {/* Frosted glass lock overlay */}
                <div className="absolute inset-0 z-10 bg-white/70 backdrop-blur-sm flex flex-col items-center justify-center gap-4">
                    <div className="text-center">
                        <div className="w-14 h-14 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-3">
                            <Lock className="h-7 w-7" />
                        </div>
                        <h3 className="font-bold text-lg text-slate-900">Boost CV — Pro Feature</h3>
                        <p className="text-slate-500 text-sm mt-1 max-w-xs">
                            Let AI rewrite your resume with power verbs, quantified results, and perfect ATS keywords.
                        </p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-4 mt-2">
                        <Button
                            size="lg"
                            className="bg-white hover:bg-slate-50 text-slate-900 border-2 border-slate-200 font-semibold shadow-sm w-full sm:w-auto min-w-[200px]"
                            disabled={checkoutLoading !== null}
                            onClick={async () => {
                                setCheckoutLoading("weekly");
                                try {
                                    const res = await fetch("/api/billing", {
                                        method: "POST",
                                        body: JSON.stringify({ interval: "weekly" }),
                                    });
                                    const data = await res.json();
                                    if (data.url) window.location.href = data.url;
                                } finally {
                                    setCheckoutLoading(null);
                                }
                            }}
                        >
                            {checkoutLoading === "weekly" ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Sparkles className="h-4 w-4 mr-2" />}
                            Weekly Pass — $4.99
                        </Button>
                        <Button
                            size="lg"
                            className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold shadow-lg w-full sm:w-auto min-w-[200px] border-2 border-transparent"
                            disabled={checkoutLoading !== null}
                            onClick={async () => {
                                setCheckoutLoading("monthly");
                                try {
                                    const res = await fetch("/api/billing", {
                                        method: "POST",
                                        body: JSON.stringify({ interval: "monthly" }),
                                    });
                                    const data = await res.json();
                                    if (data.url) window.location.href = data.url;
                                } finally {
                                    setCheckoutLoading(null);
                                }
                            }}
                        >
                            {checkoutLoading === "monthly" ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Sparkles className="h-4 w-4 mr-2" />}
                            Monthly Pro — $12.99
                        </Button>
                    </div>
                </div>

                {/* Blurred preview content behind overlay */}
                <div className="p-6 space-y-3 blur-sm pointer-events-none select-none" aria-hidden>
                    <div className="h-4 w-3/4 bg-slate-200 rounded" />
                    <div className="h-4 w-1/2 bg-slate-200 rounded" />
                    <div className="h-4 w-2/3 bg-slate-200 rounded" />
                    <div className="h-10 w-48 bg-slate-200 rounded-lg mt-4" />
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-gradient-to-br from-violet-500 to-indigo-600 rounded-xl flex items-center justify-center shrink-0 shadow-lg">
                    <Sparkles className="h-6 w-6 text-white" />
                </div>
                <div>
                    <h3 className="font-bold text-slate-900 text-lg">AI Resume Boost</h3>
                    <p className="text-slate-500 text-sm leading-relaxed">
                        Our AI will rewrite your resume with stronger action verbs, quantified achievements, and ATS-optimized keywords — instantly improving your match scores across all jobs.
                    </p>
                </div>
            </div>

            {!hasCv && (
                <div className="flex items-center gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-700 text-sm">
                    <AlertCircle className="h-5 w-5 shrink-0" />
                    No resume found. Please upload your CV via the homepage or onboarding flow first.
                </div>
            )}

            {state === "done" && (
                <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-xl text-green-700 text-sm">
                    <CheckCircle2 className="h-5 w-5 shrink-0" />
                    Your resume has been optimized. Future AI matches will use the improved version.
                </div>
            )}

            {state === "error" && (
                <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
                    <AlertCircle className="h-5 w-5 shrink-0" />
                    {errorMsg}
                </div>
            )}

            <Button
                size="lg"
                className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-semibold shadow-md"
                onClick={handleBoost}
                disabled={state === "loading" || state === "done" || !hasCv}
            >
                {state === "loading" && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {state === "done" && <CheckCircle2 className="h-4 w-4 mr-2" />}
                {state === "idle" && <Sparkles className="h-4 w-4 mr-2" />}
                {state === "loading"
                    ? "Optimizing your resume..."
                    : state === "done"
                        ? "Resume Boosted!"
                        : "Boost My Resume with AI ⚡"}
            </Button>
            <p className="text-xs text-slate-400 text-center">
                This will permanently overwrite your current resume text with the optimized version.
            </p>
        </div>
    );
}
