'use client';

import { createContext, ReactElement, ReactNode, useEffect, useState } from "react";
import { Game } from "../_db/schema/games";
import { isLocalStorageAvailable } from "@/app/_utils/utils";
import { addFavouriteGameToDatabaseRequest, deleteFavouriteGameFromDatabaseRequest, getFavouritesRequest } from "@/app/_client/client";
import { authClient } from "../auth-client";

export interface CollectionContextProvider {
    favouritesList: Game[];
    isLoading: boolean;
    addFavouriteGame: (game: Game) => void;
    removeFavouriteGame: (game: Game) => void;
    isFavourite: (gameId: number) => boolean;
}

export const CollectionContext = createContext<CollectionContextProvider | undefined>(undefined);

/**
 * Favourite games are kept in a database for users with active sessions. Localstorage is used if there is no active session.
 * If local storage is not available, the colelction of games are only temporarily stored in this Context's favouritesList variable.
 */
export function CollectionProvider({ children }: { children: ReactNode }): ReactElement {
    const [favouritesList, setFavouritesList] = useState<Game[]>([]);
    const [loadedFor, setLoadedFor] = useState<boolean | null>(null);       // which login state the list was loaded for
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

        if (!isLoggedIn) {
            setFavouritesList(readGuestFavourites());
            setLoadedFor(false);
            return;
        }

        let cancelled = false;                  // If a user logs out while getFavouritesRequest is still in flight, the late response would otherwise re-populate the list with the account’s favourites after logout.
        getFavouritesRequest().then(games => {
            if (cancelled) {
                return;
            }
            if (games) {
                setFavouritesList(games);
            }
            setLoadedFor(true);
        });

        return () => { cancelled = true; };
    }, [isLoggedIn, isPending]);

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

    /**
     * Adds a game as a favourite, in the database for a logged in user and otherwise in localStorage.
     */
    function addFavouriteGame(game: Game): void {
        if (favouritesList.some(favourite => favourite.id === game.id)) {
            return;
        }

        updateFavourites(current => current.some(favourite => favourite.id === game.id)
            ? current
            : sortFavourites([...current, game]));

        if (isLoggedIn) {
            addFavouriteGameToDatabaseRequest(game.id);
        }
    }

    /**
     * Removes a game from the favourites, in the database for a logged in user and otherwise in localStorage.
     */
    function removeFavouriteGame(game: Game): void {
        updateFavourites(current => current.filter(favourite => favourite.id !== game.id));

        if (isLoggedIn) {
            deleteFavouriteGameFromDatabaseRequest(game.id);
        }
    }

    function isFavourite(gameId: number): boolean {
        return favouritesList.some((favourite: { id: number; }) => favourite.id === gameId);
    }

    return (
        <CollectionContext.Provider value={{ favouritesList, isLoading, addFavouriteGame, removeFavouriteGame, isFavourite }}>
            { children }
        </CollectionContext.Provider>
    );
}
