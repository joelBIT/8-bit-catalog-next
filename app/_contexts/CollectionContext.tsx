'use client';

import { createContext, ReactElement, ReactNode, useEffect, useRef, useState } from "react";
import { Game } from "../_db/schema/games";
import { isLocalStorageAvailable } from "@/app/_utils/utils";
import { addFavouriteGameToDatabaseRequest, deleteFavouriteGameFromDatabaseRequest, getFavouritesRequest } from "@/app/_client/client";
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

export const CollectionContext = createContext<CollectionContextProvider | undefined>(undefined);

/**
 * Favourite games are kept in a database for users with active sessions. Localstorage is used if there is no active session.
 * If local storage is not available, the colelction of games are only temporarily stored in this Context's favouritesList variable.
 */
export function CollectionProvider({ children }: { children: ReactNode }): ReactElement {
    const [favouritesList, setFavouritesList] = useState<Game[]>([]);
    const [loadedFor, setLoadedFor] = useState<boolean | null>(null);       // which login state the list was loaded for
    const [loadError, setLoadError] = useState<boolean>(false);
    const [saveError, setSaveError] = useState<string>('');
    const [loadAttempt, setLoadAttempt] = useState<number>(0);
    const pendingSaves = useRef(new Map<number, PendingSave>());         // replaced on log in and log out
    const { data: session, isPending } = authClient.useSession();
    const isLoggedIn = !!session;           // a boolean is stable; the session object may change identity on refresh
    const STORAGE_KEY = 'favouriteGames';

    // Loading until the session is known and the list for that login state has arrived.
    // Derived, so logging in or out automatically goes back to "loading" for the new list.
    const isLoading = isPending || loadedFor !== isLoggedIn;

    useEffect(() => {
        if (isPending) {
            return;                         // wait until we know whether there is a session
        }

        pendingSaves.current = new Map();       // results of requests made before a log in or out no longer matter
        setSaveError('');
        setLoadError(false);

        if (!isLoggedIn) {
            setFavouritesList(readGuestFavourites());
            setLoadedFor(false);
            return;
        }

        let cancelled = false;                  // If a user logs out while getFavouritesRequest is still in flight, the late response would otherwise re-populate the list with the account’s favourites after logout.
        setFavouritesList([]);                  // the guest's games must not be shown as the account's
        getFavouritesRequest().then(games => {
            if (cancelled) {
                return;
            }
            if (games) {
                setFavouritesList(games);
            } else {
                setLoadError(true);
            }
            setLoadedFor(true);
        });

        return () => { cancelled = true; };
    }, [isLoggedIn, isPending, loadAttempt]);

    function reloadFavourites(): void {
        setLoadedFor(null);                     // back to "loading"
        setLoadAttempt(attempt => attempt + 1);
    }

    function dismissSaveError(): void {
        setSaveError('');
    }

    /** 
     * Reads the guest's favourites from localStorage. Returns [] if unavailable or corrupt. 
     */
    function readGuestFavourites(): Game[] {
        if (!isLocalStorageAvailable()) {
            return [];
        }
        try {
            const games = localStorage.getItem(STORAGE_KEY);
            if (games) {
                return JSON.parse(games);
            }
            localStorage.setItem(STORAGE_KEY, '[]');        // Create storage since it did not exist
        } catch {
            return [];
        }

        return [];
    }

    function sortFavourites(favourites: Game[]): Game[] {
        return favourites.sort((a, b) => a.title.localeCompare(b.title));
    }

    /**
     * Applies a change to the latest list, and saves it in localStorage for guests. The functions below may be called
     * from a timer, when the favouritesList they can see is out of date, so the change is made with a functional update.
     */
    function updateFavourites(change: (current: Game[]) => Game[]): void {
        const isGuest = !isLoggedIn;
        if (isGuest && !isLocalStorageAvailable()) {
            return;
        }

        setFavouritesList(current => {
            const games = change(current);
            if (isGuest) {
                try {
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(games));      // safe to repeat: React may run this twice
                } catch (error) {
                    console.log(error);             // e.g. storage is full. An error thrown here would break the page
                }
            }
            return games;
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
                setFavouritesList(current => save.saved ? withGame(current, game) : withoutGame(current, game));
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
        if (favouritesList.some(favourite => favourite.id === game.id)) {
            return;
        }

        updateFavourites(current => withGame(current, game));

        if (isLoggedIn) {
            saveFavourite(game, true);
        }
    }

    /**
     * Removes a game from the favourites, in the database for a logged in user and otherwise in localStorage.
     */
    function removeFavouriteGame(game: Game): void {
        updateFavourites(current => withoutGame(current, game));

        if (isLoggedIn) {
            saveFavourite(game, false);
        }
    }

    function isFavourite(gameId: number): boolean {
        return favouritesList.some((favourite: { id: number; }) => favourite.id === gameId);
    }

    return (
        <CollectionContext.Provider value={{ favouritesList, isLoading, loadError, saveError, reloadFavourites, dismissSaveError, addFavouriteGame, removeFavouriteGame, isFavourite }}>
            { children }
        </CollectionContext.Provider>
    );
}
