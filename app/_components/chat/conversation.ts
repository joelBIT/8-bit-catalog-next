import type { ChatGame, ChatMessage, ChatSource } from "@/app/_chat/types";

export type Entry = ChatMessage & {
    games?: ChatGame[];
    sources?: ChatSource[];
    error?: string;
    /** The answer is still being written. */
    pending?: boolean;
    /** The answer was not finished, since the visitor stopped it or left the page. */
    stopped?: boolean;
};

const STORAGE_KEY = "chat";

/*
 * The conversation is kept in sessionStorage, which survives a reload but is emptied when the tab is closed. The storage
 * can be unavailable, for example when it is blocked, and then the conversation is simply not kept.
 */

/**
 * The saved conversation, if the user may see it. A conversation held while signed in can describe the user's collection,
 * so it is only given back to the same user. One held as a guest is also kept after signing in.
 */
export function loadConversation(userId: string | null): Entry[] {
    try {
        const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as { owner: string | null; entries: Entry[] } | null;
        if (!saved || !Array.isArray(saved.entries) || (saved.owner !== null && saved.owner !== userId)) {
            return [];
        }
        // Nothing more will arrive for an answer that was being written when the page was left
        return saved.entries.map(entry => entry.pending ? { ...entry, pending: false, stopped: true } : entry);
    } catch (error) {
        console.log(error);
        return [];
    }
}

export function saveConversation(owner: string | null, entries: Entry[]): void {
    try {
        if (entries.length > 0) {
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ owner, entries }));
        } else {
            sessionStorage.removeItem(STORAGE_KEY);
        }
    } catch (error) {
        console.log(error);
    }
}
