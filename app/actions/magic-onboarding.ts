"use server";

import { signIn } from "@/lib/auth";
import { authLogger } from "@/lib/logger";
import { cvRateLimiter } from "@/lib/ratelimit";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { extractProfileFromCV } from "@/lib/ai/deepseek";

// Both pdf2json and mammoth are in serverExternalPackages (next.config.mjs)
// and lazy-required inside functions — never loaded at module init time.

/** Extract plain text from a PDF buffer using pdf2json (no canvas, no pdfjs-dist) */
export async function validateCvText(parsedText: string): Promise<{ success: false; error: string } | { success: true; error?: never }> {
    const wordCount = parsedText.trim().split(/\s+/).length;

    // Some PDFs extract with spaces between every character, so we check both normal and collapsed text
    const textNoSpaces = parsedText.toLowerCase().replace(/\s+/g, "");

    if (wordCount < 50 && textNoSpaces.length < 200) {
        return { success: false, error: "Document is too short to be a valid resume. Please upload a full CV." };
    }

    // Broadened keyword list to prevent false negatives (includes Spanish/European equivalents)
    const cvKeywords = [
        "experience", "education", "university", "school", "skills", "project",
        "work", "employment", "college", "degree", "bachelor", "master", "phd",
        "certifications", "summary", "objective", "profile", "technologies",
        "experiencia", "educación", "educacion", "habilidades", "proyectos", "perfil"
    ];

    const lowerText = parsedText.toLowerCase();
    const hasKeywords = cvKeywords.some(kw => lowerText.includes(kw) || textNoSpaces.includes(kw.replace(/\s+/g, "")));

    if (!hasKeywords) {
        return { success: false, error: "Unable to detect common resume sections (Experience, Education, etc.). Please upload a standard CV." };
    }

    return { success: true };
}

async function extractTextFromPdf(buffer: Buffer): Promise<string> {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const PDFParser = require("pdf2json");
    return new Promise<string>((resolve, reject) => {
        const parser = new PDFParser(null, true);
        parser.on("pdfParser_dataReady", (pdfData: any) => {
            try {
                let text = pdfData.Pages
                    ?.flatMap((page: any) => page.Texts || [])
                    .map((t: any) => decodeURIComponent(t.R?.[0]?.T || ""))
                    .join(" ") || "";

                // Fix for PDFs that extract text with single spaces between letters
                text = text.replace(/([a-zA-ZáéíóúÁÉÍÓÚñÑ0-9]) (?=[a-zA-ZáéíóúÁÉÍÓÚñÑ0-9])/g, "$1");

                resolve(text);
            } catch (err) {
                reject(err);
            }
        });
        parser.on("pdfParser_dataError", (errMsg: any) => reject(new Error(String(errMsg))));
        parser.parseBuffer(buffer);
    });
}

/** Extract plain text from a DOCX buffer using mammoth */
async function extractTextFromDocx(buffer: Buffer): Promise<string> {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mammoth = require("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return result.value || "";
}

export type ProcessCvResult =
    | { success: false; error: string }
    | { success: true; email: string; cvText: string; profileJson: string; error?: never };

export async function processCvAction(formData: FormData): Promise<ProcessCvResult> {
    try {
        const file = formData.get("cv") as File | null;
        const turnstileToken = formData.get("turnstileToken") as string | null;

        if (!file) return { success: false, error: "No CV file provided." };
        if (file.size > 5 * 1024 * 1024) return { success: false, error: "File exceeds 5MB size limit." };

        const fileName = file.name.toLowerCase();
        const isPdf = fileName.endsWith(".pdf") || file.type === "application/pdf";
        const isDocx = fileName.endsWith(".docx") || fileName.endsWith(".doc") ||
            file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

        if (!isPdf && !isDocx) {
            return { success: false, error: "Please upload a PDF or Word document (.pdf, .docx)." };
        }

        // 1. Turnstile (soft check — rate limiter below is the real gate)
        if (process.env.NODE_ENV === "production" && process.env.TURNSTILE_SECRET_KEY && turnstileToken) {
            try {
                const verifyRes = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
                    method: "POST",
                    headers: { "Content-Type": "application/x-www-form-urlencoded" },
                    body: `secret=${process.env.TURNSTILE_SECRET_KEY}&response=${turnstileToken}`,
                });
                const verifyData = await verifyRes.json();
                if (!verifyData.success) {
                    authLogger.warn({ verifyData }, "Turnstile soft-fail (proceeding)");
                }
            } catch (e) {
                authLogger.warn({ error: e }, "Turnstile check errored, continuing");
            }
        }

        // 2. Rate limit
        const headersList = await headers();
        const ip = headersList.get("x-forwarded-for") || "unknown";
        const { success: rateLimitSuccess } = await cvRateLimiter.limit(ip);
        if (!rateLimitSuccess) {
            return { success: false, error: "Too many requests. Please try again later." };
        }

        // 3. Extract raw text from PDF or DOCX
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
            return { success: false, error: "The document appears to be empty or image-only. Please use a text-based CV." };
        }

        const textValidation = await validateCvText(parsedText);
        if (!textValidation.success) {
            return textValidation;
        }

        // 4. Extract email & profile — DeepSeek is primary (reads the raw text intelligently),
        //    regex is the fallback for when DeepSeek doesn't find one.
        let extractedProfile = { email: "", name: "", skills: [] as string[], industry: "", seniority: "", experience: [] as any[], education: [] as any[] };
        try {
            extractedProfile = await extractProfileFromCV(parsedText.substring(0, 10000));
        } catch (error) {
            authLogger.error({ error }, "DeepSeek profile extraction failed, using empty defaults");
        }

        // Regex fallback — only used if DeepSeek didn't return an email
        let cleanEmail = extractedProfile.email?.toLowerCase().trim() || "";
        if (!cleanEmail) {
            const emailRegex = /([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})/gi;
            const matches = parsedText.match(emailRegex);
            const regexEmail = matches?.[0]?.toLowerCase() || "";
            const suspiciousDomains = ["sentry.io", "github.com", "cloudflare.com", "vercel.com", "example.com"];
            cleanEmail = suspiciousDomains.some(d => regexEmail.includes(d)) ? "" : regexEmail;
        }

        // Always return success with the extracted profile payload in memory (No DB saving yet)
        return { success: true, email: cleanEmail, cvText: parsedText, profileJson: JSON.stringify(extractedProfile) };


    } catch (error: any) {
        authLogger.error({ error: error?.message || String(error) }, "Unexpected error in processCvAction");
        return { success: false, error: "An unexpected error occurred. Please try again." };
    }
}

export async function sendMagicLinkAction(email: string, cvText?: string, profileStr?: string) {
    try {
        const cleanEmail = email.toLowerCase().trim();
        // If cvText is provided, save the parsed profile into the DB associated with the confirmed email
        if (cvText && cleanEmail) {
            try {
                const user = await prisma.user.upsert({
                    where: { email: cleanEmail },
                    update: {},
                    create: { email: cleanEmail },
                });

                let profile;
                if (profileStr) {
                    profile = JSON.parse(profileStr);
                } else {
                    profile = await extractProfileFromCV(cvText.substring(0, 10000));
                }

                const existingProfile = await prisma.profile.findUnique({ where: { userId: user.id } });
                let prefsObj: any = {
                    remoteOnly: false, minSalary: 0, locations: [], industries: [],
                    blacklistedCompanies: [], preferredKeywords: [], rejectedKeywords: []
                };
                if (existingProfile?.preferences) {
                    try { prefsObj = JSON.parse(existingProfile.preferences as string); } catch { }
                }

                const updatedPrefs = JSON.stringify({
                    ...prefsObj,
                    industry: profile.industry || prefsObj.industry || "",
                    seniority: profile.seniority || prefsObj.seniority || "",
                    experience: profile.experience || [],
                    education: profile.education || [],
                    name: profile.name || "",
                });

                await prisma.profile.upsert({
                    where: { userId: user.id },
                    update: { cvText, cvJson: JSON.stringify(profile), skills: JSON.stringify(profile.skills), preferences: updatedPrefs },
                    create: { userId: user.id, cvText, cvJson: JSON.stringify(profile), skills: JSON.stringify(profile.skills), preferences: updatedPrefs },
                });
            } catch (e) {
                authLogger.warn({ error: e }, "Late profile save failed, continuing with magic link");
            }
        }

        await signIn("resend", { email: cleanEmail, redirect: false, redirectTo: "/dashboard" });
        return { success: true };
    } catch (error: any) {
        if (error?.message?.includes("NEXT_REDIRECT") || error?.digest?.includes("NEXT_REDIRECT")) {
            return { success: true };
        }
        authLogger.error({ error }, "Failed to dispatch Magic Link");
        return { success: false, error: "Failed to send magic link." };
    }
}
