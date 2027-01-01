import { boolean, date, integer, pgTable, bigserial, text, timestamp } from 'drizzle-orm/pg-core';

export const gamesTable = pgTable('games', {
    id: bigserial('id', { mode: 'number' }).primaryKey(),      // a bigint column, which is returned as text without the mode
    createdAt: timestamp('created_at').notNull().defaultNow(),
    title: text('title').notNull(),
    players: integer('players').notNull(),
    publisher: text('publisher').notNull(),
    developer: text('developer').notNull(),
    category: text('category').notNull(),
    releaseDate: date('release_date').notNull(),
    cover: text('cover').notNull(),
    description: text('description').notNull(),
    rom: boolean('rom').notNull()
});

export type InsertGame = typeof gamesTable.$inferInsert;
export type Game = typeof gamesTable.$inferSelect;