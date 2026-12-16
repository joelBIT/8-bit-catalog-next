import 'server-only';

import { and, count, eq, gt, lt } from 'drizzle-orm';
import { databaseClient } from './db';
import { authAttemptsTable } from './schema/auth_attempts';

export async function countRecentAuthAttempts(action: string, key: string, since: Date): Promise<number> {
    const [row] = await databaseClient
        .select({ value: count() })
        .from(authAttemptsTable)
        .where(and(
            eq(authAttemptsTable.action, action),
            eq(authAttemptsTable.key, key),
            gt(authAttemptsTable.createdAt, since)
        ));
    return row.value;
}

export async function recordAuthAttempts(action: string, keys: string[]): Promise<void> {
    await databaseClient.insert(authAttemptsTable).values(keys.map(key => ({ action, key })));
    // Housekeeping: rows older than a day are no longer needed for any limit
    await databaseClient.delete(authAttemptsTable).where(lt(authAttemptsTable.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000)));
}
