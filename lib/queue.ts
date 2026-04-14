import { Client } from "@upstash/qstash";

export const qstash = new Client({
    token: process.env.QSTASH_TOKEN || "mock_token_for_dev",
});
