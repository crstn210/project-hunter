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
import { CvUploadPanel } from "@/components/dashboard/cv-upload-panel";
import { CvBoostPanel } from "@/components/dashboard/cv-boost-panel";
import { PreferencesForm } from "@/components/dashboard/preferences-form";

async function getProfileData(userId: string) {
    const dbUser = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            profile: true,
            subscription: true,
        },
    });
    return dbUser;
}

export default async function ProfilePage() {
    const session = await auth();
    if (!session?.user?.id) redirect("/auth/login");

    const user = await getProfileData(session.user.id);
    if (!user) redirect("/auth/login");

    const isPro = user.subscription?.status === "active";

    let parsedPrefs: any = {};
    let skills: string[] = [];
    let experience: any[] = [];
    let education: any[] = [];
    let profileName = "";

    if (user.profile) {
        try {
            if (user.profile.preferences) {
                parsedPrefs = JSON.parse(user.profile.preferences);
            }
            profileName = parsedPrefs.name || "";
            if (user.profile.cvJson) {
                const parsedJson = JSON.parse(user.profile.cvJson);
                skills = parsedJson.skills || [];
                experience = parsedJson.experience || [];
                education = parsedJson.education || [];
                if (!profileName && parsedJson.personalInfo?.name) {
                    profileName = parsedJson.personalInfo.name;
                }
            }
        } catch (e) {
            console.error("Failed to parse profile JSON", e);
        }
    }

    return (
        <div className="space-y-8 max-w-4xl mx-auto">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground">Your Agent Profile</h1>
                <p className="text-slate-600 mt-2 text-sm max-w-xl">
                    This is exactly what the AI agent sees when hunting and evaluating jobs for you. Update your CV below to refresh these data points.
                </p>
            </div>

            <div className="grid gap-6">
                <Card>
                    <CardHeader className="border-b bg-muted/50">
                        <CardTitle className="flex items-center gap-2">
                            <span>📤</span> Update Resume
                        </CardTitle>
                        <CardDescription>
                            Upload a new CV to automatically extract your skills, experience, and education.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-6">
                        <CvUploadPanel />
                    </CardContent>
                </Card>

                {/* CV Profile Card — shows extracted data so user can verify */}
                {user.profile ? (
                    <Card>
                        <CardHeader className="border-b bg-muted/50">
                            <CardTitle className="flex items-center gap-2">
                                <span>📄</span> Professional Data
                            </CardTitle>
                            <CardDescription>
                                Extracted from your uploaded resume.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6 pt-6">
                            {/* Identity */}
                            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                                {profileName && (
                                    <div>
                                        <span className="text-muted-foreground block text-xs uppercase tracking-wider mb-1">Name</span>
                                        <span className="font-semibold text-foreground">{profileName}</span>
                                    </div>
                                )}
                                <div>
                                    <span className="text-muted-foreground block text-xs uppercase tracking-wider mb-1">Email tied to profile</span>
                                    <span className="font-medium text-foreground">{user.email}</span>
                                </div>
                                {parsedPrefs.industry && (
                                    <div>
                                        <span className="text-muted-foreground block text-xs uppercase tracking-wider mb-1">Industry</span>
                                        <span className="font-medium text-foreground">{parsedPrefs.industry}</span>
                                    </div>
                                )}
                                {parsedPrefs.seniority && (
                                    <div>
                                        <span className="text-muted-foreground block text-xs uppercase tracking-wider mb-1">Seniority</span>
                                        <span className="font-medium text-foreground">{parsedPrefs.seniority}</span>
                                    </div>
                                )}
                            </div>

                            <div className="w-full h-px bg-border" />

                            {/* Skills */}
                            {skills.length > 0 && (
                                <div>
                                    <p className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500" /> Technical Skills
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        {skills.map((s: string) => (
                                            <span key={s} className="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-md text-xs font-semibold border border-blue-100/50 shadow-sm">{s}</span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Work History */}
                            {experience.length > 0 && (
                                <div className="pt-2">
                                    <p className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-violet-500" /> Work History
                                    </p>
                                    <div className="space-y-6 pl-3 border-l-2 border-border relative">
                                        {experience.map((exp: any, i: number) => (
                                            <div key={i} className="relative">
                                                <div className="absolute -left-[17px] top-1.5 w-3 h-3 rounded-full bg-white border-2 border-violet-300" />
                                                <div>
                                                    <p className="font-bold text-foreground text-[15px]">{exp.title}</p>
                                                    <p className="text-blue-600 text-sm font-medium mt-0.5">{exp.company}</p>
                                                    <p className="text-muted-foreground text-xs font-medium uppercase tracking-wider mt-1 mb-2">{exp.start} – {exp.end}</p>
                                                    {exp.summary && <p className="text-slate-600 text-sm leading-relaxed">{exp.summary}</p>}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Education */}
                            {education.length > 0 && (
                                <div className="pt-2">
                                    <p className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Education
                                    </p>
                                    <div className="space-y-4 pl-3 border-l-2 border-border relative">
                                        {education.map((edu: any, i: number) => (
                                            <div key={i} className="relative">
                                                <div className="absolute -left-[17px] top-1.5 w-3 h-3 rounded-full bg-white border-2 border-amber-300" />
                                                <div>
                                                    <p className="text-sm font-bold text-foreground">{edu.degree}</p>
                                                    <p className="text-slate-600 text-sm mt-0.5">{edu.institution}{edu.year && ` • ${edu.year}`}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {skills.length === 0 && experience.length === 0 && (
                                <div className="p-8 text-center rounded-xl bg-muted/50 border-dashed border-border">
                                    <p className="text-sm text-slate-600 font-medium">No profile data yet</p>
                                    <p className="text-xs text-muted-foreground mt-1 mb-4">Please upload your CV above to extract your experience.</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                ) : (
                    <Card>
                        <CardHeader className="border-b bg-muted/50">
                            <CardTitle className="flex items-center gap-2">
                                <span>📄</span> Professional Data
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-8 text-center">
                            <p className="text-sm text-slate-600 font-medium">No profile data yet</p>
                            <p className="text-xs text-muted-foreground mt-1 mb-4">Please upload your CV above to extract your experience.</p>
                        </CardContent>
                    </Card>
                )}

                {/* Job Preferences UI */}
                <div className="grid md:grid-cols-2 gap-6">
                    <PreferencesForm
                        initialMinSalary={parsedPrefs.minSalary}
                        initialLocation={parsedPrefs.location}
                        initialWorkModel={parsedPrefs.workModel || (parsedPrefs.remoteOnly ? "remote" : "any")}
                        initialMatchThreshold={parsedPrefs.matchThreshold || 70}
                        initialNoticePeriod={parsedPrefs.noticePeriod}
                        initialSponsorship={parsedPrefs.sponsorship}
                        initialPronouns={parsedPrefs.pronouns}
                        initialLinkedinUrl={parsedPrefs.linkedinUrl}
                    />
                </div>

                {/* CV Boost Card */}
                <Card className="overflow-hidden shadow-sm border-violet-100">
                    <CardHeader className="bg-gradient-to-r from-violet-50 to-indigo-50/30 border-b border-violet-100/50">
                        <CardTitle className="flex items-center gap-2 text-violet-900">
                            <span className="text-xl">✨</span> Resume Optimizer
                        </CardTitle>
                        <CardDescription className="text-violet-700/80">
                            Use our AI Engine to rewrite your CV with stronger language, quantified results, and perfect ATS keyword matching so you pass the screeners.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-6">
                        <CvBoostPanel
                            isPro={isPro}
                            hasCv={Boolean(user.profile?.cvText)}
                        />
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
