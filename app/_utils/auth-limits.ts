import 'server-only';

import { APIError } from "better-auth/api";
import { clearAuthAttempts, removeLatestAuthAttempt } from "../_db/auth-attempts-db";
import { emailKey, getClientIp, isRateLimited, RateLimit } from "./rate-limit";

/** Error code of the APIError thrown when a limit is used up. */
export const TOO_MANY_ATTEMPTS = 'TOO_MANY_ATTEMPTS';

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_LOGINS_PER_EMAIL_AND_IP = 5;     // the strict limit. A stranger using it up blocks only their own address
const MAX_FAILED_LOGINS_PER_IP = 10;

// A much higher limit for one account from all addresses together, against an attacker who rotates IP addresses
const EMAIL_WINDOW_MS = 60 * 60 * 1000;
const MAX_FAILED_LOGINS_PER_EMAIL = 50;

const REGISTER_WINDOW_MS = 60 * 60 * 1000;
const MAX_REGISTRATIONS_PER_IP = 5;

/**
 * Applies the login and registration limits to a Better Auth endpoint. Other paths are ignored.
 * The body has not been validated by Better Auth yet, so nothing in it can be trusted.
 */
export async function enforceAuthLimits(path: string, body: unknown): Promise<void> {
    if (path === '/sign-in/email') {
        const { email, ip, pair } = await loginKeys(body);
        const limits: RateLimit[] = [{ key: email, max: MAX_FAILED_LOGINS_PER_EMAIL, windowMs: EMAIL_WINDOW_MS }];
        if (ip && pair) {
            limits.push({ key: pair, max: MAX_FAILED_LOGINS_PER_EMAIL_AND_IP, windowMs: LOGIN_WINDOW_MS });
            limits.push({ key: ip, max: MAX_FAILED_LOGINS_PER_IP, windowMs: LOGIN_WINDOW_MS });
        }
        await enforce('login', limits);
    } else if (path === '/sign-up/email') {
        const ip = await getClientIp();
        if (ip) {
            await enforce('register', [{ key: `ip:${ip}`, max: MAX_REGISTRATIONS_PER_IP, windowMs: REGISTER_WINDOW_MS }]);
        }
    }
}

/**
 * Called after a successful login, so that it does not count. Every attempt is recorded before the password is checked
 * (otherwise parallel guesses would all get through), so the record is taken back here.
 */
export async function forgetSuccessfulLogin(body: unknown): Promise<void> {
    try {
        const { email, ip, pair } = await loginKeys(body);
        if (pair) {
            await clearAuthAttempts('login', pair);         // the password is known from here: start over
        }
        // Only this attempt. Clearing these would let someone reset the limits by logging in to an account of their own
        await removeLatestAuthAttempt('login', email);
        if (ip) {
            await removeLatestAuthAttempt('login', ip);
        }
    } catch (error) {
        console.error(error);       // the login itself succeeded and must not fail because of this
    }
}

/** The keys a login attempt is counted under. Without a known IP address there is only the email key. */
async function loginKeys(body: unknown): Promise<{ email: string; ip: string | null; pair: string | null }> {
    const email = emailKey(String((body as { email?: unknown } | undefined)?.email ?? ''));
    const address = await getClientIp();
    const ip = address ? `ip:${address}` : null;
    return { email, ip, pair: ip ? `${email}|${ip}` : null };
}

async function enforce(action: string, limits: RateLimit[]): Promise<void> {
    if (await isRateLimited(action, limits)) {
        throw new APIError('TOO_MANY_REQUESTS', { code: TOO_MANY_ATTEMPTS, message: 'Too many attempts. Please try again later.' });
    }
}
