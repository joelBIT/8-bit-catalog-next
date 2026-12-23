import { NextRequest, NextResponse } from "next/server";
import { unsubscribeNewsletter } from "@/app/_db/newsletter-db";
import { readNewsletterToken } from "@/app/_utils/newsletter-token";

/**
 * One-click unsubscribe, called by mail programs. No login: the signed token is the permission. Only POST, so that
 * link scanners which open every URL in an email cannot unsubscribe anyone.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
    try {
        const email = readNewsletterToken('unsubscribe', request.nextUrl.searchParams.get('token') ?? '');
        if (!email) {
            return NextResponse.json({ error: 'Invalid link' }, { status: 400 });
        }
        await unsubscribeNewsletter(email);
        return NextResponse.json({ message: 'Unsubscribed' });
    } catch (error) {
        console.log(error);
        return NextResponse.json({ error: 'Could not unsubscribe' }, { status: 500 });
    }
}
