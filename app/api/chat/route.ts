import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { auth } from '@/app/auth';
import { QUOTA_MESSAGE, streamAnswer, FAILURE_MESSAGE } from '@/app/_chat/answer';
import { removeLatestAuthAttempt } from '@/app/_db/auth-attempts-db';
import { readGameId, readMessages } from '@/app/_chat/request';
import type { RateLimit } from '@/app/_utils/rate-limit';
import { getClientIp, isRateLimited } from '@/app/_utils/rate-limit';

const HOUR_MS = 60 * 60 * 1000;
const MAX_QUESTIONS_PER_IP_PER_HOUR = 10;
const MAX_QUESTIONS_PER_DAY = 100;              // for all visitors together, to stay within the free quota

function failure(message: string, status: number): NextResponse {
    return NextResponse.json({ message }, { status });
}

/** The signed-in user's id. The chat works without an account, so a failed lookup only means no collection. */
async function getUserId(): Promise<string | undefined> {
    try {
        const session = await auth.api.getSession({ headers: await headers() });
        return session?.user.id;
    } catch (error) {
        console.error(error);
        return undefined;
    }
}

export async function POST(request: Request): Promise<Response> {
    if (!process.env.GROQ_API_KEY) {
        return failure('The chat is not available', 503);
    }

    // Requiring JSON means that other sites cannot post here from their visitors' browsers
    if (!request.headers.get('content-type')?.startsWith('application/json')) {
        return failure('Invalid request', 415);
    }

    const body: unknown = await request.json().catch(() => null);
    const messages = readMessages(body);
    if (!messages) {
        return failure('Invalid request', 400);
    }

    let ip: string | null = null;
    try {
        ip = await getClientIp();
        const limits: RateLimit[] = [{ key: 'all', max: MAX_QUESTIONS_PER_DAY, windowMs: 24 * HOUR_MS }];
        if (ip) {
            limits.push({ key: `ip:${ip}`, max: MAX_QUESTIONS_PER_IP_PER_HOUR, windowMs: HOUR_MS });
        }
        if (await isRateLimited('chat', limits)) {
            return failure(QUOTA_MESSAGE, 429);
        }
    } catch (error) {
        console.error(error);
        return failure(FAILURE_MESSAGE, 500);
    }

    const answer = streamAnswer(messages, {
        signal: request.signal,
        userId: await getUserId(),
        gameId: readGameId(body),
        // A failed question is not counted against the visitor. It stays in the count for everyone, which is what
        // stops someone who can make questions fail from asking without end
        onFailure: ip ? () => removeLatestAuthAttempt('chat', `ip:${ip}`) : undefined
    });

    return new Response(answer, {
        headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' }
    });
}
