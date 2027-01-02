import 'server-only';

import type { SQL } from 'drizzle-orm';
import { and, asc, avg, count, desc, eq, gte, ilike, inArray, lte, notInArray, or, sql } from 'drizzle-orm';
import { databaseClient } from './db';
import { gamesTable } from './schema/games';
import { reviewsTable } from './schema/reviews';

/** Few results and short descriptions, since everything returned counts against the model's token quota. */
export const MAX_SEARCH_RESULTS = 5;
const SHORT_DESCRIPTION_LENGTH = 200;

export type GameFilters = {
    title?: string;
    keywords?: string;
    category?: string;
    publisher?: string;
    developer?: string;
    minPlayers?: number;
    releasedFrom?: number;
    releasedTo?: number;
    playableOnly?: boolean;
    sortBy?: 'relevance' | 'rating' | 'title' | 'releaseDate';
};

export type GameResult = {
    id: number;
    title: string;
    category: string;
    publisher: string;
    developer: string;
    players: number;
    releaseDate: string;
    playable: boolean;
    description: string;
    rating: number | null;
    reviews: number;
};

/** Escapes the characters that are wildcards in LIKE patterns. */
function containing(value: string): string {
    return `%${value.replace(/[\\%_]/g, '\\$&')}%`;
}

/**
 * Turns free text into a full-text query that matches any of the words. Requiring all of them would give no hits for
 * most descriptions of a half-remembered game. Returns an empty string if there are no words.
 */
export function anyWordQuery(text: string): string {
    return (text.match(/[\p{L}\p{N}]+/gu) ?? []).slice(0, 12).join(' or ');
}

const ratingColumn = avg(reviewsTable.rating);

const columns = {
    id: gamesTable.id,
    title: gamesTable.title,
    category: gamesTable.category,
    publisher: gamesTable.publisher,
    developer: gamesTable.developer,
    players: gamesTable.players,
    releaseDate: gamesTable.releaseDate,
    playable: gamesTable.rom,
    description: gamesTable.description,
    rating: ratingColumn,
    reviews: count(reviewsTable.id)
};

type Row = Omit<GameResult, 'rating'> & { rating: string | null };

function toResult(row: Row): GameResult {
    return { ...row, rating: row.rating === null ? null : Math.round(Number(row.rating) * 10) / 10 };
}

function toShortResult(row: Row): GameResult {
    const result = toResult(row);
    const { description } = result;
    return {
        ...result,
        description: description.length > SHORT_DESCRIPTION_LENGTH ? `${description.slice(0, SHORT_DESCRIPTION_LENGTH)}…` : description
    };
}

export async function searchGames(filters: GameFilters): Promise<GameResult[]> {
    const words = anyWordQuery(filters.keywords ?? '');
    const document = sql`to_tsvector('english', ${gamesTable.title} || ' ' || ${gamesTable.description})`;
    const query = sql`websearch_to_tsquery('english', ${words})`;

    const conditions: (SQL | undefined)[] = [
        filters.title ? ilike(gamesTable.title, containing(filters.title)) : undefined,
        words ? sql`${document} @@ ${query}` : undefined,
        filters.category ? ilike(gamesTable.category, containing(filters.category)) : undefined,
        filters.publisher ? ilike(gamesTable.publisher, containing(filters.publisher)) : undefined,
        filters.developer ? ilike(gamesTable.developer, containing(filters.developer)) : undefined,
        filters.minPlayers ? gte(gamesTable.players, filters.minPlayers) : undefined,
        filters.releasedFrom ? gte(gamesTable.releaseDate, `${filters.releasedFrom}-01-01`) : undefined,
        filters.releasedTo ? lte(gamesTable.releaseDate, `${filters.releasedTo}-12-31`) : undefined,
        filters.playableOnly ? eq(gamesTable.rom, true) : undefined
    ];

    const sortBy = filters.sortBy ?? (words ? 'relevance' : 'rating');
    const order = {
        relevance: words ? [sql`ts_rank(${document}, ${query}) desc`] : [],
        rating: [sql`${ratingColumn} desc nulls last`, desc(count(reviewsTable.id))],
        title: [],
        releaseDate: [asc(gamesTable.releaseDate)]
    }[sortBy];

    const rows = await databaseClient
        .select(columns)
        .from(gamesTable)
        .leftJoin(reviewsTable, eq(reviewsTable.gameId, gamesTable.id))
        .where(and(...conditions))
        .groupBy(gamesTable.id)
        .orderBy(...order, asc(gamesTable.title))
        .limit(MAX_SEARCH_RESULTS);

    return rows.map(toShortResult);
}

/**
 * Games in any of the categories or from any of the developers, without the excluded ones. A matching category counts
 * more than a matching developer, and games matching both come first. Equal matches are ordered by rating.
 */
export async function recommendGames(excludedIds: number[], categories: string[], developers: string[]): Promise<GameResult[]> {
    const inCategory = inArray(gamesTable.category, categories);
    const byDeveloper = inArray(gamesTable.developer, developers);
    const match = sql`(case when ${inCategory} then 2 else 0 end) + (case when ${byDeveloper} then 1 else 0 end)`;

    const rows = await databaseClient
        .select(columns)
        .from(gamesTable)
        .leftJoin(reviewsTable, eq(reviewsTable.gameId, gamesTable.id))
        .where(and(or(inCategory, byDeveloper), notInArray(gamesTable.id, excludedIds)))
        .groupBy(gamesTable.id)
        .orderBy(desc(match), sql`${ratingColumn} desc nulls last`, desc(count(reviewsTable.id)), asc(gamesTable.title))
        .limit(MAX_SEARCH_RESULTS);

    return rows.map(toShortResult);
}

/** One game with its full description, or undefined if there is no game with the id. */
export async function getGameDetails(id: number): Promise<GameResult | undefined> {
    const [row] = await databaseClient
        .select(columns)
        .from(gamesTable)
        .leftJoin(reviewsTable, eq(reviewsTable.gameId, gamesTable.id))
        .where(eq(gamesTable.id, id))
        .groupBy(gamesTable.id)
        .limit(1);

    return row && toResult(row);
}
