import { act, renderHook, waitFor } from '@testing-library/react';
import { type ReactNode } from 'react';
import { CollectionProvider } from '../CollectionContext';
import { useCollection } from '../../_hooks/useCollection';
import { addFavouriteGameToDatabaseRequest, deleteFavouriteGameFromDatabaseRequest, getFavouritesRequest } from '../../_client/client';
import { authClient } from '../../auth-client';
import { Game } from '../../_db/schema/games';

jest.mock('../../_client/client', () => ({
    addFavouriteGameToDatabaseRequest: jest.fn(),
    deleteFavouriteGameFromDatabaseRequest: jest.fn(),
    getFavouritesRequest: jest.fn()
}));
jest.mock('../../auth-client', () => ({ authClient: { useSession: jest.fn() } }));

const add = addFavouriteGameToDatabaseRequest as unknown as jest.Mock;
const remove = deleteFavouriteGameFromDatabaseRequest as unknown as jest.Mock;
const load = getFavouritesRequest as unknown as jest.Mock;
const useSession = authClient.useSession as unknown as jest.Mock;

const contra = { id: 1, title: 'Contra' } as Game;
const metroid = { id: 2, title: 'Metroid' } as Game;

const wrapper = ({ children }: { children: ReactNode }) => <CollectionProvider>{children}</CollectionProvider>;

async function setup() {
    const hook = renderHook(() => useCollection(), { wrapper });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    return hook;
}

beforeEach(() => {
    localStorage.clear();
    useSession.mockReturnValue({ data: { user: {} }, isPending: false });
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
