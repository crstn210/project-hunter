import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
    try {
        if (process.env.CI || process.env.NODE_ENV === "production" && !process.env.LEMONSQUEEZY_API_KEY) {
            return NextResponse.json({ url: "/dashboard/settings" });
        }

        const session = await auth();

        if (!session?.user || !session.user.email) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const { id: userId, email } = session.user;

        const user = await prisma.user.findUnique({
            where: { id: userId },
            include: { subscription: true }
        });

        if (!user) {
            return new NextResponse("User not found", { status: 404 });
        }

        const url = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

        if (!process.env.LEMONSQUEEZY_API_KEY) {
            return NextResponse.json({ url: `${url}/dashboard/settings?error=missing_api_key` });
        }

        // Allow interval to be sent in the body (e.g. from the pricing selection buttons)
        let interval = "monthly";
        try {
            const body = await req.json();
            if (body.interval === "weekly") {
                interval = "weekly";
            }
        } catch (e) {
            // Ignore JSON parse errors if the body is empty
        }

        const { processBilling } = await import("@/lib/billing-helper");
        const result = await processBilling(user, email, userId, url, interval as "weekly" | "monthly");

        return NextResponse.json(result);
    } catch (error) {
        console.error("[LEMONSQUEEZY_ERROR]", error);
        return new NextResponse("Internal server error", { status: 500 });
    }
}
