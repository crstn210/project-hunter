"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

const onboardingSchema = z.object({
    skills: z.string().min(2, "Skills are required"),
    remoteOnly: z.boolean(),
    minSalary: z.number().min(0, "Salary must be positive"),
    cvText: z.string().min(50, "Please copy and paste your resume text here"),
});

export async function completeOnboardingAction(formData: FormData) {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Unauthorized" };
    }

    const result = onboardingSchema.safeParse({
        skills: formData.get("skills"),
        remoteOnly: formData.get("remoteOnly") === "true",
        minSalary: parseInt(formData.get("minSalary") as string || "0"),
        cvText: formData.get("cvText"),
    });

    if (!result.success) {
        return { success: false, error: result.error.issues[0].message };
    }

    const { skills, remoteOnly, minSalary, cvText } = result.data;

    const preferences = JSON.stringify({
        remoteOnly,
        minSalary,
        locations: [],
        industries: [],
        blacklistedCompanies: [],
    });

    // Split skills string by comma and trim to array of strings
    const skillsArray = skills.split(",").map((s) => s.trim()).filter(Boolean);

    try {
        await prisma.profile.upsert({
            where: { userId: session.user.id },
            update: {
                skills: JSON.stringify(skillsArray),
                preferences,
                cvText,
            },
            create: {
                userId: session.user.id,
                skills: JSON.stringify(skillsArray),
                preferences,
                cvText,
            },
        });

        revalidatePath("/dashboard");
        return { success: true };
    } catch (error) {
        return { success: false, error: "Failed to save profile. Please try again." };
    }
}
