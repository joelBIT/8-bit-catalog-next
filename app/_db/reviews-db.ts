import 'server-only';

import { avg, count, eq } from 'drizzle-orm';
import { databaseClient } from './db';
import { reviewsTable } from './schema/reviews';

/** The number of reviews of a game and their average rating, which is 0 when there are none. */
export async function getReviewSummary(gameId: number): Promise<{ count: number, average: number }> {
    const [row] = await databaseClient
        .select({ count: count(), average: avg(reviewsTable.rating) })
        .from(reviewsTable)
        .where(eq(reviewsTable.gameId, gameId));

    return { count: row.count, average: Number(row.average ?? 0) };
}
