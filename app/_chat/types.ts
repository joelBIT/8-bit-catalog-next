export const MAX_QUESTION_LENGTH = 500;

/** How long the server lets an answer take in all. */
export const ANSWER_TIMEOUT_MS = 30_000;
/** How long the browser waits for the next part. Longer than the server's limit, so that the server's answer comes first. */
export const SILENCE_TIMEOUT_MS = ANSWER_TIMEOUT_MS + 5_000;

export const TIMEOUT_MESSAGE = 'The answer took too long. Try again.';

export type ChatMessage = { role: 'user' | 'assistant'; content: string };

export type ChatGame = { id: number; title: string };

/** A page with more to read about what was asked. */
export type ChatSource = { title: string; href: string };

/** The answer is streamed as one JSON object per line. */
export type ChatEvent =
    | { type: 'text'; text: string }
    | { type: 'games'; games: ChatGame[] }
    | { type: 'sources'; sources: ChatSource[] }
    | { type: 'error'; message: string };
