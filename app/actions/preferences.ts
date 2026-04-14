"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function updatePreferencesAction(formData: FormData) {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Not authenticated" };
    }

    const minSalary = formData.get("minSalary")?.toString() || "";
    const location = formData.get("location")?.toString() || "";
    const workModel = formData.get("workModel")?.toString() || "remote"; // remote, hybrid, onsite
    const matchThreshold = formData.get("matchThreshold")?.toString() || "80";

    const noticePeriod = formData.get("noticePeriod")?.toString() || "";
    const sponsorship = formData.get("sponsorship")?.toString() || "";
    const pronouns = formData.get("pronouns")?.toString() || "";
    const linkedinUrl = formData.get("linkedinUrl")?.toString() || "";

    try {
        const profile = await prisma.profile.findUnique({
            where: { userId: session.user.id },
        });

        if (!profile) {
            return { success: false, error: "Profile not found" };
        }

        let preferences: any = {};
        try {
            preferences = JSON.parse(profile.preferences || "{}");
        } catch (e) {
            // Ignore parse errors, start fresh
        }

        // Update preferences
        if (minSalary) preferences.minSalary = parseInt(minSalary, 10);
        if (location) preferences.location = location;
        if (workModel) preferences.workModel = workModel;
        if (matchThreshold) preferences.matchThreshold = parseInt(matchThreshold, 10);
        
        // ATS defaults
        if (noticePeriod !== undefined) preferences.noticePeriod = noticePeriod;
        if (sponsorship !== undefined) preferences.sponsorship = sponsorship;
        if (pronouns !== undefined) preferences.pronouns = pronouns;
        if (linkedinUrl !== undefined) preferences.linkedinUrl = linkedinUrl;

        // Backwards compatibility for exact remote match requests
        preferences.remoteOnly = workModel === "remote";

        await prisma.profile.update({
            where: { id: profile.id },
            data: {
                preferences: JSON.stringify(preferences),
            },
        });

        revalidatePath("/dashboard/settings");
        return { success: true };
    } catch (error: any) {
        console.error("Failed to update preferences:", error);
        return { success: false, error: "Failed to save preferences" };
    }
}
