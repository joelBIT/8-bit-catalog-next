'use client';

import { authClient } from "@/app/auth-client";
import { ROLE_ADMIN, URL_DASHBOARD_PAGE, URL_LOGIN_PAGE } from "../_utils/utils";

/**
 * @returns true if there is an active session. False while loading or when signed out.
 */
export function useIsAuthenticated(): boolean {
    const { data: session } = authClient.useSession();
    return !!session;
}

/**
 * @returns the id of the signed in user, null when signed out, and undefined while that is not yet known.
 */
export function useSessionUserId(): string | null | undefined {
    const { data: session, isPending } = authClient.useSession();
    return isPending ? undefined : session?.user.id ?? null;
}

/**
 * @returns true if the signed in user has the admin role.
 */
export function useIsAdmin(): boolean {
    const { data: session } = authClient.useSession();
    return session?.user.role === ROLE_ADMIN;
}

/**
 * Not a hook: safe to call from event handlers.
 * @param onSuccess is executed if the signOut process is successful.
 */
export async function signOut(onSuccess: () => void): Promise<void> {
    await authClient.signOut({
        fetchOptions: {
            onSuccess: () => onSuccess()
        }
    });
}

/**
 * Not a hook: safe to call from event handlers. Sends the browser to Google. Afterwards the user lands on the dashboard
 * (without callbackURL Better Auth sends the user to the home page). If Google sign-in fails the user comes back to the
 * login page, with the problem in the `error` query parameter.
 */
export async function signInWithGoogle(): Promise<void> {
    const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: URL_DASHBOARD_PAGE,
        errorCallbackURL: URL_LOGIN_PAGE
    });

    if (error) {        // the browser never left for Google, e.g. too many requests or no connection
        window.location.assign(`${URL_LOGIN_PAGE}?error=request_failed`);
    }
}