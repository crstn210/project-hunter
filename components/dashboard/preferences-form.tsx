"use client";

import { useState } from "react";
import { updatePreferencesAction } from "@/app/actions/preferences";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Settings2, ShieldAlert } from "lucide-react";

interface PreferencesFormProps {
    initialMinSalary?: number;
    initialLocation?: string;
    initialWorkModel?: string;
    initialMatchThreshold?: number;
    initialNoticePeriod?: string;
    initialSponsorship?: string;
    initialPronouns?: string;
    initialLinkedinUrl?: string;
}

export function PreferencesForm({ 
    initialMinSalary, 
    initialLocation, 
    initialWorkModel,
    initialMatchThreshold,
    initialNoticePeriod,
    initialSponsorship,
    initialPronouns,
    initialLinkedinUrl
}: PreferencesFormProps) {
    const [loading, setLoading] = useState(false);
    const [threshold, setThreshold] = useState(initialMatchThreshold || 80);

    async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setLoading(true);

        const formData = new FormData(e.currentTarget);
        const result = await updatePreferencesAction(formData);

        if (!result.success) {
            toast.error(result.error || "Failed to save preferences");
        } else {
            toast.success("Preferences updated successfully");
        }

        setLoading(false);
    }

    return (
        <form onSubmit={onSubmit} className="space-y-6">
            <Card className="flex flex-col h-full">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Settings2 className="w-5 h-5 text-blue-500" />
                        Job Constraints (The Sniper Model)
                    </CardTitle>
                    <CardDescription>
                        Set your strict constraints so our AI only matches you with highly relevant jobs.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6 flex-1">
                    <div className="space-y-2">
                        <div className="flex justify-between">
                            <Label htmlFor="matchThreshold">Match Strictness Threshold: {threshold}%</Label>
                        </div>
                        <input 
                            type="range" 
                            id="matchThreshold" 
                            name="matchThreshold" 
                            min="50" 
                            max="100" 
                            value={threshold} 
                            onChange={(e) => setThreshold(Number(e.target.value))}
                            className="w-full"
                        />
                        <p className="text-xs text-slate-500">
                            Only jobs scoring above {threshold}% will appear in your matched list.
                        </p>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="minSalary">Minimum Baseline Salary ($)</Label>
                        <Input
                            id="minSalary"
                            name="minSalary"
                            type="number"
                            placeholder="e.g. 100000"
                            defaultValue={initialMinSalary || ""}
                            className="bg-slate-50"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="location">Your Location</Label>
                        <Input
                            id="location"
                            name="location"
                            type="text"
                            placeholder="e.g. New York, NY or European Union"
                            defaultValue={initialLocation || ""}
                            className="bg-slate-50"
                        />
                        <p className="text-xs text-slate-500">
                            Strictly filters out jobs with incompatible geographic restrictions.
                        </p>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="workModel">Preferred Work Model</Label>
                        <select
                            id="workModel"
                            name="workModel"
                            defaultValue={initialWorkModel || "remote"}
                            className="flex h-10 w-full items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm ring-offset-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-950 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <option value="remote">Remote Only</option>
                            <option value="hybrid">Hybrid</option>
                            <option value="onsite">On-site</option>
                            <option value="any">Any (No Preference)</option>
                        </select>
                    </div>
                </CardContent>
            </Card>

            <Card className="flex flex-col h-full">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <ShieldAlert className="w-5 h-5 text-indigo-500" />
                        ATS Auto-Apply Defaults
                    </CardTitle>
                    <CardDescription>
                        We use these answers to automatically fill out annoying screening questions. Completely optional.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6 flex-1">
                    <div className="space-y-2">
                        <Label htmlFor="noticePeriod">Notice Period / Availability</Label>
                        <Input
                            id="noticePeriod"
                            name="noticePeriod"
                            type="text"
                            placeholder="e.g. 2 weeks, Immediately"
                            defaultValue={initialNoticePeriod || ""}
                            className="bg-slate-50"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="sponsorship">Do you require visa sponsorship?</Label>
                        <select
                            id="sponsorship"
                            name="sponsorship"
                            defaultValue={initialSponsorship || ""}
                            className="flex h-10 w-full items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm ring-offset-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-950 focus:ring-offset-2"
                        >
                            <option value="">Select...</option>
                            <option value="no">No, I am authorized to work</option>
                            <option value="yes">Yes, I require sponsorship</option>
                        </select>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="pronouns">Preferred Pronouns</Label>
                        <Input
                            id="pronouns"
                            name="pronouns"
                            type="text"
                            placeholder="e.g. He/Him, She/Her, They/Them"
                            defaultValue={initialPronouns || ""}
                            className="bg-slate-50"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="linkedinUrl">LinkedIn URL</Label>
                        <Input
                            id="linkedinUrl"
                            name="linkedinUrl"
                            type="url"
                            placeholder="https://linkedin.com/in/username"
                            defaultValue={initialLinkedinUrl || ""}
                            className="bg-slate-50"
                        />
                    </div>
                </CardContent>
                <CardFooter className="pt-4 border-t border-slate-100 mt-auto">
                    <Button type="submit" className="w-full" disabled={loading}>
                        {loading ? "Saving..." : "Save Preferences"}
                    </Button>
                </CardFooter>
            </Card>
        </form>
    );
}
