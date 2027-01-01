import { SearchResult, Filter } from '@/app/_types/types';
import { Address } from '../_db/schema/addresses';
import { Game } from '../_db/schema/games';
import { Profile } from '../_db/schema/profiles';
import { TimelineEvent } from '../_db/schema/timeline_events';
import { User } from '../_db/schema/auth/users';


/********************************************************************************************
* This file contains functions that make API calls to the Route Handlers in the /api folder *
********************************************************************************************/


export async function getAllGamesRequest(): Promise<SearchResult | null> {
    try {
        const response = await fetch("/api/games");
        if (response.ok) {
            const games = await response.json();
            return { games, count: games.length };
        }
    } catch (error) {
        console.error(error);
    }

    return null;
}

export async function getUsersRequest(): Promise<User[]> {
    try {
        const response = await fetch(`/api/users`);
        if (response.ok) {
            return await response.json();
        }
    } catch (error) {
        console.error(error);
    }

    return [];
}

/**
 * Retrieve profile for supplied user ID.
 */
export async function getProfileByUserIdRequest(userId: string): Promise<Profile> {
    try {
        const response = await fetch(`/api/profile?user_id=${userId}`);
        if (response.ok) {
            return await response.json();
        }
    } catch (error) {
        console.error(error);
        throw error;
    }

    throw new Error(`Could not find profile for user id ${userId}`);
}

export async function getAddressByUserIdRequest(userId: string): Promise<Address> {
    try {
        const response = await fetch(`/api/address?user_id=${userId}`);
        if (response.ok) {
            return await response.json();
        }
    } catch (error) {
        console.error(error);
        throw error;
    }

    throw new Error(`Could not find address for user id ${userId}`);
}

export async function getFavouritesRequest(): Promise<Game[] | null> {
    try {
        const response = await fetch(`/api/favourites`);
        if (response.ok) {
            return await response.json();
        }
    } catch (error) {
        console.error(error);
    }

    return null;        // null = failed to load, so the caller can keep what it has instead of wiping the list
}

export async function addFavouriteGameToDatabaseRequest(game_id: number): Promise<boolean> {
    try {
        const response = await fetch(`/api/favourites`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ game_id })
        });
        return response.ok;
    } catch (error) {
        console.error(error);
        return false;
    }
}

export async function addFavouriteGamesToDatabaseRequest(game_ids: number[]): Promise<boolean> {
    try {
        const response = await fetch(`/api/favourites`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ game_ids })
        });
        return response.ok;
    } catch (error) {
        console.error(error);
        return false;
    }
}

export async function deleteFavouriteGameFromDatabaseRequest(game_id: number): Promise<boolean> {
    try {
        const response = await fetch(`/api/favourites`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ game_id })
        });
        return response.ok;
    } catch (error) {
        console.error(error);
        return false;
    }
}

/**
 * Updates the list of values for a supplied search filter (e.g., categories, developers, publishers).
 */
export async function updateFilterValuesRequest(values: string[], filter: Filter): Promise<void> {
    try {
        await fetch(`/api/filter`, {            // TODO: Create this route
            method: "PUT",
            body: JSON.stringify({ values: values, filter: filter })
        });
    } catch (error) {
        console.error(error);
    }
}

export async function getTimelineEventsRequest(): Promise<TimelineEvent[]> {
    try {
        const response = await fetch(`/api/timeline`);
        if (response.ok) {
            return await response.json();
        }
    } catch (error) {
        console.error(error);
    }

    return [];
}

/**
 * What the newsletter route reports. `ok` is false when nothing could be sent (or the request was refused), and `error`
 * then says why. When `ok` is true some emails may still have failed: check `failed`.
 */
export type NewsletterResult = { ok: boolean; sent: number; failed: number; error?: string };

/**
 * Send the news with the supplied id as a newsletter to all emails subscribed for receiving the newsletter. The text that
 * is sent is read from the database by the server.
 */
export async function sendNewsLetterRequest(newsId: number): Promise<NewsletterResult> {
    try {
        const response = await fetch(`/api/newsletter`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ newsId })
        });
        const body = await response.json().catch(() => ({}));
        return { ok: response.ok, sent: body.sent ?? 0, failed: body.failed ?? 0, error: body.error };
    } catch (error) {
        console.error(error);
        return { ok: false, sent: 0, failed: 0, error: 'Could not reach the server' };
    }
}
