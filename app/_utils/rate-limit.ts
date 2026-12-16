import 'server-only';

import { headers } from "next/headers";
import { countRecentAuthAttempts, recordAuthAttempts } from "../_db/auth-attempts-db";

export type RateLimit = {
    /** Who is limited, e.g. `ip:1.2.3.4` or `email:a@b.se`. */
    key: string;
    max: number;
    windowMs: number;
};

/**
 * Returns the client IP, or null if it cannot be determined. A null IP must not be used as a rate limit key,
 * since all such clients would then share one bucket and could lock each other out.
 */
export async function getClientIp(): Promise<string | null> {
    const requestHeaders = await headers();
    return requestHeaders.get('x-forwarded-for')?.split(',')[0].trim()
        || requestHeaders.get('x-real-ip')
        || null;
}

/**
 * Checks all limits for the action. If any of them is used up this returns true and records nothing.
 * Otherwise the attempt is recorded for every key and false is returned.
 * The check and the insert are not atomic, so a burst of parallel requests can slip a few extra attempts through.
 */
export async function isRateLimited(action: string, limits: RateLimit[]): Promise<boolean> {
    for (const { key, max, windowMs } of limits) {
        const recent = await countRecentAuthAttempts(action, key, new Date(Date.now() - windowMs));
        if (recent >= max) {
            return true;
        }
    }
    await recordAuthAttempts(action, limits.map(limit => limit.key));
    return false;
}

/** Normalises an email address so that different spellings share one bucket. */
export function emailKey(email: string): string {
    return `email:${email.trim().toLowerCase().slice(0, 254)}`;
}
