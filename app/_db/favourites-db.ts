import 'server-only';

import { and, eq, inArray } from 'drizzle-orm';
import { databaseClient } from './db';
import { favouritesTable } from './schema/favourites';
import { Game, gamesTable } from './schema/games';





/**
 * Returns a user's favourite games. First all game id's of the favourite games are gathered. Then all game objects with
 * the corresponding id's are returned.
 */
export async function getFavouritesByUserId(userId: string): Promise<Game[]> {
    const response = await databaseClient.select().from(favouritesTable).where(eq(favouritesTable.userId, userId));

    if (response && response.length > 0) {      // inArray with an empty list is an error in some versions of Drizzle
        const ids = response.map((game: { gameId: number; }) => game.gameId);
        return await databaseClient.select().from(gamesTable).where(inArray(gamesTable.id, ids));
    }

    return [];
}

/**
 * Store the supplied game ID as a favourite game for user with supplied user ID.
 */
export async function addFavouriteForUserId(userId: string, gameId: number): Promise<void> {
    await databaseClient.insert(favouritesTable).values({ userId, gameId }).onConflictDoNothing();
}

/**
 * Adds several games to the user's favourites. Ids of games that no longer exist are skipped, so one of them cannot
 * stop the others from being saved.
 */
export async function addFavouritesForUserId(userId: string, gameIds: number[]): Promise<void> {
    const games = await databaseClient.select({ id: gamesTable.id }).from(gamesTable).where(inArray(gamesTable.id, gameIds));

    if (games.length > 0) {
        await databaseClient.insert(favouritesTable).values(games.map(game => ({ userId, gameId: game.id }))).onConflictDoNothing();
    }
}

/**
 * Delete the supplied game ID from list of favourite games for user with supplied user ID.
 */
export async function deleteFavouriteForUserId(userId: string, gameId: number): Promise<void> {
    await databaseClient.delete(favouritesTable).where(and(eq(favouritesTable.userId, userId), eq(favouritesTable.gameId, gameId)));
}
