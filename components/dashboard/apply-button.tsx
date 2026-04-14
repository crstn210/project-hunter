"use client";

import { useState } from "react";
import { applyToJobAction } from "@/app/actions/applications";
import { Lock, Zap } from "lucide-react";

interface ApplyButtonProps {
  jobId: string;
  jobTitle: string;
  isPro?: boolean;
  applicationsUsed?: number;
  applicationsLimit?: number;
  checkoutUrl?: string;
  onApplied?: () => void;
}

const CHANNELS = [
  { value: "WEBSITE", label: "Website Form" },
  { value: "EMAIL", label: "Cold Email" },
  { value: "LINKEDIN", label: "LinkedIn Message" },
  { value: "OTHER", label: "Other" },
];

export function ApplyButton({
  jobId,
  jobTitle,
  isPro = false,
  applicationsUsed = 0,
  applicationsLimit = 5,
  checkoutUrl = "/api/billing",
  onApplied,
}: ApplyButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [channel, setChannel] = useState("WEBSITE");
  const [notes, setNotes] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limitBlocked, setLimitBlocked] = useState(false);

  const isAtLimit = !isPro && applicationsUsed >= applicationsLimit;
  const remaining = applicationsLimit - applicationsUsed;

  const handleOpenOrBlock = () => {
    if (isAtLimit) {
      setLimitBlocked(true);
      setIsOpen(true); // Still open the modal, but show upsell inside
    } else {
      setLimitBlocked(false);
      setIsOpen(true);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append("jobId", jobId);
    formData.append("channel", channel);
    if (notes) formData.append("notes", notes);

    const result = await applyToJobAction(formData);

    if (result.success) {
      setIsOpen(false);
      setNotes("");
      if (onApplied) onApplied();
    } else if ((result as any).limitReached) {
      setLimitBlocked(true);
    } else {
      setError(result.error || "Failed to apply");
    }
    setIsLoading(false);
  };

  return (
    <>
      {/* Trigger button */}
      <button
        onClick={handleOpenOrBlock}
        className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium flex items-center gap-2"
      >
        {isAtLimit && <Lock className="h-3.5 w-3.5" />}
        Apply
      </button>

      {/* Free counter badge (shown inline on job cards) */}
      {!isPro && !isAtLimit && (
        <span className="text-xs text-slate-400">
          {remaining} left this month
        </span>
      )}

      {isOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 max-w-md w-full shadow-2xl">

            {/* Upsell state — show when limit is hit */}
            {limitBlocked ? (
              <div className="text-center space-y-4">
                <div className="w-14 h-14 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto">
                  <Lock className="h-7 w-7" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Free limit reached</h3>
                  <p className="text-slate-500 text-sm mt-2">
                    You&apos;ve used all {applicationsLimit} free applications this month.
                    There are more high-score jobs waiting — unlock them.
                  </p>
                </div>
                <div className="bg-slate-50 rounded-lg p-4 text-left space-y-2">
                  <p className="text-xs font-semibold text-slate-700 uppercase tracking-wide">Pro plan includes:</p>
                  <ul className="text-sm text-slate-600 space-y-1">
                    <li>✓ Unlimited applications</li>
                    <li>✓ Unlimited AI cover letters & cold emails</li>
                    <li>✓ AI Resume Boost</li>
                    <li>✓ Full match reasoning & skill gap analysis</li>
                  </ul>
                </div>
                <button
                  onClick={() => { window.open(checkoutUrl, "_blank"); setIsOpen(false); }}
                  className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-semibold rounded-xl flex items-center justify-center gap-2 shadow"
                >
                  <Zap className="h-4 w-4" />
                  Upgrade to Pro — $29/mo
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="w-full text-sm text-slate-500 hover:text-slate-800 transition-colors"
                >
                  Maybe later
                </button>
              </div>
            ) : (
              /* Standard apply form */
              <>
                <h3 className="text-lg font-semibold mb-4">Apply to {jobTitle}</h3>

                {!isPro && (
                  <div className="mb-4 px-3 py-2 bg-blue-50 border border-blue-100 rounded-lg text-xs text-blue-600">
                    {remaining} of {applicationsLimit} free applications remaining this month.
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Channel</label>
                    <select
                      value={channel}
                      onChange={(e) => setChannel(e.target.value)}
                      className="w-full p-2 border rounded-lg dark:bg-gray-700"
                      required
                    >
                      {CHANNELS.map((ch) => (
                        <option key={ch.value} value={ch.value}>{ch.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">Notes (optional)</label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full p-2 border rounded-lg dark:bg-gray-700"
                      rows={3}
                      placeholder="Any details about this application..."
                    />
                  </div>

                  {error && <div className="text-red-600 text-sm">{error}</div>}

                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="px-4 py-2 border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                      disabled={isLoading}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                    >
                      {isLoading ? "Applying..." : "Mark as Applied"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
