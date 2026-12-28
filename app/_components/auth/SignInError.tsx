'use client';

import { ReactElement } from "react";
import { useSearchParams } from "next/navigation";
import { StateMessage } from "../common";

// Better Auth error codes. Only these fixed texts are shown: anyone can put any text in the URL.
const MESSAGES: Record<string, string> = {
    access_denied: 'Google sign-in was cancelled',
    account_not_linked: 'An account with this email already exists. Sign in with your email and password instead.',
    BANNED_USER: 'This account has been banned. Please contact support if you believe this is an error.'
};

/**
 * Shows why a Google sign-in failed. The reason arrives in the `error` query parameter.
 */
export function SignInError(): ReactElement | null {
    const error = useSearchParams().get('error');

    if (!error) {
        return null;
    }

    const message = Object.hasOwn(MESSAGES, error) ? MESSAGES[error] : 'Could not sign in with Google. Please try again.';

    return <StateMessage state={{ message, success: false }} />;
}
