import { NextRequest, NextResponse } from "next/server";
import { verifySignatureAppRouter } from "@upstash/qstash/dist/nextjs";
import { prisma } from "@/lib/prisma";
import { evaluateJobMatch, generateCoverLetter, generateColdEmail } from "@/lib/ai/deepseek";
import { aiLogger } from "@/lib/logger";
import { sendMatchNotificationEmail } from "@/lib/notifications/email";

const MATCH_THRESHOLD = 80;

const handler = async (req: NextRequest) => {
    const body = await req.json();
    const { jobId, userId } = body;

    if (!jobId || !userId) {
        return NextResponse.json({ error: "Missing jobId or userId" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { profile: true, subscription: true },
    });

    const job = await prisma.job.findUnique({
        where: { id: jobId },
    });

    if (!user || !user.profile || !job) {
        return NextResponse.json({ error: "Invalid data" }, { status: 400 });
    }

    // Check Usage Limits
    const isPro = user.subscription?.status === "active";
    const aiLimit = isPro ? 1000 : 3;

    if (user.aiUsageCount >= aiLimit) {
        aiLogger.warn({ userId, jobId }, "Skipped matching: User AI usage limit reached");
        return NextResponse.json({ success: false, message: "Limit reached", error: "LIMIT_REACHED" });
    }

    // Ensure job is still pending
    if (job.status !== "PENDING") {
        return NextResponse.json({ success: true, message: "Job already processed" });
    }

    try {
        const candidateProfile = {
            cvText: user.profile.cvText || "",
            skills: JSON.parse(user.profile.skills || "[]"),
            preferences: JSON.parse(user.profile.preferences || "{}"),
        };

        const matchResult = await evaluateJobMatch(job.description, candidateProfile);

        // Save match analysis
        await prisma.matchAnalysis.create({
            data: {
                jobId: job.id,
                score: matchResult.score,
                reasoning: matchResult.reasoning,
                missingSkills: JSON.stringify(matchResult.missingSkills),
                filteredBy: matchResult.isMatch ? null : "AI",
            },
        });

        const newStatus = matchResult.isMatch && matchResult.score >= MATCH_THRESHOLD ? "MATCHED" : "REJECTED";

        await prisma.$transaction([
            prisma.job.update({
                where: { id: job.id },
                data: { status: newStatus },
            }),
            prisma.user.update({
                where: { id: user.id },
                data: { aiUsageCount: { increment: 1 } },
            })
        ]);

        if (newStatus === "MATCHED") {
            // Generate artifacts for matches independently
            const coverLetter = await generateCoverLetter(job.description, candidateProfile, job.title, job.company, matchResult.reasoning);
            await prisma.artifact.create({
                data: {
                    jobId: job.id,
                    type: "COVER_LETTER",
                    content: coverLetter,
                    version: 1,
                    userId: user.id,
                },
            });

            const coldEmail = await generateColdEmail(job.description, candidateProfile, job.title, job.company, "email", matchResult.reasoning);
            await prisma.artifact.create({
                data: {
                    jobId: job.id,
                    type: "COLD_EMAIL",
                    content: coldEmail,
                    version: 1,
                    userId: user.id,
                },
            });

            aiLogger.info({ jobId: job.id }, "Artifacts generated in background");

            // Dispatch email notification to the user
            await sendMatchNotificationEmail(user.email, 1);
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        aiLogger.error({ error, jobId }, "Failed to evaluate job in queue");
        throw error; // Let QStash retry the task
    }
};

export const POST = process.env.NODE_ENV === "development"
    ? handler
    : verifySignatureAppRouter(handler, {
        currentSigningKey: process.env.QSTASH_CURRENT_SIGNING_KEY || "mock_current_key",
        nextSigningKey: process.env.QSTASH_NEXT_SIGNING_KEY || "mock_next_key"
    });
