"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { MagicDropzone } from "@/components/auth/magic-dropzone";

export function LoginForm() {
  const [loading, setLoading] = useState(false);

  const handleLinkedInSignIn = () => {
    setLoading(true);
    signIn("linkedin", { callbackUrl: "/dashboard" });
  };

  return (
    <div className="space-y-4">
      <div className="-mt-6 -mx-4 md:-mx-8">
        <MagicDropzone />
      </div>

      <div className="relative my-4 flex items-center">
        <div className="flex-grow border-t border-slate-200" />
        <span className="flex-shrink-0 px-4 text-sm text-slate-500 bg-white">
          Or continue with
        </span>
        <div className="flex-grow border-t border-slate-200" />
      </div>

      <Button
        type="button"
        variant="outline"
        className="w-full relative bg-white text-slate-900 border-slate-200 hover:bg-slate-50"
        disabled={loading}
        onClick={handleLinkedInSignIn}
      >
        <svg
          className="w-5 h-5 mr-2 text-[#0A66C2]"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
        Sign in with LinkedIn
      </Button>
    </div>
  );
}
