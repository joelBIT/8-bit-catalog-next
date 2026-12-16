import 'server-only';

import { eq } from 'drizzle-orm';
import { databaseClient } from './db';
import { Profile, profilesTable, InsertProfile } from './schema/profiles';
import { deleteFile, uploadFile } from './files-db';
import { tryEnsureProfileAndAddress } from './users-db';

const PROFILE_IMAGES_STORAGE = "catalog";


/**
 * Retrieve profile information about the user with supplied user ID. If the user has no profile (creating it when the account
 * was created failed) it is created now, so the user is not locked out of the dashboard.
 */
export async function getProfileByUserId(userId: string): Promise<Profile> {
    let response = await databaseClient.select().from(profilesTable).where(eq(profilesTable.userId, userId)).limit(1);
    if (response?.length !== 1) {
        await tryEnsureProfileAndAddress(userId);
        response = await databaseClient.select().from(profilesTable).where(eq(profilesTable.userId, userId)).limit(1);
    }

    if (response?.length !== 1) {
        console.log(`Could not find profile for user with ID ${userId}`);
        throw new Error(`Could not find profile for user with ID ${userId}`)
    }

    return response[0] as Profile;
}

/**
 * Update profile for user with supplied user ID.
 */
export async function updateProfileByUserId(profile: InsertProfile): Promise<void> {
    await databaseClient.update(profilesTable).set({...profile}).where(eq(profilesTable.userId, profile.userId));
}

/**
 * The profile image is stored in a folder named as the user's id. The file gets a generated name, so the client can neither choose
 * the path nor overwrite other files. The previous image is deleted. Returns the name of the new image.
 */
export async function updateProfileImageById(id: string, image: File): Promise<string> {
    const { image: previousImage } = await getProfileByUserId(id);
    const storedName = await uploadFile(image, PROFILE_IMAGES_STORAGE, id + "/", { generateName: true });   // uploads the image file to a bucket.

    try {
        await updateUserImage(id, storedName);  // updates the image name since this name is used to reference the uploaded image file.
    } catch (error) {
        await deleteFile(PROFILE_IMAGES_STORAGE, `${id}/${storedName}`);    // do not leave a file nothing points to
        throw error;
    }

    if (previousImage && previousImage !== storedName) {
        await deleteFile(PROFILE_IMAGES_STORAGE, `${id}/${previousImage}`);
    }
    return storedName;
}

// Updates the name of the image used as a profile image. This image name is used to reference the image file stored in a bucket somewhere else.
async function updateUserImage(id: string, image: string): Promise<void> {
    await databaseClient.update(profilesTable).set({image}).where(eq(profilesTable.userId, id));
}
