import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowUpRight, SearchX } from "lucide-react";
import { RecentJobs } from "@/components/dashboard/recent-jobs";
import { ManualScrapeButton } from "@/components/dashboard/manual-scrape-button";

async function getJobs(userId: string, search?: string) {
  const jobs = await prisma.job.findMany({
    where: {
      userId,
      matchAnalysis: {
        score: { gte: 80 },
      },
      ...(search
        ? {
          OR: [
            { title: { contains: search, mode: "insensitive" } },
            { company: { contains: search, mode: "insensitive" } },
            { location: { contains: search, mode: "insensitive" } },
          ],
        }
        : {}),
    },
    include: { matchAnalysis: true },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return jobs;
}

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/auth/login");

  const { q } = await searchParams;
  const jobs = await getJobs(session.user.id, q);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Matched Jobs</h1>
        <p className="text-slate-600 mt-2">
          Found <strong>{jobs.length}</strong> high-quality matches based on
          your profile.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Top Matches</CardTitle>
              <CardDescription>AI Score ≥ 80</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {jobs.length > 0 ? (
            <RecentJobs jobs={jobs} />
          ) : q ? (
            <div className="text-center py-12">
              <SearchX className="mx-auto h-12 w-12 text-slate-300 mb-4" />
              <p className="text-slate-900 font-medium mb-1">No matches found for "{q}"</p>
              <p className="text-slate-500 mb-4">Try adjusting your search terms or clearing the filter.</p>
              <Button variant="outline" asChild>
                <Link href="/dashboard/jobs">Clear Search</Link>
              </Button>
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-slate-500 mb-4">No matched jobs found yet.</p>
              <ManualScrapeButton />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
