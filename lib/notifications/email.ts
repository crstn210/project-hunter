import { Resend } from 'resend';
import { scrapeLogger } from '../logger';

const resend = new Resend(process.env.RESEND_API_KEY || "re_123456789");

export async function sendMatchNotificationEmail(userEmail: string, matchCount: number) {
    if (process.env.NODE_ENV === "development" && !process.env.RESEND_API_KEY) {
        scrapeLogger.info({ userEmail, matchCount }, "Sending Mock Email Notification");
        return;
    }

    try {
        await resend.emails.send({
            from: 'Project Hunter <hello@projecthunter.dev>',
            to: userEmail,
            subject: `You have ${matchCount} new HIGH MATCH job opportunities!`,
            html: `
        <div>
          <h1>Great News!</h1>
          <p>Our AI Matching engine just found <strong>${matchCount}</strong> new jobs that perfectly match your CV and skills.</p>
          <a href="${process.env.NEXT_PUBLIC_APP_URL}/dashboard" style="display:inline-block;padding:12px 24px;background-color:#0f172a;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold;">View Matches</a>
        </div>
      `,
        });
        scrapeLogger.info({ userEmail }, "Email Notification Sent successfully");
    } catch (error) {
        scrapeLogger.error({ error, userEmail }, "Failed to send email notification");
    }
}
