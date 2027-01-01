import { integer, pgTable, timestamp } from 'drizzle-orm/pg-core';
import { newsTable } from './news';

/** News that has been sent as a newsletter. The primary key is what stops the same news from being sent twice. */
export const newsletterSendsTable = pgTable('newsletter_sends', {
    newsId: integer('news_id').primaryKey().references(() => newsTable.id, { onDelete: 'cascade' }),
    sentAt: timestamp('sent_at').notNull().defaultNow()
});
