import { z } from 'zod';
import type { ChatMessage} from './types';
import { MAX_QUESTION_LENGTH } from './types';

/** Only the latest messages are sent to the model, to save tokens. */
const HISTORY_LENGTH = 6;
const MAX_HISTORY_MESSAGE_LENGTH = 1200;

const requestSchema = z.object({
    messages: z.array(z.object({
        role: z.enum(['user', 'assistant']),          // a 'system' message from the browser must never get through
        content: z.string().trim().min(1).max(10_000)
    })).min(1).max(100)
});

/** The messages to send to the model, or null if the request body is not a valid conversation ending in a question. */
export function readMessages(body: unknown): ChatMessage[] | null {
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
        return null;
    }

    const messages = parsed.data.messages.slice(-HISTORY_LENGTH);
    const question = messages[messages.length - 1];
    if (question.role !== 'user' || question.content.length > MAX_QUESTION_LENGTH) {
        return null;
    }

    return messages.map(({ role, content }) => ({ role, content: content.slice(0, MAX_HISTORY_MESSAGE_LENGTH) }));
}

const gameSchema = z.object({ gameId: z.int().positive() });

/** The id of the game whose page the visitor is on, if the request has a valid one. */
export function readGameId(body: unknown): number | undefined {
    return gameSchema.safeParse(body).data?.gameId;
}
