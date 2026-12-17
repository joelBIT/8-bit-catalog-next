import 'server-only';

import { eq } from 'drizzle-orm';
import { databaseClient } from './db';
import { users, User } from '@/app/_db/schema/auth/users';
import { InsertProfile, profilesTable } from './schema/profiles';
import { addressesTable, InsertAddress } from './schema/addresses';
import { copyDefaultProfileImageToFolder } from './files-db';
import { DEFAULT_PROFILE_IMAGE } from '../_utils/utils';
import type { Member } from '../_types/member';

/**
 * Retrieve all users.
 */
export async function getAllUsers(): Promise<User[]> {
    return await databaseClient.select().from(users);
}

/**
 * Retrieve all users together with their profile image name, in one query. Users without a profile get an empty image name.
 */
export async function getAllMembers(): Promise<Member[]> {
    const rows = await databaseClient
        .select({ user: users, image: profilesTable.image })
        .from(users)
        .leftJoin(profilesTable, eq(profilesTable.userId, users.id));
    return rows.map(({ user, image }) => ({ ...user, profileImage: image ?? '' }));
}

/**
 * Makes sure the user has a profile and an address. Safe to call any number of times: rows that exist are left alone
 * (user_id is unique in both tables). Both rows are created in one transaction, so a user never gets only one of them.
 * If the profile was created, the default profile image is copied to the user's folder (best effort).
 *
 * Returns true if the profile was created by this call.
 */
export async function ensureProfileAndAddress(userId: string): Promise<boolean> {
    const created = await databaseClient.transaction(async (tx) => {
        const inserted = await tx
            .insert(profilesTable)
            .values({ userId, image: DEFAULT_PROFILE_IMAGE })
            .onConflictDoNothing({ target: profilesTable.userId })
            .returning({ id: profilesTable.id });
        await tx.insert(addressesTable).values({ userId }).onConflictDoNothing({ target: addressesTable.userId });
        return inserted.length > 0;
    });

    if (created) {
        await copyDefaultProfileImageToFolder(`${userId}/${DEFAULT_PROFILE_IMAGE}`);
    }
    return created;
}

/**
 * Marks the user's email as verified. Used when an admin creates an account, which skips the verification email.
 */
export async function markEmailVerified(userId: string): Promise<void> {
    await databaseClient.update(users).set({ emailVerified: true }).where(eq(users.id, userId));
}

/**
 * Same as ensureProfileAndAddress, but a failure is only logged. Used to repair users whose profile is missing
 * when the caller will report the problem itself if the repair did not work.
 */
export async function tryEnsureProfileAndAddress(userId: string): Promise<void> {
    try {
        await ensureProfileAndAddress(userId);
    } catch (error) {
        console.log(`Could not create profile and address for user ${userId}`, error);
    }
}

/**
 * Saves the details given at registration. The profile and address are created first if they do not exist, so this works even
 * if creating them when the user was created failed. When the user does not exist (Better Auth returns a made up user when
 * the email is already registered) nothing is written.
 */
export async function createAddressAndProfile(userId: string, profile: InsertProfile, address: InsertAddress): Promise<void> {
    const [existingUser] = await databaseClient.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
    if (!existingUser) {
        return;
    }

    await ensureProfileAndAddress(userId);
    await databaseClient.transaction(async (tx) => {
        await tx.update(profilesTable).set({...profile}).where(eq(profilesTable.userId, userId));
        await tx.update(addressesTable).set({...address}).where(eq(addressesTable.userId, userId));
    });
}
