'use client';

import { FormEvent, ReactElement, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { URL_GAME_PAGE } from "@/app/_utils/utils";
import { useGames } from "@/app/_hooks";

import "./SuggestionList.css";

/**
 * Show suggestions of game titles and navigate to selected game page when button is clicked.
 */
export function SuggestionList({ options }: { options: string[] }): ReactElement {
    const [message, setMessage] = useState<string>("");
    const searchRef = useRef<HTMLInputElement>(null);
    const router = useRouter();
    const { getGameByTitle, isLoading, loadError, reloadGames } = useGames();

    /** Runs for both the View button and Enter in the text field. */
    function viewGame(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        const title = searchRef.current?.value.trim();
        if (!title) {
            setMessage("Please enter a title");
            return;
        }

        if (loadError) {            // there is nothing to look the title up in, so try to fetch the games again
            setMessage("Could not load games. Please try again.");
            reloadGames();
            return;
        }

        const game = getGameByTitle(title);
        if (!game) {
            setMessage(`${title} is not a valid title`);
            return;
        }

        setMessage("");
        router.push(URL_GAME_PAGE + `/${game.id}`);
    }

    return (
        <form id="suggestion-search" onSubmit={viewGame}>
            <input
                id="gameSearch"
                name="gameSearch"
                type="text"
                list="suggestions"
                ref={searchRef}
                placeholder="Game Title"
            />

            <datalist id="suggestions">
                {
                    options.map((title: string) => <option value={title} key={title} />)
                }
            </datalist>

            <section className="button-container">
                {/* Disabled while the games load, which also stops Enter from submitting */}
                <button id="viewButton" type="submit" className="arrowButton" disabled={isLoading}> <h2>{isLoading ? "Loading" : "View"}</h2> <img src="/arrow-right-bg.png" alt="" /> </button>
            </section>

            { message.length > 0 ? <h2 role="alert" className="message-failure"> {message} </h2> : <></> }
        </form>
    );
}