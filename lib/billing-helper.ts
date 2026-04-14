import { setupLemonSqueezy } from "@/lib/lemonsqueezy";
import { createCheckout, getSubscription } from "@lemonsqueezy/lemonsqueezy.js";

export async function processBilling(user: any, email: string, userId: string, url: string, interval: "weekly" | "monthly") {
    setupLemonSqueezy();

    if (user.subscription?.lemonSqueezySubscriptionId && (user.subscription.status === "active" || user.subscription.status === "past_due")) {
        const lsSub = await getSubscription(user.subscription.lemonSqueezySubscriptionId.toString());

        if (lsSub.data?.data.attributes.urls.customer_portal) {
            return { url: lsSub.data.data.attributes.urls.customer_portal };
        }
    }

    const variantId = interval === "weekly"
        ? process.env.LEMONSQUEEZY_WEEKLY_VARIANT_ID
        : process.env.LEMONSQUEEZY_MONTHLY_VARIANT_ID;

    if (!variantId) {
        throw new Error(`Missing Lemon Squeezy Variant ID for interval: ${interval}`);
    }

    const checkout = await createCheckout(
        process.env.LEMONSQUEEZY_STORE_ID!,
        variantId,
        {
            checkoutData: {
                email: email,
                custom: {
                    userId: userId,
                },
            },
            productOptions: {
                redirectUrl: `${url}/dashboard/settings?success=true`,
            },
        }
    );

    if (!checkout.data?.data.attributes.url) {
        throw new Error("Failed to create Lemon Squeezy checkout session");
    }

    return { url: checkout.data.data.attributes.url };
}
