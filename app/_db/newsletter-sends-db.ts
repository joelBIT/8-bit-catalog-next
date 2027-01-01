import 'server-only';

import { eq } from 'drizzle-orm';
import { databaseClient } from './db';
import { newsletterSendsTable } from './schema/newsletter_sends';

/**
 * Marks the news as sent before it is sent. Returns false if it was already marked, also when two requests arrive at
 * the same time: the database lets only one of them insert the row.
 */
export async function claimNewsletterSend(newsId: number): Promise<boolean> {
    const inserted = await databaseClient
        .insert(newsletterSendsTable)
        .values({ newsId })
        .onConflictDoNothing()
        .returning({ newsId: newsletterSendsTable.newsId });
    return inserted.length > 0;
}

/** Removes the mark when nothing was sent, so that the news can be sent later. */
export async function releaseNewsletterSend(newsId: number): Promise<void> {
    await databaseClient.delete(newsletterSendsTable).where(eq(newsletterSendsTable.newsId, newsId));
}

/** The ids of all news that has been sent. */
export async function getSentNewsIds(): Promise<number[]> {
    const rows = await databaseClient.select({ newsId: newsletterSendsTable.newsId }).from(newsletterSendsTable);
    return rows.map(row => row.newsId);
}
