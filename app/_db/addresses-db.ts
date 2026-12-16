import 'server-only';

import { eq } from 'drizzle-orm';
import { databaseClient } from './db';
import { Address, InsertAddress, addressesTable } from './schema/addresses';
import { tryEnsureProfileAndAddress } from './users-db';

/**
 * Retrieve the addess for user with supplied user ID. If the user has no address (creating it when the account
 * was created failed) it is created now.
 */
export async function getAddressByUserId(userId: string): Promise<Address> {
    let response = await databaseClient.select().from(addressesTable).where(eq(addressesTable.userId, userId)).limit(1);
    if (response?.length !== 1) {
        await tryEnsureProfileAndAddress(userId);
        response = await databaseClient.select().from(addressesTable).where(eq(addressesTable.userId, userId)).limit(1);
    }

    if (response?.length !== 1) {
        console.log(`Could not find address for user with ID ${userId}`);
        throw new Error(`Could not find address for user with ID ${userId}`)
    }
    return response[0];
}

export async function updateUserAddress(address: InsertAddress): Promise<void> {
    await databaseClient.update(addressesTable).set({...address}).where(eq(addressesTable.userId, address.userId));
}
