'use server';

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionState } from "@/app/_types/types";
import { InvalidFileError } from "../_db/files-db";
import { updateGameById } from "../_db/games-db";
import { InsertGame } from "../_db/schema/games";
import { isAuthenticatedAdmin } from "../_auth/server-functions";
import { URL_GAME_PAGE, URL_HOME, URL_SEARCH_PAGE, getPlayersList } from "../_utils/utils";

const MAX_PLAYERS = getPlayersList().length;

/** A date as sent by <input type="date">: YYYY-MM-DD, and a day that really exists (not 2024-02-31). */
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid release date').refine(value => {
    const date = new Date(value);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Enter a valid release date');

const text = (label: string, max: number) => z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long (max ${max} characters)`);

const gameSchema = z.object({
    id: z.coerce.number('Invalid game').int('Invalid game').min(1, 'Invalid game'),
    title: text('Title', 200),
    developer: text('Developer', 200),
    publisher: text('Publisher', 200),
    category: text('Category', 100),
    description: text('Description', 5000),
    players: z.coerce.number('Players must be a whole number').int('Players must be a whole number').min(1, 'Players must be at least 1').max(MAX_PLAYERS, `Players can be at most ${MAX_PLAYERS}`),
    releaseDate: dateString
});

/**
 * Updates an existing game's metadata. 
 */
export async function updateGame(_prevState: ActionState, formData: FormData): Promise<ActionState> {
    const isAdmin = await isAuthenticatedAdmin();
    if (!isAdmin) {
        return { message: 'Only admins may update games', success: false };
    }

    // Every field is read as text and checked here: nothing from the form is trusted to have the right type or size.
    const field = (name: string) => String(formData.get(name) ?? '');     // a crafted request may leave fields out
    const parsed = gameSchema.safeParse({
        id: field('id'),
        title: field('title'),
        developer: field('developer'),
        publisher: field('publisher'),
        category: field('category'),
        description: field('description'),
        players: field('players'),
        releaseDate: field('released')
    });
    if (!parsed.success) {
        return { message: parsed.error.issues[0].message, success: false };
    }
    const { id, ...fields } = parsed.data;

    try {
        const cover = formData.get('cover');

        const game: InsertGame = {
            ...fields,
            cover: cover instanceof File ? cover.name : '',     // not used for the stored name, which is decided when the file is stored
            rom: formData.get('rom') ? true : false
        };

        await updateGameById(id, game, cover);
    } catch (error) {
        console.log(error);
        if (error instanceof InvalidFileError) {
            return { message: error.message, success: false };
        }
        return { message: 'Could not update game', success: false };
    }

    // Cached pages that show game data must be rebuilt: the game's own page, the home page (game titles) and the search page.
    revalidatePath(`${URL_GAME_PAGE}/${id}`);
    revalidatePath(URL_HOME);
    revalidatePath(URL_SEARCH_PAGE);
    return { message: 'Game updated', success: true };
}
