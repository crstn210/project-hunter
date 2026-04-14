import { lemonSqueezySetup } from '@lemonsqueezy/lemonsqueezy.js';

export function setupLemonSqueezy() {
    lemonSqueezySetup({
        apiKey: process.env.LEMONSQUEEZY_API_KEY || "mock_key_for_build",
        onError: (error) => console.error("Lemon Squeezy Error:", error),
    });
}
