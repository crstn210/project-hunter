import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { scrapeLogger } from "@/lib/logger";
import { scrapeAndFilterRemotiveJobs } from "@/lib/scraping/remotive";
import { scrapeAndFilterRemoteOkJobs } from "@/lib/scraping/remoteok";
import { scrapeAndFilterYCombinatorJobs } from "@/lib/scraping/ycombinator";
import { scrapeAndFilterJSearchJobs } from "@/lib/scraping/jsearch";
import { evaluateJobMatch } from "@/lib/ai/deepseek";

import { manualScrapeRateLimiter } from "@/lib/ratelimit";

export const maxDuration = 300; // 5 minutes

export async function POST(req: NextRequest) {
    const session = await auth();
    if (!session?.user?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    const rateLimit = await manualScrapeRateLimiter.limit(userId);
    if (!rateLimit.success) {
        return NextResponse.json(
            { error: "Manual scan limit reached. You can only run this once every 24 hours to conserve background tokens." },
            { status: 429 }
        );
    }

    try {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            include: { profile: true },
        });

        if (!user?.profile) {
            return NextResponse.json({ error: "No profile found" }, { status: 400 });
        }

        const candidateProfile = {
            preferences: JSON.parse(user.profile.preferences || "{}"),
            skills: JSON.parse(user.profile.skills || "[]"),
            cvText: user.profile.cvText || "",
        };

        scrapeLogger.info({ userId }, "Starting manual profile scrape");

        // Run a couple fast scrapers synchronously for testing
        const scrapers = [
            { name: "Remotive", fn: () => scrapeAndFilterRemotiveJobs(userId, candidateProfile.preferences) },
            { name: "RemoteOK", fn: () => scrapeAndFilterRemoteOkJobs(userId, candidateProfile.preferences) },
            { name: "Y-Combinator", fn: () => scrapeAndFilterYCombinatorJobs(userId, candidateProfile.preferences) },
            { name: "LinkedIn", fn: () => scrapeAndFilterJSearchJobs(userId, candidateProfile.preferences, `${candidateProfile.preferences.preferredKeywords?.[0] || 'Software'} LinkedIn`, 'LinkedIn') },
            { name: "Glassdoor", fn: () => scrapeAndFilterJSearchJobs(userId, candidateProfile.preferences, `${candidateProfile.preferences.preferredKeywords?.[0] || 'Software'} Glassdoor`, 'Glassdoor') },
        ];

        const settledResults = await Promise.allSettled(
            scrapers.map(scraper => scraper.fn().then(res => ({ name: scraper.name, ...res })))
        );

        const results = settledResults.map((outcome, index) => {
            if (outcome.status === "fulfilled") {
                return outcome.value;
            } else {
                const scraperName = scrapers[index].name;
                scrapeLogger.error({ error: outcome.reason?.message, source: scraperName }, "Scraper failed");
                return { name: scraperName, error: outcome.reason?.message || "Unknown error" };
            }
        });

        // Now run matching on pending jobs
        const pendingJobs = await prisma.job.findMany({
            where: {
                userId,
                status: "PENDING",
                matchAnalysis: null,
            },
            take: 10,
        });

        scrapeLogger.info({ count: pendingJobs.length }, "Starting match analysis on pending jobs");

        let matched = 0;
        for (const job of pendingJobs) {
            try {
                const analysis = await evaluateJobMatch(job.description || "", candidateProfile);

                await prisma.matchAnalysis.create({
                    data: {
                        jobId: job.id,
                        score: analysis.score,
                        reasoning: analysis.reasoning,
                        missingSkills: analysis.missingSkills.length > 0 ? JSON.stringify(analysis.missingSkills) : "[]",
                    },
                });

                await prisma.job.update({
                    where: { id: job.id },
                    data: { status: "MATCHED" },
                });

                if (analysis.score >= 80) matched++;
            } catch (e) {
                scrapeLogger.error({ jobId: job.id, error: String(e) }, "Failed to match job");
            }
        }

        return NextResponse.json({
            success: true,
            message: "Manual scrape and match complete",
            scrapeResults: results,
            jobsMatched: matched,
            jobsAnalyzed: pendingJobs.length,
        });
    } catch (error: any) {
        scrapeLogger.error({ error }, "Manual scrape endpoint failed");
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
