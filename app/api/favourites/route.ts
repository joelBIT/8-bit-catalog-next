import { NextResponse } from "next/server";
import z from "zod";
import { addFavouriteForUserId, addFavouritesForUserId, deleteFavouriteForUserId, getFavouritesByUserId } from "@/app/_db/favourites-db";
import { getSessionUser } from "@/app/_auth/api-guards";
import { MAX_INT4 } from "@/app/_utils/ids";

const favouriteBody = z.object({ game_id: z.coerce.number().int().positive() });
const favouritesBody = z.object({ game_ids: z.array(z.number().int().positive().max(MAX_INT4)).min(1).max(5000) });

/**
 * Retrieves the authenticated user's favourite games.
 */
export async function GET(): Promise<NextResponse> {
    const user = await getSessionUser();
    if (!user) {
        return NextResponse.json({ error: 'Unauthorized to access favourites' }, { status: 401 });
    }

    try {
        return NextResponse.json(await getFavouritesByUserId(user.id));
    } catch (error) {
        console.log(error);
        return NextResponse.json({ error: 'Could not retrieve favourites' }, { status: 500 });
    }
}

/**
 * Adds a game to the authenticated user's list of favourite games.
 */
export async function POST(request: Request): Promise<NextResponse> {
    const user = await getSessionUser();
    if (!user) {
        return NextResponse.json({ error: 'Unauthorized to access favourites' }, { status: 401 });
    }

    const result = await parseGameId(request);
    if ('error' in result) {
        return result.error;
    }

    try {
        await addFavouriteForUserId(user.id, result.gameId);
        return NextResponse.json({ message: 'Game added to favourites' }, { status: 200 });
    } catch (error) {
        console.log(error);
        return NextResponse.json({ error: 'Could not add game to favourites' }, { status: 500 });
    }
}

/**
 * Adds several games at once: the ones picked before logging in.
 */
export async function PUT(request: Request): Promise<NextResponse> {
    const user = await getSessionUser();
    if (!user) {
        return NextResponse.json({ error: 'Unauthorized to access favourites' }, { status: 401 });
    }

    const parsed = favouritesBody.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid game_ids' }, { status: 400 });
    }

    try {
        await addFavouritesForUserId(user.id, parsed.data.game_ids);
        return NextResponse.json({ message: 'Games added to favourites' }, { status: 200 });
    } catch (error) {
        console.log(error);
        return NextResponse.json({ error: 'Could not add games to favourites' }, { status: 500 });
    }
}

/**
 * Deletes a game from the authenticated user's list of favourite games.
 */
export async function DELETE(request: Request): Promise<NextResponse> {
    const user = await getSessionUser();
    if (!user) {
        return NextResponse.json({ error: 'Unauthorized to access favourites' }, { status: 401 });
    }

    const result = await parseGameId(request);
    if ('error' in result) {
        return result.error;
    }

    try {
        await deleteFavouriteForUserId(user.id, result.gameId);
        return NextResponse.json({ message: 'Game removed from favourites' }, { status: 200 });
    } catch (error) {
        console.log(error);
        return NextResponse.json({ error: 'Could not remove game from favourites' }, { status: 500 });
    }
}

/**
 * Reads the request body once and validates it. Returns the game id, or a 400 response.
 */
async function parseGameId(request: Request): Promise<{ gameId: number } | { error: NextResponse }> {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return { error: NextResponse.json({ error: 'Request body must be valid JSON' }, { status: 400 }) };
    }

    const parsed = favouriteBody.safeParse(body);
    if (!parsed.success) {
        console.log("Invalid favourites body:", body, parsed.error.issues);
        return { error: NextResponse.json({ error: 'Invalid game_id', issues: parsed.error.issues }, { status: 400 }) };
    }

    return { gameId: parsed.data.game_id };
}