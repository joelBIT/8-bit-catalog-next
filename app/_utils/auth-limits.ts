import 'server-only';

import { APIError } from "better-auth/api";
import { emailKey, getClientIp, isRateLimited, RateLimit } from "./rate-limit";

/** Error code of the APIError thrown when a limit is used up. */
export const TOO_MANY_ATTEMPTS = 'TOO_MANY_ATTEMPTS';

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGINS_PER_IP = 10;
const MAX_LOGINS_PER_EMAIL = 5;     // also stops an attacker who rotates IP addresses against one account

const REGISTER_WINDOW_MS = 60 * 60 * 1000;
const MAX_REGISTRATIONS_PER_IP = 5;

/**
 * Applies the login and registration limits to a Better Auth endpoint. Other paths are ignored.
 * The body has not been validated by Better Auth yet, so nothing in it can be trusted.
 */
export async function enforceAuthLimits(path: string, body: unknown): Promise<void> {
    if (path === '/sign-in/email') {
        const email = (body as { email?: unknown } | undefined)?.email;
        const ip = await getClientIp();
        const limits: RateLimit[] = [{ key: emailKey(String(email ?? '')), max: MAX_LOGINS_PER_EMAIL, windowMs: LOGIN_WINDOW_MS }];
        if (ip) {
            limits.push({ key: `ip:${ip}`, max: MAX_LOGINS_PER_IP, windowMs: LOGIN_WINDOW_MS });
        }
        await enforce('login', limits);
    } else if (path === '/sign-up/email') {
        const ip = await getClientIp();
        if (ip) {
            await enforce('register', [{ key: `ip:${ip}`, max: MAX_REGISTRATIONS_PER_IP, windowMs: REGISTER_WINDOW_MS }]);
        }
    }
}

async function enforce(action: string, limits: RateLimit[]): Promise<void> {
    if (await isRateLimited(action, limits)) {
        throw new APIError('TOO_MANY_REQUESTS', { code: TOO_MANY_ATTEMPTS, message: 'Too many attempts. Please try again later.' });
    }
}
