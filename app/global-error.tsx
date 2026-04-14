"use client";

// global-error.tsx catches errors in the root layout itself (rare but important)
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function GlobalError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    return (
        <html>
            <body style={{ background: "#0a0a0f", color: "#f8fafc", fontFamily: "system-ui, sans-serif", display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center" }}>
                <div style={{ textAlign: "center", maxWidth: 400, padding: "0 24px" }}>
                    <div style={{ width: 64, height: 64, borderRadius: 16, background: "rgba(239,68,68,0.1)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px" }}>
                        <AlertTriangle size={32} color="#f87171" />
                    </div>
                    <h1 style={{ fontSize: 24, fontWeight: 700, margin: "0 0 8px" }}>Critical error</h1>
                    <p style={{ color: "#94a3b8", fontSize: 14, margin: "0 0 24px" }}>
                        A fatal error occurred. Please refresh the page.
                        {error.digest && <><br /><span style={{ fontFamily: "monospace", fontSize: 11, opacity: 0.5 }}>ID: {error.digest}</span></>}
                    </p>
                    <button
                        onClick={reset}
                        style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "10px 20px", borderRadius: 12, background: "#3b82f6", color: "#fff", border: "none", fontSize: 14, fontWeight: 600, cursor: "pointer" }}
                    >
                        <RefreshCw size={16} /> Reload
                    </button>
                </div>
            </body>
        </html>
    );
}
