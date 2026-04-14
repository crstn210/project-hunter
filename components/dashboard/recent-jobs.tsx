"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ApplyButton } from "./apply-button";
import { useState } from "react";

interface Job {
  id: string;
  title: string;
  company: string;
  location: string | null;
  matchAnalysis: {
    score: number;
    reasoning: string;
    missingSkills: string;
  } | null;
}

interface RecentJobsProps {
  jobs: Job[];
}

export function RecentJobs({ jobs }: RecentJobsProps) {
  const [localJobs, setLocalJobs] = useState(jobs);

  const handleApplied = (jobId: string) => {
    // Optimistic update: remove job from list
    setLocalJobs((prev) => prev.filter((job) => job.id !== jobId));
  };

  if (localJobs.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-slate-600">No matched jobs available.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {localJobs.map((job) => (
        <div
          key={job.id}
          className="flex items-center justify-between p-4 rounded-lg border border-slate-200 hover:bg-slate-50"
        >
          <div className="flex-1">
            <h3 className="font-medium">{job.title}</h3>
            <p className="text-sm text-slate-600">
              {job.company} • {job.location || "Remote"}
            </p>
            {job.matchAnalysis && (
              <div className="flex flex-col gap-2 mt-2">
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      job.matchAnalysis.score >= 90 ? "default" : "secondary"
                    }
                  >
                    Score: {job.matchAnalysis.score}/100
                  </Badge>
                  <span className="text-xs text-slate-500">
                    {(() => {
                      try {
                        const missing = JSON.parse(
                          job.matchAnalysis.missingSkills || "[]",
                        );
                        return missing.length > 0
                          ? `Missing: ${missing.join(", ")}`
                          : "Perfect match";
                      } catch {
                        return "Perfect match";
                      }
                    })()}
                  </span>
                </div>
                {job.matchAnalysis.reasoning && (
                  <p className="text-sm text-slate-500 italic bg-slate-50 p-2 rounded-md border border-slate-100">
                    " {job.matchAnalysis.reasoning} "
                  </p>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <ApplyButton
              jobId={job.id}
              jobTitle={job.title}
              onApplied={() => handleApplied(job.id)}
            />
            <Button size="sm" variant="outline" asChild>
              <Link href={`/dashboard/jobs/${job.id}`}>Details</Link>
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
