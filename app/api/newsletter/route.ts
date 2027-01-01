import { NextResponse } from "next/server";
import { z } from "zod";
import NewsletterEmail from "@/app/_components/email/NewsletterEmail";
import { getAllNewsletterSubscribers } from "@/app/_db/newsletter-db";
import { getNewsById } from "@/app/_db/news-db";
import { claimNewsletterSend, releaseNewsletterSend } from "@/app/_db/newsletter-sends-db";
import { isAuthenticatedAdmin } from "@/app/_auth/server-functions";
import { sendEmailBatch } from "@/app/_utils/email";
import { newsletterUrl } from "@/app/_utils/newsletter-token";

// The browser only says which news to send. The heading and text come from the database, so the request cannot
// make the server send arbitrary text to all subscribers.
const newsletterBody = z.object({
    newsId: z.number().int().positive().max(2_147_483_647)      // the largest value of an int4 column
});

const newsletterContent = z.object({
    heading: z.string().trim().min(1).max(150),
    text: z.string().trim().min(1).max(10_000)
});

/**
 * Send the chosen news as a newsletter to all subscribed email addresses. Each news can be sent once. The response always says how many emails were
 * sent and how many failed: a partly failed send is a 200 with failed > 0, and only a send where nothing could be sent is an error.
 */
export async function POST(request: Request): Promise<NextResponse> {
    if (!(await isAuthenticatedAdmin())) {
        return NextResponse.json({ error: 'Unauthorized to send newsletter' }, { status: 401 });
    }

    const parsed = newsletterBody.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'A news id is required' }, { status: 400 });
    }

    let claimedId: number | null = null;        // set while nothing has been sent, so the claim can be taken back

    try {
        const news = await getNewsById(parsed.data.newsId);
        if (!news) {
            return NextResponse.json({ error: 'The news could not be found' }, { status: 404 });
        }

        const content = newsletterContent.safeParse({ heading: news.heading, text: news.text });
        if (!content.success) {
            return NextResponse.json({ error: 'This news is too long to send as a newsletter (heading max 150, text max 10 000 characters)' }, { status: 422 });
        }

        // Claimed before sending, so that a second request is refused also while this one is still sending
        if (!(await claimNewsletterSend(news.id))) {
            return NextResponse.json({ error: 'This news has already been sent as a newsletter' }, { status: 409 });
        }
        claimedId = news.id;

        const subscribers = await getAllNewsletterSubscribers();
        const emails = subscribers
            .filter(address => z.email().safeParse(address).success)
            .map(address => {
                // Mail programs post to this URL from their own unsubscribe button (RFC 8058)
                const oneClickUrl = newsletterUrl('/api/newsletter/unsubscribe', 'unsubscribe', address);
                return {
                    to: address,
                    subject: content.data.heading,
                    react: NewsletterEmail(content.data.text, newsletterUrl('/newsletter/unsubscribe', 'unsubscribe', address)),
                    headers: {
                        'List-Unsubscribe': `<${oneClickUrl}>`,
                        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
                    }
                };
            });

        if (emails.length === 0) {
            await releaseNewsletterSend(news.id);
            return NextResponse.json({ message: 'There are no subscribers', sent: 0, failed: 0 }, { status: 200 });
        }

        claimedId = null;       // from here on some emails may have gone out, and then the claim must stay
        const { sent, failed } = await sendEmailBatch(emails);

        if (sent === 0) {
            await releaseNewsletterSend(news.id);
            return NextResponse.json({ error: 'Could not send newsletter', sent, failed }, { status: 502 });
        }
        return NextResponse.json({ message: 'Newsletter sent', sent, failed }, { status: 200 });
    } catch (error) {
        console.log(error);
        if (claimedId !== null) {
            await releaseNewsletterSend(claimedId).catch(console.log);
        }
        return NextResponse.json({ error: 'Could not send newsletter' }, { status: 500 });
    }
}