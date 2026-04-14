import { NextRequest, NextResponse } from "next/server";
import { verifySignatureAppRouter } from "@upstash/qstash/dist/nextjs";
import { qstash } from "@/lib/queue";
import { prisma } from "@/lib/prisma";
import { scrapeLogger } from "@/lib/logger";
import { scrapeAndFilterRemotiveJobs } from "@/lib/scraping/remotive";
import { scrapeAndFilterRemoteOkJobs } from "@/lib/scraping/remoteok";
import { scrapeAndFilterYCombinatorJobs } from "@/lib/scraping/ycombinator";
import { scrapeAndFilterStackOverflowJobs } from "@/lib/scraping/stackoverflow";
import { scrapeAndFilterWeWorkRemotelyJobs } from "@/lib/scraping/weworkremotely";
import { scrapeAndFilterAngelListJobs } from "@/lib/scraping/angellist";
import { scrapeAndFilterJSearchJobs } from "@/lib/scraping/jsearch";
import { notifyPipelineError, notifyScrapingComplete } from "@/lib/notifications/discord";

const handler = async (req: NextRequest) => {
    scrapeLogger.info("Starting background scrape via QStash");

    const users = await prisma.user.findMany({
        include: { profile: true },
    });

    // For V1, we filter globally for all users with profiles
    for (const user of users) {
        if (!user.profile) continue;

        const candidateProfile = {
            preferences: JSON.parse(user.profile.preferences || "{}"),
        };

        const scrapers = [
            { name: "Remotive", fn: () => scrapeAndFilterRemotiveJobs(user.id, candidateProfile.preferences) },
            { name: "RemoteOK", fn: () => scrapeAndFilterRemoteOkJobs(user.id, candidateProfile.preferences) },
            { name: "Y‑Combinator", fn: () => scrapeAndFilterYCombinatorJobs(user.id, candidateProfile.preferences) },
            { name: "Stack Overflow", fn: () => scrapeAndFilterStackOverflowJobs(user.id, candidateProfile.preferences) },
            { name: "WeWorkRemotely", fn: () => scrapeAndFilterWeWorkRemotelyJobs(user.id, candidateProfile.preferences) },
            { name: "AngelList", fn: () => scrapeAndFilterAngelListJobs(user.id, candidateProfile.preferences) },
            { name: "LinkedIn", fn: () => scrapeAndFilterJSearchJobs(user.id, candidateProfile.preferences, `${candidateProfile.preferences.preferredKeywords?.[0] || 'Software'} LinkedIn`, 'LinkedIn') },
            { name: "Glassdoor", fn: () => scrapeAndFilterJSearchJobs(user.id, candidateProfile.preferences, `${candidateProfile.preferences.preferredKeywords?.[0] || 'Software'} Glassdoor`, 'Glassdoor') },
        ];

        for (const scraper of scrapers) {
            try {
                const result = await scraper.fn();
                if (result.saved > 0) {
                    await notifyScrapingComplete(scraper.name, result.saved, result.filtered, result.total);
                }
            } catch (error) {
                scrapeLogger.error({ error, source: scraper.name }, "Scraper failed");
                await notifyPipelineError(`Scraper ${scraper.name} failed`, { error: String(error) });
            }
        }

        // Now publish match tasks for this user's newly PENDING jobs
        const pendingJobs = await prisma.job.findMany({
            where: {
                userId: user.id,
                status: "PENDING",
                matchAnalysis: null,
            },
            take: 50,
        });

        for (const job of pendingJobs) {
            await qstash.publishJSON({
                url: `${process.env.NEXT_PUBLIC_APP_URL}/api/queue/match`,
                body: { jobId: job.id, userId: user.id },
            });
        }
    }

    return NextResponse.json({ success: true });
};

// We disable signature verification strictly in localhost
export const POST = process.env.NODE_ENV === "development"
    ? handler
    : verifySignatureAppRouter(handler, {
        currentSigningKey: process.env.QSTASH_CURRENT_SIGNING_KEY || "mock_current_key",
        nextSigningKey: process.env.QSTASH_NEXT_SIGNING_KEY || "mock_next_key"
    });
