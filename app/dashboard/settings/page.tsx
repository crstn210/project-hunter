import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ManageSubscriptionButton } from "@/components/dashboard/manage-subscription-button";
import { format } from "date-fns";
import { Progress } from "@/components/ui/progress";
import { CvBoostPanel } from "@/components/dashboard/cv-boost-panel";
import { PreferencesForm } from "@/components/dashboard/preferences-form";
import { RedeemPromoForm } from "@/components/dashboard/redeem-promo-form";

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user) redirect("/");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { subscription: true, profile: true }
  });

  if (!user) redirect("/");

  const isPro = user.subscription?.status === "active";
  const aiLimit = isPro ? 1000 : 3;
  const usagePercentage = Math.min((user.aiUsageCount / aiLimit) * 100, 100);

  const APP_LIMIT = 5;
  const appsUsed = isPro ? 0 : user.applicationsThisMonth;
  const appsPercent = Math.min((appsUsed / APP_LIMIT) * 100, 100);

  // Parse extracted profile data from preferences JSON
  let parsedPrefs: any = {};
  try { parsedPrefs = JSON.parse(user.profile?.preferences || "{}"); } catch { /* ignore */ }
  const skills: string[] = JSON.parse(user.profile?.skills || "[]");
  const experience: any[] = parsedPrefs.experience || [];
  const education: any[] = parsedPrefs.education || [];
  const profileName: string = parsedPrefs.name || "";

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Settings</h1>
        <p className="text-slate-600 mt-2">
          Configure your preferences and account.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Subscription Card */}
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>Subscription Plan</CardTitle>
            <CardDescription>
              Manage your current plan and billing details.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 space-y-4">
            <div className="p-4 bg-slate-50 border rounded-lg flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-900">{isPro ? "Pro Plan" : "Free Plan"}</p>
                <p className="font-medium text-sm text-slate-500">
                  {isPro
                    ? `Renews on ${format(user.subscription!.currentPeriodEnd, "MMM do, yyyy")}`
                    : "Basic features included"}
                </p>
              </div>
              {isPro && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                  Active
                </span>
              )}
            </div>
          </CardContent>
          <CardFooter className="pt-4 border-t border-slate-100 flex-col items-start gap-4">
            {isPro ? (
              <ManageSubscriptionButton isPro={true} customerId={user.subscription?.lemonSqueezyCustomerId} />
            ) : (
              <div className="w-full space-y-3">
                <p className="text-sm font-medium text-slate-700 mb-1">Choose a Plan:</p>
                <div className="grid grid-cols-2 gap-3 w-full">
                  <ManageSubscriptionButton
                    isPro={false}
                    interval="weekly"
                    label="Weekly Pass ($4.99)"
                    className="w-full bg-violet-600 hover:bg-violet-700"
                  />
                  <ManageSubscriptionButton
                    isPro={false}
                    interval="monthly"
                    label="Monthly Pro ($12.99)"
                    className="w-full"
                  />
                </div>
              </div>
            )}
            {!isPro && (
              <div className="w-full pt-4 mt-2 border-t border-slate-100">
                <p className="text-sm font-medium text-slate-700 mb-2">Have a Promo Code?</p>
                <RedeemPromoForm />
              </div>
            )}
          </CardFooter>
        </Card>

        {/* Usage Quota Card */}
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>AI Match Quota</CardTitle>
            <CardDescription>
              Your AI matching usage for the current billing cycle.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="font-medium text-slate-700">{user.aiUsageCount} Generated</span>
                <span className="text-slate-500">of {aiLimit} Limit</span>
              </div>
              <Progress value={usagePercentage} className="h-2" />
            </div>
            <p className="text-xs text-slate-500">
              {user.aiUsageResetAt
                ? `Your quota resets on ${format(user.aiUsageResetAt, "MMM do")}.`
                : "Your quota resets automatically on the 1st of every month."}
            </p>
          </CardContent>
          <CardFooter className="pt-4 border-t border-slate-100">
            {!isPro && (
              <p className="text-sm text-slate-500 w-full text-center">Need more? Upgrade to Pro.</p>
            )}
          </CardFooter>
        </Card>

        {/* Application Cap Card */}
        {!isPro && (
          <Card className="flex flex-col">
            <CardHeader>
              <CardTitle>Applications This Month</CardTitle>
              <CardDescription>
                Track your free application slots (resets monthly).
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-medium text-slate-700">{appsUsed} Used</span>
                  <span className="text-slate-500">of {APP_LIMIT} free slots</span>
                </div>
                <Progress
                  value={appsPercent}
                  className={`h-2 ${appsPercent >= 100 ? "[&_div]:bg-red-500" : appsPercent >= 60 ? "[&_div]:bg-amber-500" : ""}`}
                />
              </div>
              {appsUsed >= APP_LIMIT ? (
                <p className="text-xs text-red-600 font-medium">
                  Limit reached. Upgrade to apply to more jobs.
                </p>
              ) : (
                <p className="text-xs text-slate-500">
                  {APP_LIMIT - appsUsed} application slot{APP_LIMIT - appsUsed !== 1 ? 's' : ''} remaining.
                  {user.applicationsResetAt && ` Resets on ${format(user.applicationsResetAt, 'MMM do')}.`}
                </p>
              )}
            </CardContent>
            <CardFooter className="pt-4 border-t border-slate-100">
              <p className="text-sm text-slate-500 w-full text-center">
                Pro plan: <strong>unlimited applications</strong>.
              </p>
            </CardFooter>
          </Card>
        )}

        {/* Job Search Preferences Card */}
        <div className="md:col-span-1">
          <PreferencesForm
            initialMinSalary={parsedPrefs.minSalary}
            initialLocation={parsedPrefs.location}
            initialWorkModel={parsedPrefs.workModel}
            initialMatchThreshold={parsedPrefs.matchThreshold}
            initialNoticePeriod={parsedPrefs.noticePeriod}
            initialSponsorship={parsedPrefs.sponsorship}
            initialPronouns={parsedPrefs.pronouns}
            initialLinkedinUrl={parsedPrefs.linkedinUrl}
          />
        </div>

      </div>
    </div>
  );
}
