import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
    try {
        const rawBody = await req.text();
        const signature = req.headers.get("x-signature");
        const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET || "";

        if (!signature) {
            return new NextResponse("Missing signature", { status: 400 });
        }

        const hmac = crypto.createHmac("sha256", secret);
        const digest = Buffer.from(hmac.update(rawBody).digest("hex"), "utf8");
        const signatureBuffer = Buffer.from(signature, "utf8");

        if (digest.length !== signatureBuffer.length || !crypto.timingSafeEqual(digest, signatureBuffer)) {
            return new NextResponse("Invalid signature", { status: 401 });
        }

        const payload = JSON.parse(rawBody);
        const eventName = payload.meta.event_name;
        const obj = payload.data.attributes;

        const userId = payload.meta.custom_data?.userId;

        if (!userId && (eventName === "subscription_created" || eventName === "subscription_updated")) {
            console.log("Missing userId in payload. Skipping DB update...");
            return new NextResponse("Processed loosely", { status: 200 });
        }

        // Ensure a PRO plan exists for the foreign key relation
        const planId = "pro_plan_ls";
        await prisma.plan.upsert({
            where: { id: planId },
            update: {},
            create: {
                id: planId,
                name: "Pro Plan",
                features: "{}",
            }
        });

        if (eventName === "subscription_created" || eventName === "subscription_updated") {
            const status = obj.status;
            const customerId = obj.customer_id.toString();
            const variantId = obj.variant_id.toString();
            const subscriptionId = payload.data.id.toString();
            const currentPeriodEnd = new Date(obj.renews_at);
            const currentPeriodStart = new Date(obj.created_at);

            await prisma.subscription.upsert({
                where: { userId },
                update: {
                    status,
                    lemonSqueezyCustomerId: customerId,
                    lemonSqueezySubscriptionId: subscriptionId,
                    lemonSqueezyVariantId: variantId,
                    currentPeriodStart,
                    currentPeriodEnd,
                },
                create: {
                    userId,
                    planId: planId,
                    status,
                    lemonSqueezyCustomerId: customerId,
                    lemonSqueezySubscriptionId: subscriptionId,
                    lemonSqueezyVariantId: variantId,
                    currentPeriodStart,
                    currentPeriodEnd,
                },
            });
        } else if (eventName === "subscription_cancelled" || eventName === "subscription_expired") {
            if (userId) {
                await prisma.subscription.updateMany({
                    where: { userId },
                    data: {
                        status: "canceled",
                    },
                });
            } else {
                const subscriptionId = payload.data.id.toString();
                await prisma.subscription.updateMany({
                    where: { lemonSqueezySubscriptionId: subscriptionId },
                    data: { status: "canceled" }
                });
            }
        }

        return new NextResponse("Webhook processed", { status: 200 });
    } catch (error) {
        console.error("[LEMONSQUEEZY_WEBHOOK_ERROR]", error);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
