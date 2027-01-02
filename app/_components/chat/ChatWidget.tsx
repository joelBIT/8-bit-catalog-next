'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { FormEvent, ReactElement} from "react";
import { useEffect, useRef, useState } from "react";
import type { ChatEvent } from "@/app/_chat/types";
import { MAX_QUESTION_LENGTH, SILENCE_TIMEOUT_MS, TIMEOUT_MESSAGE } from "@/app/_chat/types";
import { URL_GAME_PAGE, URL_SEARCH_PAGE } from "@/app/_utils/utils";
import { useSessionUserId } from "@/app/_auth/client-functions";

import type { Entry } from "./conversation";
import { loadConversation, saveConversation } from "./conversation";
import { mentionedGames } from "./mentionedGames";
import { useVisibleArea } from "./useVisibleArea";

import "./ChatWidget.css";

const GENERIC_ERROR = "Something went wrong. Try again, or use the search page.";

/** The same width as where the site changes to its mobile layout. The chat then covers most of the screen. */
const SMALL_SCREEN = "(max-width: 700px)";

/** Why a request was aborted, to tell the visitor's own stop from a timeout. */
const STOPPED = "stopped";

const isSmallScreen = (): boolean => !!window.matchMedia?.(SMALL_SCREEN).matches;

/** How close to the end of the conversation, in pixels, still counts as being at the end. */
const END_MARGIN = 40;

/** Questions to start from, which show what the chat can do. */
function starterQuestions(onGamePage: boolean, isSignedIn: boolean): string[] {
    return [
        ...onGamePage
            ? ["Tell me about this game", "Recommend games like this one"]
            : ["Recommend a two-player game", "I am trying to remember a game", "How did the NES draw graphics?"],
        ...isSignedIn ? ["Recommend games based on my collection"] : []
    ];
}

/** The model is told to answer in plain text, but sometimes still marks words as bold, which would show as asterisks. */
function plainText({ role, content }: Entry): string {
    return role === "assistant" ? content.replaceAll("**", "") : content;
}

/** A button in the corner that opens a chat about the NES, the games in the catalog and the site. */
export function ChatWidget(): ReactElement {
    const [isOpen, setIsOpen] = useState<boolean>(false);
    const [entries, setEntries] = useState<Entry[]>([]);
    const [question, setQuestion] = useState<string>("");
    const [isWaiting, setIsWaiting] = useState<boolean>(false);
    const logRef = useRef<HTMLDivElement>(null);
    const toggleRef = useRef<HTMLButtonElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const closeRef = useRef<HTMLButtonElement>(null);
    const returnFocusRef = useRef<boolean>(false);
    const followRef = useRef<boolean>(true);          // false while the user has scrolled up to read
    const controllerRef = useRef<AbortController>(null);
    const userId = useSessionUserId();
    const isSignedIn = !!userId;
    const [knownUser, setKnownUser] = useState<string | null | undefined>(undefined);
    const gamePage = usePathname()?.match(new RegExp(`^${URL_GAME_PAGE}/(\\d+)$`));
    const gameId = gamePage ? Number(gamePage[1]) : undefined;
    const visibleArea = useVisibleArea(isOpen);

    // When it is known who the visitor is, the saved conversation is brought back. Answers can describe the user's
    // collection, so they are removed when the user signs out
    if (userId !== undefined && userId !== knownUser) {
        setKnownUser(userId);
        if (knownUser === undefined) {
            const saved = loadConversation(userId);
            setEntries(current => current.length ? current : saved);
        } else if (knownUser !== null) {
            setEntries([]);
        }
    }

    useEffect(() => {
        if (knownUser !== undefined) {
            saveConversation(knownUser, entries);
        }
    }, [entries, knownUser]);

    useEffect(() => {
        if (followRef.current) {
            logRef.current?.scrollTo?.({ top: logRef.current.scrollHeight });
        }
    }, [entries, isOpen, visibleArea]);          // the end stays in view when the keyboard shrinks the chat

    // The button that opens the chat only exists while it is closed, so it gets focus after it has appeared
    useEffect(() => {
        if (!isOpen && returnFocusRef.current) {
            returnFocusRef.current = false;
            toggleRef.current?.focus();
        }
    }, [isOpen]);

    function close(): void {
        returnFocusRef.current = true;
        setIsOpen(false);
    }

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
            // What has already been answered is kept, and the error is shown after it
            updateAnswer(answer => ({ ...answer, error: event.message }));
        }
    }

    /** Closes the chat on small screens, where it would hide the page that was asked for. */
    function showPage(): void {
        if (isSmallScreen()) {
            setIsOpen(false);
        }
    }

    function submitQuestion(submit: FormEvent): void {
        submit.preventDefault();
        void ask(question.trim());
    }

    function stop(): void {
        controllerRef.current?.abort(STOPPED);
        // The button disappears. On phones, focusing the field would open the keyboard
        if (!isSmallScreen()) {
            inputRef.current?.focus();
        }
    }

    function startOver(): void {
        controllerRef.current?.abort(STOPPED);
        setEntries([]);
        followRef.current = true;
        // The button disappears. On phones, focusing the field would open the keyboard
        (isSmallScreen() ? closeRef : inputRef).current?.focus();
    }

    async function ask(content: string): Promise<void> {
        if (!content || isWaiting) {
            return;
        }

        // Error messages are not part of the conversation
        const history = [...entries.filter(entry => !entry.error && entry.content), { role: "user" as const, content }]
            .map(({ role, content }) => ({ role, content }));
        setEntries(current => [...current, { role: "user", content }, { role: "assistant", content: "", pending: true }]);
        setQuestion("");
        setIsWaiting(true);
        followRef.current = true;
        // The button that was pressed is removed or disabled. On phones, focusing the field would open the keyboard
        if (!isSmallScreen()) {
            inputRef.current?.focus();
        }

        // Gives up if nothing arrives for a while, so that a stalled request cannot lock the chat
        const controller = new AbortController();
        controllerRef.current = controller;
        let timer = setTimeout(() => controller.abort(), SILENCE_TIMEOUT_MS);

        try {
            const response = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ messages: history.slice(-6), gameId }),
                signal: controller.signal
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
                clearTimeout(timer);
                timer = setTimeout(() => controller.abort(), SILENCE_TIMEOUT_MS);
                buffer += decoder.decode(chunk.value, { stream: true });
                const lines = buffer.split("\n");
                buffer = lines.pop() ?? "";             // the last line is not complete yet
                lines.filter(line => line).forEach(line => showEvent(JSON.parse(line)));
            }
        } catch (error) {
            console.log(error);
            if (controller.signal.reason === STOPPED) {
                updateAnswer(answer => ({ ...answer, stopped: true }));
            } else {
                showEvent({ type: "error", message: controller.signal.aborted ? TIMEOUT_MESSAGE : GENERIC_ERROR });
            }
        } finally {
            clearTimeout(timer);
            updateAnswer(answer => ({ ...answer, pending: false }));
            setIsWaiting(false);
        }
    }

    if (!isOpen) {
        return (
            <button type="button" className="chat-toggle" ref={toggleRef} onClick={() => { followRef.current = true; setIsOpen(true); }} aria-label="Open the game chat">
                <span className="material-symbols-outlined" aria-hidden="true">forum</span>
            </button>
        );
    }

    return (
        <section className="chat" style={visibleArea} aria-label="Game chat" onKeyDown={event => event.key === "Escape" && close()}>
            {/* Not a header element, since the styles of the site's header would move it */}
            <div className="chat__header">
                <h2 className="chat__title">Game chat</h2>
                <div className="chat__actions">
                    {entries.length > 0 &&
                        <button type="button" className="chat__action" onClick={startOver} aria-label="New conversation" title="New conversation">
                            <span className="material-symbols-outlined" aria-hidden="true">add_comment</span>
                        </button>
                    }
                    <button
                        ref={closeRef}
                        type="button"
                        className="chat__action"
                        onClick={close}
                        aria-label="Close the game chat"
                        autoFocus={isSmallScreen()}         // keeps focus in the chat without opening the keyboard
                    >
                        <span className="material-symbols-outlined" aria-hidden="true">close</span>
                    </button>
                </div>
            </div>

            <div
                className="chat__log"
                ref={logRef}
                role="log"
                aria-busy={isWaiting}
                onScroll={({ currentTarget: log }) => followRef.current = log.scrollHeight - log.scrollTop - log.clientHeight < END_MARGIN}
            >
                <p className="chat__notice">
                    Ask for a recommendation, describe a game you are trying to remember, or ask about the console. Answers are written by an AI and can be
                    wrong. Your messages are sent to Groq, so do not include personal information.
                    {isSignedIn && " If you ask about your collection, the titles in it are sent too."}
                    {" The conversation is kept in this browser tab until you close it."}
                </p>
                {entries.length === 0 &&
                    <ul className="chat__starters" aria-label="Example questions">
                        {starterQuestions(gameId !== undefined, isSignedIn).map(starter =>
                            <li key={starter}><button type="button" className="chat__starter" onClick={() => void ask(starter)}>{starter}</button></li>)}
                    </ul>
                }
                {entries.map((entry, index) =>
                    <div key={index} className={`chat__message chat__message--${entry.role}`}>
                        {entry.content && <p>{plainText(entry)}</p>}
                        {!entry.content && entry.pending && !entry.error && <p>Searching…</p>}
                        {entry.stopped && <p className="chat__stopped">Stopped.</p>}
                        {entry.error && <p className="chat__error">{entry.error}</p>}
                        {entry.error && <Link href={URL_SEARCH_PAGE} className="chat__link" onClick={showPage}>Go to search</Link>}
                        {mentionedGames(entry.content, entry.games ?? []).length > 0 &&
                            <ul className="chat__games">
                                {mentionedGames(entry.content, entry.games ?? []).map(game =>
                                    <li key={game.id}><Link href={`${URL_GAME_PAGE}/${game.id}`} className="chat__link" onClick={showPage}>{game.title}</Link></li>)}
                            </ul>
                        }
                        {!entry.error && entry.sources &&
                            <ul className="chat__games" aria-label="Read more">
                                {entry.sources.map(source =>
                                    <li key={source.href}><Link href={source.href} className="chat__link" onClick={showPage}>{source.title}</Link></li>)}
                            </ul>
                        }
                    </div>
                )}
            </div>

            <form className="chat__form" onSubmit={submitQuestion}>
                <input
                    ref={inputRef}
                    className="chat__input"
                    value={question}
                    onChange={event => setQuestion(event.target.value)}
                    maxLength={MAX_QUESTION_LENGTH}
                    placeholder="Your question"
                    aria-label="Your question"
                    autoFocus={!isSmallScreen()}       // on phones the keyboard would cover the example questions
                />
                {/* Keys keep these apart, so that a press on Stop cannot turn into a press on Send */}
                {isWaiting
                    ? <button key="stop" type="button" className="chat__send" onClick={stop}>Stop</button>
                    : <button key="send" type="submit" className="chat__send" disabled={!question.trim()}>Send</button>
                }
            </form>
        </section>
    );
}
