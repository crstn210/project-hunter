"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { authLogger } from "@/lib/logger";
import { extractProfileFromCV } from "@/lib/ai/deepseek";
import { revalidatePath } from "next/cache";
import { cvRateLimiter } from "@/lib/ratelimit";
import { headers } from "next/headers";

async function extractTextFromPdf(buffer: Buffer): Promise<string> {
    const PDFParser = require("pdf2json");
    return new Promise<string>((resolve, reject) => {
        const parser = new PDFParser(null, true);
        parser.on("pdfParser_dataReady", (pdfData: any) => {
            try {
                const text = pdfData.Pages
                    ?.flatMap((page: any) => page.Texts || [])
                    .map((t: any) => decodeURIComponent(t.R?.[0]?.T || ""))
                    .join(" ") || "";
                resolve(text);
            } catch (err) {
                reject(err);
            }
        });
        parser.on("pdfParser_dataError", (errMsg: any) => reject(new Error(String(errMsg))));
        parser.parseBuffer(buffer);
    });
}

async function extractTextFromDocx(buffer: Buffer): Promise<string> {
    const mammoth = require("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return result.value || "";
}

export async function updateProfileCvAction(formData: FormData) {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Unauthorized" };
    }

    const file = formData.get("cv") as File | null;
    if (!file) return { success: false, error: "No CV file provided." };
    if (file.size > 5 * 1024 * 1024) return { success: false, error: "File exceeds 5MB size limit." };

    const fileName = file.name.toLowerCase();
    const isPdf = fileName.endsWith(".pdf") || file.type === "application/pdf";
    const isDocx = fileName.endsWith(".docx") || fileName.endsWith(".doc") ||
        file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    if (!isPdf && !isDocx) {
        return { success: false, error: "Please upload a PDF or Word document (.pdf, .docx)." };
    }

    const headersList = await headers();
    const ip = headersList.get("x-forwarded-for") || "unknown";
    const { success: rateLimitSuccess } = await cvRateLimiter.limit(ip);
    if (!rateLimitSuccess) {
        return { success: false, error: "Too many requests. Please try again later." };
    }

    let parsedText = "";
    try {
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        parsedText = isPdf
            ? await extractTextFromPdf(buffer)
            : await extractTextFromDocx(buffer);
    } catch (e: any) {
        authLogger.error({ error: e?.message || String(e) }, "Failed to extract CV text");
        return { success: false, error: "Unable to read the file. Please try a different format." };
    }

    if (!parsedText.trim()) {
        return { success: false, error: "The document appears to be empty or image-only." };
    }

    let extractedProfile = { email: "", name: "", skills: [] as string[], industry: "", seniority: "", experience: [] as any[], education: [] as any[] };
    try {
        extractedProfile = await extractProfileFromCV(parsedText.substring(0, 10000));
    } catch (error) {
        authLogger.error({ error }, "DeepSeek profile extraction failed, using empty defaults");
    }

    const existingProfile = await prisma.profile.findUnique({ where: { userId: session.user.id } });

    let preferencesObj: any = {
        remoteOnly: false, minSalary: 0, locations: [], industries: [], blacklistedCompanies: [], preferredKeywords: [], rejectedKeywords: []
    };
    if (existingProfile?.preferences) {
        try { preferencesObj = JSON.parse(existingProfile.preferences as string); } catch (e) { }
    }

    // Merge new extracted stats into preferences
    const updatedPreferences = JSON.stringify({
        ...preferencesObj,
        industries: extractedProfile.industry ? [extractedProfile.industry] : preferencesObj.industries || [],
        preferredKeywords: extractedProfile.seniority ? [extractedProfile.seniority] : preferencesObj.preferredKeywords || [],
        experience: extractedProfile.experience || [],
        education: extractedProfile.education || [],
        name: extractedProfile.name || "",
    });

    await prisma.profile.upsert({
        where: { userId: session.user.id },
        update: { cvText: parsedText, cvJson: JSON.stringify(extractedProfile), skills: JSON.stringify(extractedProfile.skills), preferences: updatedPreferences },
        create: { userId: session.user.id, cvText: parsedText, cvJson: JSON.stringify(extractedProfile), skills: JSON.stringify(extractedProfile.skills), preferences: updatedPreferences },
    });

    revalidatePath("/dashboard/profile");
    revalidatePath("/dashboard");
    return { success: true };
}
