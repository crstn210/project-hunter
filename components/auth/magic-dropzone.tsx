"use client";

import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud, CheckCircle2, AlertCircle, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { processCvAction, sendMagicLinkAction } from "@/app/actions/magic-onboarding";
import dynamic from "next/dynamic";

// Turnstile uses DOMMatrix (browser-only) at module evaluation time.
// Using next/dynamic with ssr:false keeps it off the Node.js thread entirely.
const Turnstile = dynamic(
    () => import("@marsidev/react-turnstile").then((m) => m.Turnstile),
    { ssr: false }
);

type StateType = "idle" | "parsing" | "verifying" | "confirming" | "sending" | "success" | "error";

export function MagicDropzone() {
    const [state, setState] = useState<StateType>("idle");
    const [extractedEmail, setExtractedEmail] = useState("");
    const [cvText, setCvText] = useState("");
    const [profileJson, setProfileJson] = useState("");
    const [errorMsg, setErrorMsg] = useState("");
    const [turnstileToken, setTurnstileToken] = useState("");
    const [file, setFile] = useState<File | null>(null);

    const onDrop = useCallback(async (acceptedFiles: File[]) => {
        const droppedFile = acceptedFiles[0];
        if (!droppedFile) return;

        setFile(droppedFile);

        // We wait for turnstile to generate a token if needed. 
        // Usually it resolves very fast.
        if (!turnstileToken && process.env.NODE_ENV === "production") {
            setState("verifying");
            return; // It will continue automatically via onSuccess callback of Turnstile
        }

        await parseCv(droppedFile, turnstileToken);
    }, [turnstileToken]);

    const parseCv = async (cvFile: File, token: string) => {
        setState("parsing");
        setErrorMsg("");

        const formData = new FormData();
        formData.append("cv", cvFile);
        formData.append("turnstileToken", token);

        const res = await processCvAction(formData);

        if (!res.success) {
            setErrorMsg(res.error || "Failed to parse CV");
            setState("error");
            return;
        }

        setExtractedEmail(res.email || "");
        setCvText(res.cvText || "");
        setProfileJson(res.profileJson || "");
        setState("confirming");
    };

    const handleTurnstileSuccess = (token: string) => {
        setTurnstileToken(token);
        // If we were waiting for it because a file was dropped
        if (state === "verifying" && file) {
            parseCv(file, token);
        }
    };

    const handleSendLink = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!extractedEmail) return;

        setState("sending");
        setErrorMsg("");

        const res = await sendMagicLinkAction(extractedEmail, cvText, profileJson);
        if (!res.success) {
            setErrorMsg(res.error || "Failed to send magic link");
            setState("error");
            return;
        }

        setState("success");
    };

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            "application/pdf": [".pdf"],
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
            "application/msword": [".doc"],
        },
        maxFiles: 1,
        maxSize: 5 * 1024 * 1024,
        disabled: state !== "idle" && state !== "error",
    });

    return (
        <div className="w-full max-w-xl mx-auto mt-8">
            {/* Invisible Turnstile */}
            <div className="hidden">
                <Turnstile
                    siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "1x00000000000000000000AA"}
                    onSuccess={handleTurnstileSuccess}
                />
            </div>

            {(state === "idle" || state === "error" || state === "parsing" || state === "verifying") && (
                <div
                    {...getRootProps()}
                    className={`border-2 border-dashed rounded-2xl p-8 md:p-12 text-center cursor-pointer transition-all duration-300
            \${isDragActive ? "border-primary bg-primary/5 scale-105 shadow-xl" : "border-slate-300 hover:border-primary/50 bg-white hover:bg-slate-50"}
            \${(state === "parsing" || state === "verifying") ? "opacity-70 pointer-events-none" : ""}
          `}
                >
                    <input {...getInputProps()} />

                    {(state === "parsing" || state === "verifying") ? (
                        <div className="flex flex-col items-center space-y-4">
                            <Loader2 className="h-12 w-12 text-primary animate-spin" />
                            <h3 className="text-xl font-semibold text-slate-800">
                                {state === "verifying" ? "Verifying human..." : "Extracting your profile..."}
                            </h3>
                            <p className="text-slate-500 text-sm">Our AI is reading your CV to build your account</p>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center space-y-4">
                            <div className={`p-4 rounded-full \${isDragActive ? "bg-primary text-white" : "bg-slate-100 text-slate-500"}`}>
                                <UploadCloud className="h-10 w-10" />
                            </div>
                            <h3 className="text-xl font-bold text-slate-900">
                                {isDragActive ? "Drop it here!" : "Drop your CV to login"}
                            </h3>
                            <p className="text-slate-500 max-w-xs mx-auto text-sm leading-relaxed">
                                No passwords to remember. We&apos;ll parse your skills and send you a Magic Link instantly.
                            </p>
                            <Button type="button" variant="secondary" className="mt-4 pointer-events-none">
                                Browse PDF / DOCX
                            </Button>
                        </div>
                    )
                    }
                </div >
            )}

            {
                errorMsg && state === "error" && (
                    <div className="mt-4 p-4 bg-red-50 text-red-700 flex items-start space-x-3 rounded-xl border border-red-200">
                        <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                        <div className="flex-1 text-sm text-left">{errorMsg}</div>
                        <button onClick={() => setState("idle")} className="text-xs font-semibold text-red-800 underline">Try again</button>
                    </div>
                )
            }

            {
                state === "confirming" && (
                    <div className="bg-white border-2 border-primary/20 p-8 rounded-2xl shadow-xl text-center transform animate-in fade-in zoom-in duration-300">
                        <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                            <CheckCircle2 className="h-8 w-8" />
                        </div>
                        <h3 className="text-2xl font-bold text-slate-900 mb-2">CV Parsed!</h3>
                        <p className="text-slate-600 mb-2">Where should we send your Magic Login link?</p>
                        {!cvText && (
                            <p className="text-xs text-amber-600 mb-4">We couldn&apos;t auto-detect your email — please enter it below.</p>
                        )}

                        <form onSubmit={handleSendLink} className="space-y-4 max-w-sm mx-auto">
                            <Input
                                type="email"
                                value={extractedEmail}
                                onChange={(e) => setExtractedEmail(e.target.value)}
                                className="text-center text-lg h-12 border-slate-300 focus-visible:ring-primary"
                                required
                            />
                            <Button type="submit" size="lg" className="w-full h-14 text-lg font-semibold rounded-xl">
                                Send Login Link ✨
                            </Button>
                        </form>
                        <button
                            onClick={() => setState("idle")}
                            className="mt-6 text-sm text-slate-500 hover:text-slate-900 transition-colors"
                        >
                            Actually, upload a different CV
                        </button>
                    </div>
                )
            }

            {
                state === "sending" && (
                    <div className="bg-white border border-slate-200 p-12 text-center rounded-2xl shadow-lg">
                        <Loader2 className="h-10 w-10 text-primary animate-spin mx-auto mb-4" />
                        <h3 className="text-xl font-bold text-slate-900">Dispatching Link...</h3>
                    </div>
                )
            }

            {
                state === "success" && (
                    <div className="bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200 p-8 md:p-12 text-center rounded-2xl shadow-lg transform animate-in slide-in-from-bottom-4 duration-500">
                        <div className="w-20 h-20 bg-green-500 text-white rounded-full flex items-center justify-center mx-auto mb-6 shadow-md">
                            <Mail className="h-10 w-10" />
                        </div>
                        <h3 className="text-2xl md:text-3xl font-bold text-slate-900 mb-4">Check your inbox!</h3>
                        <p className="text-slate-600 text-lg max-w-md mx-auto">
                            We just sent a secure Magic Link to <strong className="text-slate-900">{extractedEmail}</strong>. Click it to instantly access your dashboard.
                        </p>
                    </div>
                )
            }
        </div >
    );
}


