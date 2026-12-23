'use server';

import { z } from "zod";
import { ActionState } from "@/app/_types/types";
import NewsletterConfirmEmail from "../_components/email/NewsletterConfirmEmail";
import { subscribeNewsletter, unsubscribeNewsletter } from "../_db/newsletter-db";
import { sendEmail } from "../_utils/email";
import { newsletterUrl, readNewsletterToken } from "../_utils/newsletter-token";
import { emailKey, getClientIp, isRateLimited, RateLimit } from "../_utils/rate-limit";

const emailSchema = z.email('Enter a valid email address').max(254);

const HOUR_MS = 60 * 60 * 1000;
const MAX_REQUESTS_PER_IP_PER_HOUR = 5;
const MAX_REQUESTS_PER_EMAIL_PER_DAY = 3;     // stops anyone from filling another person's inbox

/**
 * First step of a newsletter subscription: sends a confirmation link to the address. Nothing is saved until the link is
 * used. No account is needed. The answer is the same whether or not the address already subscribes.
 */
export async function createNewsletterSubscription(_prevState: ActionState, formData: FormData): Promise<ActionState> {
    const parsed = emailSchema.safeParse(String(formData.get('email') ?? '').trim().toLowerCase());
    if (!parsed.success) {
        return { message: parsed.error.issues[0].message, success: false };
    }
    const email = parsed.data;

    try {
        const ip = await getClientIp();
        const limits: RateLimit[] = [{ key: emailKey(email), max: MAX_REQUESTS_PER_EMAIL_PER_DAY, windowMs: 24 * HOUR_MS }];
        if (ip) {
            limits.push({ key: `ip:${ip}`, max: MAX_REQUESTS_PER_IP_PER_HOUR, windowMs: HOUR_MS });
        }
        if (await isRateLimited('newsletter', limits)) {
            return { message: 'Too many attempts. Please try again later.', success: false };
        }

        await sendEmail({
            to: email,
            subject: 'Confirm your newsletter subscription',
            react: NewsletterConfirmEmail(newsletterUrl('/newsletter/confirm', 'confirm', email))
        });
        return { message: 'Check your inbox to confirm your subscription', success: true };
    } catch (error) {
        console.log(error);
        return { message: 'Subscription failed', success: false };
    }
}

/** Second step: the owner of the address pressed the button on the confirmation page. */
export async function confirmNewsletterSubscription(_prevState: ActionState, formData: FormData): Promise<ActionState> {
    try {
        const email = readNewsletterToken('confirm', String(formData.get('token') ?? ''));
        if (!email) {
            return { message: 'This link is invalid or has expired. Please subscribe again.', success: false };
        }
        await subscribeNewsletter(email);
        return { message: `${email} is now subscribed`, success: true };
    } catch (error) {
        console.log(error);
        return { message: 'Subscription failed', success: false };
    }
}

export async function cancelNewsletterSubscription(_prevState: ActionState, formData: FormData): Promise<ActionState> {
    try {
        const email = readNewsletterToken('unsubscribe', String(formData.get('token') ?? ''));
        if (!email) {
            return { message: 'This link is invalid', success: false };
        }
        await unsubscribeNewsletter(email);
        return { message: `${email} is unsubscribed`, success: true };
    } catch (error) {
        console.log(error);
        return { message: 'Could not unsubscribe. Please try again.', success: false };
    }
}