export const MAX_QUESTION_LENGTH = 500;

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
