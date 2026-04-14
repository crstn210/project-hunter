"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { authLogger } from "@/lib/logger";

export async function boostCvAction() {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Not authenticated." };
    }

    // 1. Validate the user is on a Pro plan
    const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        include: { subscription: true, profile: true },
    });

    if (!user) {
        return { success: false, error: "User not found." };
    }

    const isPro = user.subscription?.status === "active";
    if (!isPro) {
        return { success: false, error: "This feature requires a Pro subscription." };
    }

    if (!user.profile?.cvText) {
        return { success: false, error: "No CV found in your profile. Please upload one first." };
    }

    // 2. Send to Gemini for optimization
    try {
        const { GoogleGenerativeAI } = await import("@google/generative-ai");
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

        const model = genAI.getGenerativeModel({
            model: process.env.GEMINI_MODEL_GENERATION || "gemini-1.5-pro",
            generationConfig: {
                temperature: 0.4,
                maxOutputTokens: 4096,
            },
        });

        const prompt = `You are an expert career coach and technical resume writer with 15 years of experience helping software engineers, designers, and business professionals land their dream role.

Your task is to rewrite the following resume/CV to maximize its effectiveness for Applicant Tracking Systems (ATS) and impress hiring managers. Apply these strict improvements:

1. **Action Verbs**: Start every bullet point with a strong, varied action verb (e.g., "Engineered", "Spearheaded", "Architected", "Accelerated", "Launched").
2. **Quantify Achievements**: Add specific metrics wherever possible based on the text. **CRITICAL: NEVER invent or hallucinate numbers or metrics if they are not in the original text.** If a metric could be added, use a placeholder like "[X]%" or "$[Y]" for the user to fill in themselves.
3. **Eliminate Passive Voice**: Convert all passive voice to active.
4. **Remove Filler Words**: Remove weak language like "responsible for", "helped with", "was involved in".
5. **ATS Optimization**: Ensure all key technical skills, tools, and frameworks mentioned in the original are preserved and highlighted.
6. **Professional Summary**: Add or strengthen the opening summary to be a powerful, 2-3 sentence hook.

Return ONLY the improved CV text, no commentary, no markdown headers about what you changed. Preserve the original structure (sections like Experience, Education, Skills).

ORIGINAL CV:
${user.profile.cvText}`;

        const result = await model.generateContent(prompt);
        const optimizedCv = result.response.text().trim();

        // 3. Save the optimized CV back to the profile
        await prisma.profile.update({
            where: { userId: user.id },
            data: { cvText: optimizedCv },
        });

        authLogger.info({ userId: user.id }, "CV Boosted successfully");
        return { success: true, optimizedCv };
    } catch (error) {
        authLogger.error({ error }, "CV Boost failed");
        return { success: false, error: "AI optimization failed. Please try again." };
    }
}
