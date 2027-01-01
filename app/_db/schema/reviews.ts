import { bigint, bigserial, pgTable, smallint } from 'drizzle-orm/pg-core';
import { gamesTable } from './games';

/** Game reviews. The table is shared with the RollNES site, which is where reviews are written. */
export const reviewsTable = pgTable('reviews', {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    gameId: bigint('game_id', { mode: 'number' }).notNull().references(() => gamesTable.id),
    rating: smallint('rating').notNull()        // 1 - 5
});
