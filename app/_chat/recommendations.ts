import 'server-only';

import { getFavouritesByUserId } from '../_db/favourites-db';
import { recommendGames } from '../_db/chat-search-db';
import type { GameResult } from '../_db/chat-search-db';

/** Titles listed to the model. A large collection would otherwise use up the token quota. */
const MAX_LISTED_TITLES = 20;

type Recommendations = {
    collectionSize: number;
    collection: string[];
    mostCollectedCategories: string[];
    mostCollectedDevelopers: string[];
    recommendations: GameResult[];
};

/** The values that occur most often, most common first. */
export function mostCommon(values: string[], limit: number): string[] {
    const counts = new Map<string, number>();
    values.forEach(value => counts.set(value, (counts.get(value) ?? 0) + 1));
    return [...counts].sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b)).slice(0, limit).map(([value]) => value);
}

/** What the user has collected, and games like those that the user does not have. */
export async function recommendFromCollection(userId: string): Promise<Recommendations> {
    const games = await getFavouritesByUserId(userId);
    const categories = mostCommon(games.map(game => game.category), 2);
    const developers = mostCommon(games.map(game => game.developer), 2);

    return {
        collectionSize: games.length,
        collection: games.slice(-MAX_LISTED_TITLES).map(game => game.title),
        mostCollectedCategories: categories,
        mostCollectedDevelopers: developers,
        recommendations: games.length > 0 ? await recommendGames(games.map(game => game.id), categories, developers) : []
    };
}
