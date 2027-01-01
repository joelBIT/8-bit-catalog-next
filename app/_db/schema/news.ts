import { date, pgTable, bigserial, text, timestamp } from 'drizzle-orm/pg-core';

export const newsTable = pgTable('news', {
    id: bigserial('id', { mode: 'number' }).primaryKey(),      // a bigint column, which is returned as text without the mode
    heading: text('heading').notNull(),
    text: text('text').notNull(),
    published: date('published').notNull().defaultNow(),
    image: text('image').notNull(),
    author: text('author').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow()
});

export type News = typeof newsTable.$inferSelect;