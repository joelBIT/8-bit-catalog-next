import 'server-only';

import { asc, eq } from 'drizzle-orm';
import { databaseClient } from './db';
import { isChosenFile, uploadFile } from './files-db';
import { Game, gamesTable, InsertGame } from './schema/games';




/**
 * Updates an existing game. If a new cover has been chosen it is validated and uploaded to a storage bucket. After that the
 * cover name is updated for the game in the database since this cover name is used to reference the
 * cover image in the storage bucket. The name is decided when the file is stored, so it is the stored name that is saved.
 */
export async function updateGameById(gameId: number, game: InsertGame, file: FormDataEntryValue | null): Promise<void> {
    const { cover: _cover, ...data } = game;     // The cover is handled separately (not updated if not changed)
    if (isChosenFile(file)) {                    // New game cover was chosen so the cover file must be uploaded to the storage bucket
        const storedName = await uploadFile(file);
        await databaseClient
            .update(gamesTable)
            .set({ cover: storedName })
            .where(eq(gamesTable.id, gameId));     // Update game cover name
    }

    await databaseClient
        .update(gamesTable)
        .set(data)
        .where(eq(gamesTable.id, gameId));
    console.log(`Updated game ${game.title} successfully`);
}

/**
 * Retrieve all game titles.
 */
export async function getAllTitles(): Promise<string[]> {
    const response = await databaseClient.select({"title": gamesTable.title}).from(gamesTable);
    if (response) {
        const titles = response.map(title => title.title);
        titles.sort();
        return titles;
    }

    return [];
}

/**
 * Retrieve metadata for all games and sort the list by title in ascending order.
 */
export async function getAllGames(): Promise<Game[]> {
    return await databaseClient.select().from(gamesTable).orderBy(asc(gamesTable.title));
}

export async function getGameById(id: number): Promise<Game | undefined> {
    const [game] = await databaseClient.select().from(gamesTable).where(eq(gamesTable.id, id)).limit(1);
    return game;
}

/**
 * Retrieves all game categories.
 */
export async function getAllCategories(): Promise<string[]> {
    try {
        const uniqueCategories = (await databaseClient
            .selectDistinct({ category: gamesTable.category })
            .from(gamesTable)
            .orderBy(gamesTable.category));
        return uniqueCategories.map(object => object.category);
    } catch (error) {
        console.log(error);
        return [];
    }
}

/**
 * Retrieves all game developers.
 */
export async function getAllDevelopers(): Promise<string[]> {
    try {
        const uniqueDevelopers = (await databaseClient
            .selectDistinct({ developer: gamesTable.developer })
            .from(gamesTable)
            .orderBy(gamesTable.developer));
        return uniqueDevelopers.map(object => object.developer);
    } catch (error) {
        console.log(error);
        return [];
    }
}

/**
 * Retrieves all game publishers.
 */
export async function getAllPublishers(): Promise<string[]> {
    try {
        const uniquePublishers = (await databaseClient
            .selectDistinct({ publisher: gamesTable.publisher })
            .from(gamesTable)
            .orderBy(gamesTable.publisher));
        return uniquePublishers.map(object => object.publisher);
    } catch (error) {
        console.log(error);
        return [];
    }
}
