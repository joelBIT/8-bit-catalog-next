import { act, renderHook, waitFor } from '@testing-library/react';
import { type ReactNode } from 'react';
import { CollectionProvider } from '../CollectionContext';
import { GamesContext, type GamesContextProvider } from '../GamesContext';
import { useCollection } from '../../_hooks/useCollection';
import { addFavouriteGamesToDatabaseRequest, addFavouriteGameToDatabaseRequest, deleteFavouriteGameFromDatabaseRequest, getFavouritesRequest } from '../../_client/client';
import { authClient } from '../../auth-client';
import { Game } from '../../_db/schema/games';

jest.mock('../../_client/client', () => ({
    addFavouriteGameToDatabaseRequest: jest.fn(),
    addFavouriteGamesToDatabaseRequest: jest.fn(),
    deleteFavouriteGameFromDatabaseRequest: jest.fn(),
    getFavouritesRequest: jest.fn()
}));
jest.mock('../../auth-client', () => ({ authClient: { useSession: jest.fn() } }));

const add = addFavouriteGameToDatabaseRequest as unknown as jest.Mock;
const remove = deleteFavouriteGameFromDatabaseRequest as unknown as jest.Mock;
const merge = addFavouriteGamesToDatabaseRequest as unknown as jest.Mock;
const load = getFavouritesRequest as unknown as jest.Mock;
const useSession = authClient.useSession as unknown as jest.Mock;

const contra = { id: 1, title: 'Contra' } as Game;
const metroid = { id: 2, title: 'Metroid' } as Game;

let games: Partial<GamesContextProvider>;

const wrapper = ({ children }: { children: ReactNode }) =>
    <GamesContext.Provider value={games as GamesContextProvider}>
        <CollectionProvider>{children}</CollectionProvider>
    </GamesContext.Provider>;

const guest = () => useSession.mockReturnValue({ data: null, isPending: false });
const logIn = () => useSession.mockReturnValue({ data: { user: {} }, isPending: false });
const stored = () => JSON.parse(localStorage.getItem('favouriteGames') ?? '[]');

async function setup() {
    const hook = renderHook(() => useCollection(), { wrapper });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    return hook;
}

beforeEach(() => {
    localStorage.clear();
    games = { games: [contra, metroid], isLoading: false, loadError: false, reloadGames: jest.fn() };
    logIn();
    merge.mockResolvedValue(true);
    load.mockResolvedValue([]);
    add.mockResolvedValue(true);
    remove.mockResolvedValue(true);
});

describe('saving favourites', () => {
    it('keeps a game that was saved', async () => {
        const { result } = await setup();

        await act(async () => result.current.addFavouriteGame(contra));

        expect(result.current.isFavourite(1)).toBe(true);
        expect(result.current.saveError).toBe('');
    });

    it('takes back an added game that could not be saved', async () => {
        add.mockResolvedValue(false);
        const { result } = await setup();

        await act(async () => result.current.addFavouriteGame(contra));

        expect(result.current.isFavourite(1)).toBe(false);
        expect(result.current.saveError).toContain('Could not add Contra');
    });

    it('puts back a removed game that could not be deleted', async () => {
        load.mockResolvedValue([contra]);
        remove.mockResolvedValue(false);
        const { result } = await setup();

        await act(async () => result.current.removeFavouriteGame(contra));

        expect(result.current.isFavourite(1)).toBe(true);
        expect(result.current.saveError).toContain('Could not remove Contra');
    });

    it('lets the newest change decide, and sends requests in order', async () => {
        let fail: () => void = () => {};
        add.mockReturnValue(new Promise(resolve => { fail = () => resolve(false); }));
        const { result } = await setup();

        await act(async () => result.current.addFavouriteGame(contra));
        await act(async () => result.current.removeFavouriteGame(contra));
        expect(remove).not.toHaveBeenCalled();
        await act(async () => fail());

        expect(remove).toHaveBeenCalledWith(1);
        expect(result.current.isFavourite(1)).toBe(false);
        expect(result.current.saveError).toBe('');
    });
});

describe('loading favourites', () => {
    it('does not show the guest list after login when loading fails, and can retry', async () => {
        localStorage.setItem('favouriteGames', JSON.stringify([metroid]));
        useSession.mockReturnValue({ data: null, isPending: false });
        const { result, rerender } = await setup();
        expect(result.current.isFavourite(2)).toBe(true);

        load.mockResolvedValueOnce(null).mockResolvedValue([contra]);
        useSession.mockReturnValue({ data: { user: {} }, isPending: false });
        rerender();

        await waitFor(() => expect(result.current.loadError).toBe(true));
        expect(result.current.favouritesList).toEqual([]);

        act(() => result.current.reloadFavourites());
        await waitFor(() => expect(result.current.favouritesList).toEqual([contra]));
        expect(result.current.loadError).toBe(false);
    });
});

describe('guest favourites', () => {
    beforeEach(guest);

    it('stores only ids', async () => {
        const { result } = await setup();

        act(() => result.current.addFavouriteGame(contra));

        expect(stored()).toEqual([1]);
        expect(result.current.favouritesList).toEqual([contra]);
    });

    it('shows the current details of a game, also for the old stored format', async () => {
        localStorage.setItem('favouriteGames', JSON.stringify([{ id: 1, title: 'Old title' }]));

        const { result } = await setup();

        expect(result.current.favouritesList).toEqual([contra]);
    });

    it('reads ids that were stored as text', async () => {
        localStorage.setItem('favouriteGames', JSON.stringify(['1', { id: '2' }, 'x']));

        const { result } = await setup();

        expect(result.current.favouritesList).toEqual([contra, metroid]);
    });

    it('removes a game', async () => {
        localStorage.setItem('favouriteGames', '[1,2]');
        const { result } = await setup();

        act(() => result.current.removeFavouriteGame(contra));

        expect(stored()).toEqual([2]);
        expect(result.current.favouritesList).toEqual([metroid]);
    });

    it('is loading until the games have arrived', () => {
        localStorage.setItem('favouriteGames', '[1]');
        games = { ...games, games: [], isLoading: true };

        const { result } = renderHook(() => useCollection(), { wrapper });

        expect(result.current.isLoading).toBe(true);
    });
});

describe('logging in', () => {
    beforeEach(() => localStorage.setItem('favouriteGames', '[2]'));

    it('moves the guest favourites to the account before loading it', async () => {
        load.mockImplementation(async () => {
            expect(merge).toHaveBeenCalledWith([2]);
            return [contra, metroid];
        });

        const { result } = await setup();

        expect(result.current.favouritesList).toEqual([contra, metroid]);
        expect(stored()).toEqual([]);
    });

    it('keeps them in the browser and says so when they could not be saved', async () => {
        merge.mockResolvedValue(false);

        const { result } = await setup();

        expect(stored()).toEqual([2]);
        expect(result.current.saveError).toContain('Could not add the games');
    });
});
