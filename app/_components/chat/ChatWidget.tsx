'use client';

import Link from "next/link";
import type { FormEvent, ReactElement} from "react";
import { useEffect, useRef, useState } from "react";
import type { ChatEvent, ChatGame, ChatMessage, ChatSource} from "@/app/_chat/types";
import { MAX_QUESTION_LENGTH } from "@/app/_chat/types";
import { URL_GAME_PAGE, URL_SEARCH_PAGE } from "@/app/_utils/utils";
import { useIsAuthenticated } from "@/app/_auth/client-functions";

import "./ChatWidget.css";

type Entry = ChatMessage & { games?: ChatGame[]; sources?: ChatSource[]; failed?: boolean };

const GENERIC_ERROR = "Something went wrong. Try again, or use the search page.";

/** Links are shown for the games that were looked up and are also named in the answer. */
function mentionedGames({ content, games = [] }: Entry): ChatGame[] {
    const text = content.toLowerCase();
    return games.filter((game, index) =>
        text.includes(game.title.toLowerCase()) && games.findIndex(other => other.id === game.id) === index);
}

/** The model is told to answer in plain text, but sometimes still marks words as bold, which would show as asterisks. */
function plainText({ role, content }: Entry): string {
    return role === "assistant" ? content.replaceAll("**", "") : content;
}

/** A button in the corner that opens a chat about the NES, the games in the catalog and the site. The conversation is not saved. */
export function ChatWidget(): ReactElement {
    const [isOpen, setIsOpen] = useState<boolean>(false);
    const [entries, setEntries] = useState<Entry[]>([]);
    const [question, setQuestion] = useState<string>("");
    const [isWaiting, setIsWaiting] = useState<boolean>(false);
    const logRef = useRef<HTMLDivElement>(null);
    const isSignedIn = useIsAuthenticated();
    const [wasSignedIn, setWasSignedIn] = useState<boolean>(isSignedIn);

    // Answers can describe the user's collection, so they are removed when the user signs out
    if (isSignedIn !== wasSignedIn) {
        setWasSignedIn(isSignedIn);
        if (!isSignedIn) {
            setEntries([]);
        }
    }

    useEffect(() => {
        logRef.current?.scrollTo?.({ top: logRef.current.scrollHeight });
    }, [entries, isOpen]);

    function updateAnswer(change: (answer: Entry) => Entry): void {
        // There is nothing to update if the conversation has been cleared
        setEntries(current => current.length ? [...current.slice(0, -1), change(current[current.length - 1])] : current);
    }

    function showEvent(event: ChatEvent): void {
        if (event.type === "text") {
            updateAnswer(answer => ({ ...answer, content: answer.content + event.text }));
        } else if (event.type === "games") {
            updateAnswer(answer => ({ ...answer, games: [...answer.games ?? [], ...event.games] }));
        } else if (event.type === "sources") {
            updateAnswer(answer => ({ ...answer, sources: event.sources }));
        } else {
            updateAnswer(answer => ({ ...answer, content: event.message, failed: true }));
        }
    }

    async function ask(submit: FormEvent): Promise<void> {
        submit.preventDefault();
        const content = question.trim();
        if (!content || isWaiting) {
            return;
        }

        // Error messages are not part of the conversation
        const history = [...entries.filter(entry => !entry.failed && entry.content), { role: "user" as const, content }]
            .map(({ role, content }) => ({ role, content }));
        setEntries(current => [...current, { role: "user", content }, { role: "assistant", content: "" }]);
        setQuestion("");
        setIsWaiting(true);

        try {
            const response = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ messages: history.slice(-6) })
            });

            if (!response.ok || !response.body) {
                const body = await response.json().catch(() => null);
                showEvent({ type: "error", message: body?.message ?? GENERIC_ERROR });
                return;
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";
            for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
                buffer += decoder.decode(chunk.value, { stream: true });
                const lines = buffer.split("\n");
                buffer = lines.pop() ?? "";             // the last line is not complete yet
                lines.filter(line => line).forEach(line => showEvent(JSON.parse(line)));
            }
        } catch (error) {
            console.log(error);
            showEvent({ type: "error", message: GENERIC_ERROR });
        } finally {
            setIsWaiting(false);
        }
    }

    if (!isOpen) {
        return (
            <button type="button" className="chat-toggle" onClick={() => setIsOpen(true)} aria-label="Open the game chat">
                <span className="material-symbols-outlined" aria-hidden="true">forum</span>
            </button>
        );
    }

    return (
        <section className="chat" aria-label="Game chat" onKeyDown={event => event.key === "Escape" && setIsOpen(false)}>
            {/* Not a header element, since the styles of the site's header would move it */}
            <div className="chat__header">
                <h2 className="chat__title">Game chat</h2>
                <button type="button" className="chat__close" onClick={() => setIsOpen(false)} aria-label="Close the game chat">
                    <span className="material-symbols-outlined" aria-hidden="true">close</span>
                </button>
            </div>

            <div className="chat__log" ref={logRef} role="log" aria-busy={isWaiting}>
                <p className="chat__notice">
                    Ask for a recommendation, describe a game you are trying to remember, or ask about the console. Answers are written by an AI and can be
                    wrong. Your messages are sent to Groq, so do not include personal information.
                    {isSignedIn && " If you ask about your collection, the titles in it are sent too."}
                </p>
                {entries.map((entry, index) =>
                    <div key={index} className={`chat__message chat__message--${entry.role}${entry.failed ? " chat__message--failed" : ""}`}>
                        <p>{plainText(entry) || "Searching…"}</p>
                        {entry.failed && <Link href={URL_SEARCH_PAGE} className="chat__link">Go to search</Link>}
                        {mentionedGames(entry).length > 0 &&
                            <ul className="chat__games">
                                {mentionedGames(entry).map(game =>
                                    <li key={game.id}><Link href={`${URL_GAME_PAGE}/${game.id}`} className="chat__link">{game.title}</Link></li>)}
                            </ul>
                        }
                        {!entry.failed && entry.sources &&
                            <ul className="chat__games" aria-label="Read more">
                                {entry.sources.map(source =>
                                    <li key={source.href}><Link href={source.href} className="chat__link">{source.title}</Link></li>)}
                            </ul>
                        }
                    </div>
                )}
            </div>

            <form className="chat__form" onSubmit={event => void ask(event)}>
                <input
                    className="chat__input"
                    value={question}
                    onChange={event => setQuestion(event.target.value)}
                    maxLength={MAX_QUESTION_LENGTH}
                    placeholder="Your question"
                    aria-label="Your question"
                    autoFocus
                />
                <button type="submit" className="chat__send" disabled={isWaiting || !question.trim()}>Send</button>
            </form>
        </section>
    );
}
