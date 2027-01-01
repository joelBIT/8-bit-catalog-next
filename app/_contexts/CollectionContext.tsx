'use client';

import { createContext, ReactElement, ReactNode, useEffect, useRef, useState } from "react";
import { Game } from "../_db/schema/games";
import { isLocalStorageAvailable } from "@/app/_utils/utils";
import { useRequiredContext } from "../_hooks/useRequiredContext";
import { GamesContext } from "./GamesContext";
import { addFavouriteGamesToDatabaseRequest, addFavouriteGameToDatabaseRequest, deleteFavouriteGameFromDatabaseRequest, getFavouritesRequest } from "@/app/_client/client";
import { authClient } from "../auth-client";

export interface CollectionContextProvider {
    favouritesList: Game[];
    isLoading: boolean;
    loadError: boolean;                     // the account's favourites could not be fetched
    saveError: string;                      // why the latest change was undone, or ''
    reloadFavourites: () => void;
    dismissSaveError: () => void;
    addFavouriteGame: (game: Game) => void;
    removeFavouriteGame: (game: Game) => void;
    isFavourite: (gameId: number) => boolean;
}

/** The unfinished database requests for one game. */
type PendingSave = {
    queue: Promise<void>;       // requests are sent one at a time, so they reach the server in the order they were made
    saved: boolean;             // whether the database has the game as a favourite, as far as we know
    latest: number;             // the number of the newest request
};

const STORAGE_KEY = 'favouriteGames';

/** The ids of the games picked while not logged in. Returns [] if storage is unavailable or corrupt. */
function readGuestIds(): number[] {
    if (!isLocalStorageAvailable()) {
        return [];
    }
    try {
        const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
        if (!Array.isArray(stored)) {
            return [];
        }
        // Whole game objects were stored earlier, so the id is taken from those. Ids have also been stored as text
        const ids = stored.map(item => Number(typeof item === 'object' ? item?.id : item));
        return [...new Set(ids.filter(id => Number.isInteger(id) && id > 0))];
    } catch {
        return [];
    }
}

function writeGuestIds(ids: number[]): void {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    } catch (error) {
        console.log(error);             // e.g. storage is full or blocked. An error thrown here would break the page
    }
}

export const CollectionContext = createContext<CollectionContextProvider | undefined>(undefined);

/**
 * Favourite games are kept in a database for users with active sessions. Otherwise their ids are kept in localStorage, and
 * the games are looked up in the list of all games, so that they are always up to date. At login they are moved to the
 * account. If local storage is not available, a guest's collection is only stored in this Context.
 */
export function CollectionProvider({ children }: { children: ReactNode }): ReactElement {
    const [accountGames, setAccountGames] = useState<Game[]>([]);
    const [guestIds, setGuestIds] = useState<number[]>([]);
    const { games, isLoading: gamesLoading, loadError: gamesFailed, reloadGames } = useRequiredContext(GamesContext, "CollectionProvider", "GamesProvider");
    const [loadedFor, setLoadedFor] = useState<boolean | null>(null);       // which login state the list was loaded for
    const [loadError, setLoadError] = useState<boolean>(false);
    const [saveError, setSaveError] = useState<string>('');
    const [loadAttempt, setLoadAttempt] = useState<number>(0);
    const pendingSaves = useRef(new Map<number, PendingSave>());         // replaced on log in and log out
    const { data: session, isPending } = authClient.useSession();
    const isLoggedIn = !!session;           // a boolean is stable; the session object may change identity on refresh

    const favouritesList = isLoggedIn ? accountGames : sortFavourites(games.filter(game => guestIds.includes(game.id)));
    const needsGames = !isLoggedIn && guestIds.length > 0;      // a guest's list cannot be shown without them

    // Loading until the session is known and the list for that login state has arrived.
    // Derived, so logging in or out automatically goes back to "loading" for the new list.
    const isLoading = isPending || loadedFor !== isLoggedIn || (needsGames && gamesLoading);

    useEffect(() => {
        if (isPending) {
            return;                         // wait until we know whether there is a session
        }

        // The state is reset here because it follows the session, and localStorage can only be read in the browser
        /* eslint-disable react-hooks/set-state-in-effect */
        pendingSaves.current = new Map();       // results of requests made before a log in or out no longer matter
        setSaveError('');
        setLoadError(false);

        if (!isLoggedIn) {
            setGuestIds(readGuestIds());
            setLoadedFor(false);
            return;
        }

        /* eslint-enable react-hooks/set-state-in-effect */

        let cancelled = false;                  // If a user logs out while a request is still in flight, the late response would otherwise re-populate the list with the account’s favourites after logout.

        async function loadAccountGames(): Promise<void> {
            // Games picked before logging in are moved to the account first, so that the list below includes them
            const picked = readGuestIds();
            let merged = true;
            if (picked.length > 0) {
                merged = await addFavouriteGamesToDatabaseRequest(picked);
                if (merged) {               // removed from storage, or a game removed from the account would come back
                    writeGuestIds(readGuestIds().filter(id => !picked.includes(id)));
                }
            }

            const loaded = await getFavouritesRequest();
            if (cancelled) {
                return;
            }
            if (!merged) {
                setSaveError('Could not add the games you picked before logging in to your account. They are kept in this browser.');
            }
            if (loaded) {
                setAccountGames(loaded);
            } else {
                setLoadError(true);
            }
            setLoadedFor(true);
        }

        setAccountGames([]);
        void loadAccountGames();

        return () => { cancelled = true; };
    }, [isLoggedIn, isPending, loadAttempt]);

    function reloadFavourites(): void {
        if (!isLoggedIn) {
            reloadGames();
            return;
        }
        setLoadedFor(null);                     // back to "loading"
        setLoadAttempt(attempt => attempt + 1);
    }

    function dismissSaveError(): void {
        setSaveError('');
    }

    function sortFavourites(favourites: Game[]): Game[] {
        return favourites.sort((a, b) => a.title.localeCompare(b.title));
    }

    /**
     * Applies a change to the latest ids and saves them in localStorage. The functions below may be called from a
     * timer, when the state they can see is out of date, so the change is made with a functional update.
     */
    function updateGuestIds(change: (current: number[]) => number[]): void {
        setGuestIds(current => {
            const ids = change(current);
            writeGuestIds(ids);             // safe to repeat: React may run this twice
            return ids;
        });
    }

    function withGame(games: Game[], game: Game): Game[] {
        return games.some(favourite => favourite.id === game.id) ? games : sortFavourites([...games, game]);
    }

    function withoutGame(games: Game[], game: Game): Game[] {
        return games.filter(favourite => favourite.id !== game.id);
    }

    /**
     * Saves a change that is already shown on screen. When the last request for the game has finished and the database
     * does not agree with the screen, the screen is changed back and the user is told.
     */
    function saveFavourite(game: Game, favourite: boolean): void {
        const saves = pendingSaves.current;
        const save = saves.get(game.id) ?? { queue: Promise.resolve(), saved: !favourite, latest: 0 };
        saves.set(game.id, save);
        const number = ++save.latest;
        setSaveError('');

        save.queue = save.queue.then(async () => {
            const request = favourite ? addFavouriteGameToDatabaseRequest : deleteFavouriteGameFromDatabaseRequest;
            if (await request(game.id)) {
                save.saved = favourite;
            }

            if (pendingSaves.current !== saves || save.latest !== number) {
                return;                 // logged in or out, or a newer request for this game decides
            }
            saves.delete(game.id);

            if (save.saved !== favourite) {
                setAccountGames(current => save.saved ? withGame(current, game) : withoutGame(current, game));
                setSaveError(favourite
                    ? `Could not add ${game.title} to your collection. Please try again.`
                    : `Could not remove ${game.title} from your collection. Please try again.`);
            }
        });
    }

    /**
     * Adds a game as a favourite, in the database for a logged in user and otherwise in localStorage.
     */
    function addFavouriteGame(game: Game): void {
        if (isFavourite(game.id)) {
            return;
        }

        if (isLoggedIn) {
            setAccountGames(current => withGame(current, game));
            saveFavourite(game, true);
        } else {
            updateGuestIds(current => current.includes(game.id) ? current : [...current, game.id]);
        }
    }

    /**
     * Removes a game from the favourites, in the database for a logged in user and otherwise in localStorage.
     */
    function removeFavouriteGame(game: Game): void {
        if (isLoggedIn) {
            setAccountGames(current => withoutGame(current, game));
            saveFavourite(game, false);
        } else {
            updateGuestIds(current => current.filter(id => id !== game.id));
        }
    }

    function isFavourite(gameId: number): boolean {
        return isLoggedIn ? accountGames.some(favourite => favourite.id === gameId) : guestIds.includes(gameId);
    }

    return (
        <CollectionContext.Provider value={{ favouritesList, isLoading, loadError: loadError || (needsGames && gamesFailed), saveError, reloadFavourites, dismissSaveError, addFavouriteGame, removeFavouriteGame, isFavourite }}>
            { children }
        </CollectionContext.Provider>
    );
}
