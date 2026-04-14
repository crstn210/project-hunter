import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Analytics</h1>
        <p className="text-slate-600 mt-2">
          Track your job search performance.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Overview</CardTitle>
          <CardDescription>Metrics and trends.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-500">Coming soon.</p>
        </CardContent>
      </Card>
    </div>
  );
}
