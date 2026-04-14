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
import { formatDistanceToNow } from "date-fns";

async function getApplications(userId: string) {
  const applications = await prisma.application.findMany({
    where: { userId },
    include: { job: true },
    orderBy: { appliedAt: "desc" },
  });
  return applications;
}

export default async function ApplicationsPage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/login");

  const applications = await getApplications(session.user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Applications</h1>
        <p className="text-slate-600 mt-2">
          Track your active applications ({applications.length}).
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
          <CardDescription>Recently submitted</CardDescription>
        </CardHeader>
        <CardContent>
          {applications.length > 0 ? (
            <div className="space-y-4">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between p-4 rounded-lg border border-slate-200"
                >
                  <div>
                    <h3 className="font-medium text-slate-900">
                      {app.job.title}
                    </h3>
                    <p className="text-sm text-slate-500">{app.job.company}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm text-slate-500">
                      {formatDistanceToNow(new Date(app.appliedAt), {
                        addSuffix: true,
                      })}
                    </span>
                    <Badge
                      variant={
                        app.status === "APPLIED" ? "default" : "secondary"
                      }
                    >
                      {app.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-slate-500">No applications yet.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
