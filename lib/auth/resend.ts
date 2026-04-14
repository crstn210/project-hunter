import { Resend } from 'resend';
import { authLogger } from '@/lib/logger';

const resend = new Resend(process.env.RESEND_API_KEY || "re_123");

const EMAIL_HTML = (url: string) => `
<body style="background:#f9fafb;font-family:Helvetica,Arial,sans-serif;padding:20px;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0">
    <tr><td align="center" style="padding:20px 0;font-size:22px;font-weight:bold;color:#0f172a;">Project Hunter</td></tr>
    <tr><td align="center">
      <table border="0" cellspacing="0" cellpadding="0" style="background:#fff;border-radius:8px;box-shadow:0 4px 6px rgba(0,0,0,.1);padding:40px;max-width:500px;width:100%;">
        <tr><td style="font-size:16px;color:#334155;line-height:24px;text-align:center;">
          <strong>Welcome back!</strong><br/><br/>Click below to sign in to Project Hunter instantly.
        </td></tr>
        <tr><td align="center" style="padding:30px 0;">
          <a href="${url}" target="_blank" style="background:#0f172a;border-radius:6px;color:#fff;display:inline-block;font-size:16px;font-weight:bold;line-height:50px;text-align:center;text-decoration:none;width:200px;">Sign In Now</a>
        </td></tr>
        <tr><td align="center" style="font-size:14px;color:#64748b;">
          If you didn't request this, you can safely ignore it.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>`;

export async function sendVerificationRequest(params: any) {
  const { identifier, url } = params;

  // DEV OVERRIDE: Always print the magic link to the console for easy local testing
  // while the Resend domain is being configured.
  console.log('\n\n======================================================');
  console.log(`🔐 LOGIN ATTEMPT: ${identifier}`);
  console.log(`🔗 MAGIC LOGIN LINK: \n${url}`);
  console.log('======================================================\n\n');

  if (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const fs = require('fs');
      fs.writeFileSync('.magic-link.txt', url);
    } catch (e) {
      // Ignore
    }
  }

  // AUTH_RESEND_FROM: set in Vercel once a domain is verified at resend.com/domains.
  // Until then, Resend only delivers to the account owner's own verified email.
  const from = process.env.AUTH_RESEND_FROM || "Project Hunter <onboarding@resend.dev>";

  // No API key at all → dev mode, just log the link
  if (!process.env.RESEND_API_KEY) {
    authLogger.warn({ to: identifier }, "No RESEND_API_KEY — magic link logged below (dev only)");
    authLogger.warn({ MAGIC_LINK: url }, "⚡ CLICK THIS LINK TO LOG IN (not sent via email)");
    return;
  }

  try {
    const result = await resend.emails.send({
      to: identifier,
      from,
      subject: "Your Magic Link for Project Hunter",
      html: EMAIL_HTML(url),
    });

    if (result.error) {
      // TODO:PRODUCTION — This fallback must be removed before launch.
      // ACTION REQUIRED: Verify a domain at resend.com/domains, then add
      // AUTH_RESEND_FROM=<hello@yourdomain.com> to Vercel env vars.
      // Until then, magic links are NOT emailed — they only appear in Vercel logs.
      authLogger.error({ error: result.error, from, to: identifier }, "Resend rejected — domain not verified (TODO:PRODUCTION)");
      authLogger.warn({ MAGIC_LINK: url }, "⚡ DEV FALLBACK — copy link from logs to log in (not sent to user)");
      return; // Token is in DB, link is valid — dev can paste it from logs
    }

    authLogger.info({ email: identifier, from }, "Magic link sent via Resend ✓");
  } catch (error: any) {
    authLogger.error({ error: error?.message }, "sendVerificationRequest unexpected error — logging fallback link");
    authLogger.warn({ MAGIC_LINK: url }, "⚡ EMAIL FAILED — click this link manually to log in");
    // Still don't throw — token is valid, link works
  }
}
