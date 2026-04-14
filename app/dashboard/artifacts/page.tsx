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
import { Copy, Eye, FileText, Mail } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

async function getArtifacts(userId: string) {
  const artifacts = await prisma.artifact.findMany({
    where: { userId },
    include: { job: true },
    orderBy: { createdAt: "desc" },
  });
  return artifacts;
}

export default async function ArtifactsPage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/login");

  const artifacts = await getArtifacts(session.user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Artifacts</h1>
        <p className="text-slate-600 mt-2">
          Your generated cover letters, cold emails, and messages.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {artifacts.length > 0 ? (
          artifacts.map((artifact) => (
            <Card
              key={artifact.id}
              className="hover:shadow-md transition-shadow"
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between mb-2">
                  <Badge
                    variant="outline"
                    className="capitalize flex items-center gap-1"
                  >
                    {artifact.type === "COVER_LETTER" ? (
                      <FileText className="h-3 w-3" />
                    ) : (
                      <Mail className="h-3 w-3" />
                    )}
                    {artifact.type.replace("_", " ").toLowerCase()}
                  </Badge>
                  <span className="text-xs text-slate-400">
                    v{artifact.version}
                  </span>
                </div>
                <CardTitle
                  className="text-base truncate"
                  title={artifact.job.title}
                >
                  {artifact.job.title}
                </CardTitle>
                <CardDescription
                  className="truncate"
                  title={artifact.job.company}
                >
                  {artifact.job.company}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-xs text-slate-500 mb-4 h-20 overflow-hidden relative">
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent to-white pointer-events-none" />
                  {artifact.content.substring(0, 150)}...
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" size="sm" className="h-8">
                    <Copy className="h-3 w-3 mr-2" />
                    Copy
                  </Button>
                  <Button variant="outline" size="sm" className="h-8" asChild>
                    <Link href={`/dashboard/jobs/${artifact.jobId}`}>
                      <Eye className="h-3 w-3 mr-2" />
                      View Job
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="col-span-full text-center py-12 border-2 border-dashed rounded-lg border-slate-200">
            <p className="text-slate-500 mb-2">No artifacts generated yet.</p>
            <p className="text-sm text-slate-400">
              Apply to jobs or generate materials from job details.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
