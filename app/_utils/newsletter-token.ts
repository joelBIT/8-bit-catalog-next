import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';

/*
 * Signed tokens for the links in newsletter emails. A token proves that the server created the link for this address
 * and this purpose, so nothing has to be stored until the owner of the address confirms.
 */

export type TokenPurpose = 'confirm' | 'unsubscribe';

const CONFIRM_LIFETIME_MS = 48 * 60 * 60 * 1000;

function sign(payload: string): Buffer {
    const secret = process.env.BETTER_AUTH_SECRET;
    if (!secret) {
        throw new Error('BETTER_AUTH_SECRET is not set');       // never sign with an empty key
    }
    return createHmac('sha256', secret).update(`newsletter:${payload}`).digest();
}

/** Confirm tokens expire. Unsubscribe tokens never do: the link in an old newsletter must keep working. */
export function createNewsletterToken(purpose: TokenPurpose, email: string): string {
    const expires = purpose === 'confirm' ? Date.now() + CONFIRM_LIFETIME_MS : null;
    const payload = Buffer.from(JSON.stringify([purpose, email, expires])).toString('base64url');
    return `${payload}.${sign(payload).toString('base64url')}`;
}

/** Returns the email address in the token, or null if the token is forged, expired or made for something else. */
export function readNewsletterToken(purpose: TokenPurpose, token: string): string | null {
    const [payload, signature, ...rest] = token.split('.');
    if (!payload || !signature || rest.length > 0) {
        return null;
    }

    const expected = sign(payload);
    const received = Buffer.from(signature, 'base64url');
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
        return null;
    }

    // Safe to parse: the signature shows that createNewsletterToken wrote it
    const [tokenPurpose, email, expires] = JSON.parse(Buffer.from(payload, 'base64url').toString()) as [TokenPurpose, string, number | null];
    if (tokenPurpose !== purpose || (expires !== null && expires < Date.now())) {
        return null;
    }
    return email;
}

/** Full URL to one of the newsletter pages or routes, carrying a token. */
export function newsletterUrl(path: string, purpose: TokenPurpose, email: string): string {
    const url = new URL(path, process.env.BETTER_AUTH_URL);
    url.searchParams.set('token', createNewsletterToken(purpose, email));
    return url.toString();
}