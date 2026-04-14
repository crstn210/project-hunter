import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import {
  ArrowLeft,
  ExternalLink,
  Calendar,
  MapPin,
  Building,
  Globe,
} from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ApplyButton } from "@/components/dashboard/apply-button";
import { formatDistanceToNow } from "date-fns";

interface JobDetailPageProps {
  params: {
    jobId: string;
  };
}

async function getJob(jobId: string, userId: string) {
  const job = await prisma.job.findUnique({
    where: { id: jobId, userId },
    include: {
      matchAnalysis: true,
      application: true,
      artifacts: true,
    },
  });

  if (!job) return null;
  return job;
}

function cleanDescriptionHtml(html: string) {
  if (!html) return "";
  // Replace some common weird unicode artifacts from scrapers
  let cleaned = html
    .replace(/â€¢/g, "•")
    .replace(/â€˜/g, "'")
    .replace(/â€™/g, "'")
    .replace(/â€"/g, "—")
    .replace(/â€œ/g, '"')
    .replace(/â€/g, '"')
    .replace(/â€/g, '"')
    .replace(/â€¦/g, "…")
    .replace(/â€“/g, "–")
    .replace(/â€”/g, "—")
    .replace(/\s+â€¢/g, " •")
    .replace(/Â/g, "");

  // If no common HTML tags are present, treat as plain text
  if (!/<\/?[a-z][\s\S]*>/i.test(cleaned)) {
    cleaned = cleaned
      .split(/\n{2,}/)
      .map(p => `<p class="mb-4">${p.replace(/\n/g, '<br/>')}</p>`)
      .join('');
  }
  return cleaned;
}

export default async function JobDetailPage({ params }: JobDetailPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/auth/login");

  const resolvedParams = await params;
  const job = await getJob(resolvedParams.jobId, session.user.id);

  if (!job) {
    notFound();
  }

  const analysis = job.matchAnalysis;
  let missingSkills: string[] = [];
  try {
    missingSkills = analysis?.missingSkills
      ? JSON.parse(analysis.missingSkills as string)
      : [];
  } catch (e) {
    missingSkills = [];
  }
  const reasoning = analysis?.reasoning || "No analysis available.";
  const isApplied = !!job.application;

  return (
    <div className="space-y-6">
      {/* Back button */}
      <div>
        <Button variant="ghost" size="sm" asChild className="mb-4">
          <Link href="/dashboard/jobs">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Jobs
          </Link>
        </Button>
      </div>

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">{job.title}</h1>
          <div className="flex items-center gap-2 mt-2 text-slate-600 dark:text-slate-400">
            <Building className="h-4 w-4" />
            <span className="font-medium">{job.company}</span>
            <span className="mx-2">•</span>
            <MapPin className="h-4 w-4" />
            <span>{job.location || "Remote"}</span>
            <span className="mx-2">•</span>
            <Calendar className="h-4 w-4" />
            <span>
              Found{" "}
              {formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {job.url && (
            <Button variant="outline" asChild>
              <a href={job.url} target="_blank" rel="noopener noreferrer">
                View Original
                <ExternalLink className="ml-2 h-4 w-4" />
              </a>
            </Button>
          )}
          {!isApplied && <ApplyButton jobId={job.id} jobTitle={job.title} />}
          {isApplied && (
            <Badge variant="secondary" className="px-4 py-2 text-sm">
              Applied{" "}
              {job.application && formatDistanceToNow(new Date(job.application.appliedAt), {
                addSuffix: true,
              })}
            </Badge>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* AI Analysis */}
          <Card className="border-primary/20 bg-primary/5 dark:bg-primary/10">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-primary flex items-center gap-2">
                  ✨ AI Match Analysis
                </CardTitle>
                <Badge
                  variant={
                    analysis?.score && analysis.score >= 90
                      ? "default"
                      : "secondary"
                  }
                  className="text-lg px-3 py-1"
                >
                  {analysis?.score ?? 0}/100 Match
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-semibold text-sm text-foreground mb-1">
                  Why it's a match:
                </h4>
                <p className="text-slate-700 dark:text-slate-200 text-sm leading-relaxed">
                  {reasoning}
                </p>
              </div>

              {missingSkills.length > 0 && (
                <div>
                  <h4 className="font-semibold text-sm text-foreground mb-2">
                    Missing / Nice-to-have Skills:
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {missingSkills.map((skill: string) => (
                      <Badge key={skill} variant="outline" className="bg-white dark:bg-slate-900">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Job Description */}
          <Card>
            <CardHeader>
              <CardTitle>Job Description</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="prose prose-slate dark:prose-invert max-w-none text-sm text-slate-800 dark:text-slate-200">
                <div
                  dangerouslySetInnerHTML={{
                    __html:
                      cleanDescriptionHtml(job.description) || "<p>No description provided.</p>",
                  }}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Artifacts (The Moat) */}
          <Card className="border-indigo-200 dark:border-indigo-800 shadow-sm">
            <CardHeader className="bg-indigo-50/50 dark:bg-indigo-950/30 pb-4 border-b border-indigo-100 dark:border-indigo-800/50">
              <CardTitle className="text-base flex items-center gap-2 text-indigo-900 dark:text-indigo-200">
                <Globe className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                Side-Door Outreach
              </CardTitle>
              <CardDescription className="text-xs text-indigo-700/80 dark:text-indigo-300">
                Don't just apply. Stand out by messaging the hiring manager directly.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 dark:bg-slate-950">
              {job.artifacts.length > 0 ? (
                <div className="space-y-3">
                  {job.artifacts.map((artifact) => (
                    <div
                      key={artifact.id}
                      className="flex items-center justify-between p-3 rounded-md border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-indigo-50/30 dark:hover:bg-indigo-900/20 transition-colors"
                    >
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold capitalize text-slate-800 dark:text-slate-200">
                          {artifact.type.replace("_", " ")}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">v{artifact.version}</span>
                      </div>
                      <Button variant="outline" size="sm" className="h-7 text-xs border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-900">
                        View
                      </Button>
                    </div>
                  ))}

                  {/* Option to generate more if they don't have all types */}
                  <Button size="sm" variant="ghost" className="w-full text-xs text-indigo-600 dark:text-indigo-400 mt-2 hover:bg-indigo-50 dark:hover:bg-indigo-950">
                    + Generate Another Artifact
                  </Button>
                </div>
              ) : (
                <div className="text-center py-6 space-y-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Get a 5x higher response rate by sending a personalized message.
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    <Button size="sm" className="w-full bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white">
                      Generate Cold Email
                    </Button>
                    <Button size="sm" variant="outline" className="w-full border-indigo-200 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-900">
                      Generate LinkedIn DM
                    </Button>
                    <Button size="sm" variant="ghost" className="w-full text-slate-500 dark:text-slate-300">
                      Generate Cover Letter
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Details */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Job Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-muted-foreground">Source</span>
                <span className="font-medium capitalize text-slate-800 dark:text-slate-200">
                  {job.source.toLowerCase()}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-muted-foreground">Salary</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {job.salaryRange || "Not specified"}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-muted-foreground">URL</span>
                <span className="font-medium truncate max-w-[150px] text-slate-800 dark:text-slate-200">
                  {job.url ? (
                    <a href={job.url} target="_blank" className="hover:underline text-blue-600 dark:text-blue-400">Link</a>
                  ) : (
                    "Not specified"
                  )}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted-foreground">Found</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {formatDistanceToNow(new Date(job.createdAt), {
                    addSuffix: true,
                  })}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
