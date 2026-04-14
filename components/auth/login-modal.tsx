"use client";

import { useState } from "react";
import { Mail, Loader2, CheckCircle2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sendMagicLinkAction } from "@/app/actions/magic-onboarding";

export function LoginModal() {
    const [open, setOpen] = useState(false);
    const [email, setEmail] = useState("");
    const [state, setState] = useState<"idle" | "sending" | "success" | "error">("idle");
    const [error, setError] = useState("");

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email) return;

        setState("sending");
        setError("");

        const res = await sendMagicLinkAction(email);
        if (res.success) {
            setState("success");
        } else {
            setError(res.error || "Failed to send link");
            setState("error");
        }
    };

    const reset = () => {
        setState("idle");
        setEmail("");
        setError("");
        setOpen(false);
    };

    return (
        <>
            {/* Trigger button in the nav */}
            <button
                onClick={() => setOpen(true)}
                className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
                Log in
            </button>

            {/* Backdrop + Modal */}
            {open && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center p-4"
                    style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(4px)" }}
                    onClick={(e) => { if (e.target === e.currentTarget) reset(); }}
                >
                    <div className="bg-card border border-white/10 rounded-2xl shadow-2xl w-full max-w-sm p-8 relative animate-in fade-in zoom-in-95 duration-200">
                        {/* Close */}
                        <button
                            onClick={reset}
                            className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
                        >
                            <X className="h-4 w-4" />
                        </button>

                        {state === "success" ? (
                            <div className="text-center space-y-4">
                                <div className="w-14 h-14 rounded-full bg-green-500/10 flex items-center justify-center mx-auto">
                                    <CheckCircle2 className="h-7 w-7 text-green-400" />
                                </div>
                                <h3 className="text-xl font-bold">Check your inbox</h3>
                                <p className="text-muted-foreground text-sm">
                                    Magic link sent to <strong className="text-foreground">{email}</strong>.<br />
                                    Click it to log in instantly.
                                </p>
                                <Button onClick={reset} variant="outline" className="w-full mt-2">Done</Button>
                            </div>
                        ) : (
                            <>
                                <div className="text-center mb-6">
                                    <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center mx-auto mb-4">
                                        <Mail className="h-6 w-6 text-blue-400" />
                                    </div>
                                    <h3 className="text-xl font-bold">Welcome back</h3>
                                    <p className="text-muted-foreground text-sm mt-1">
                                        Enter your email and we&apos;ll send you a magic link.
                                    </p>
                                </div>

                                <form onSubmit={handleSubmit} className="space-y-3">
                                    <Input
                                        type="email"
                                        placeholder="you@example.com"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        required
                                        autoFocus
                                        disabled={state === "sending"}
                                        className="h-11 text-center bg-background border-white/10 focus-visible:ring-blue-500"
                                    />
                                    {error && (
                                        <p className="text-red-400 text-xs text-center">{error}</p>
                                    )}
                                    <Button
                                        type="submit"
                                        className="w-full h-11 bg-blue-500 hover:bg-blue-400 text-white font-semibold rounded-xl"
                                        disabled={state === "sending"}
                                    >
                                        {state === "sending" ? (
                                            <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Sending...</>
                                        ) : (
                                            "Send Magic Link ✨"
                                        )}
                                    </Button>
                                </form>

                                <p className="text-xs text-muted-foreground text-center mt-4">
                                    New here? Drop your CV in the hero section above.
                                </p>
                            </>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}
