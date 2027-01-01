import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { URL_LOGIN_PAGE } from "./app/_utils/utils";

/**
 * Sends visitors who are not logged in to the login page before anything is rendered. It only checks that a session cookie
 * exists, without asking the database: the layout and pages still check that the session is valid.
 */
export function proxy(request: NextRequest): NextResponse {
    if (!getSessionCookie(request)) {
        return NextResponse.redirect(new URL(URL_LOGIN_PAGE, request.url));
    }
    return NextResponse.next();
}

// Must be a literal, since Next.js reads it at build time. "/dashboard/:path*" also matches /dashboard itself.
export const config = { matcher: "/dashboard/:path*" };
