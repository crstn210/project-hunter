import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function CandidatesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Candidates</h1>
        <p className="text-slate-600 mt-2">Manage potential candidates.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Candidate Pool</CardTitle>
          <CardDescription>View and filter candidates.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-500">Coming soon.</p>
        </CardContent>
      </Card>
    </div>
  );
}
