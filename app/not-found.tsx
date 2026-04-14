import Link from "next/link";
import { Search, Home } from "lucide-react";

export default function NotFound() {
    return (
        <div className="min-h-screen bg-background flex items-center justify-center px-4">
            <div className="max-w-md w-full text-center space-y-6">
                <div className="w-16 h-16 rounded-2xl bg-blue-500/10 flex items-center justify-center mx-auto">
                    <Search className="h-8 w-8 text-blue-400" />
                </div>
                <div>
                    <h1 className="text-6xl font-black text-foreground/10 mb-2">404</h1>
                    <h2 className="text-2xl font-bold text-foreground">Page not found</h2>
                    <p className="text-muted-foreground mt-2 text-sm">
                        This page doesn&apos;t exist or has been moved.
                    </p>
                </div>
                <div className="flex gap-3 justify-center">
                    <Link
                        href="/dashboard"
                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-sm font-semibold transition-colors"
                    >
                        <Home className="h-4 w-4" /> Dashboard
                    </Link>
                    <Link
                        href="/"
                        className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/10 text-sm font-semibold hover:bg-white/5 transition-colors"
                    >
                        Home
                    </Link>
                </div>
            </div>
        </div>
    );
}
