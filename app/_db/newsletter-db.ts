import 'server-only';

import { eq, sql } from 'drizzle-orm';
import { databaseClient } from './db';
import { newsletterTable } from './schema/newsletter';





/**
 * Adds the supplied email address to the list of newsletter subscribers.
 */
export async function subscribeNewsletter(email: string): Promise<void> {
    try {
        await databaseClient.insert(newsletterTable).values({ email }).onConflictDoNothing();
    } catch (error) {
        console.log(error);
        throw new Error(`Could not subscribe`);
    }
}

/**
 * Removes the email address from the list. Case is ignored, since older rows were saved as they were typed.
 */
export async function unsubscribeNewsletter(email: string): Promise<void> {
    await databaseClient.delete(newsletterTable).where(eq(sql`lower(${newsletterTable.email})`, email.toLowerCase()));
}

/**
 * Return list of all email addresses that are subscribed for the newsletter.
 */
export async function getAllNewsletterSubscribers(): Promise<string[]> {
    const response = await databaseClient.select({ "email": newsletterTable.email}).from(newsletterTable);
    if (response) {
        return response.map(element => element.email);
    }

    return [];
}