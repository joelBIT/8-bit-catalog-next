/** @jest-environment node */
import { updateGame } from '../games';
import { isAuthenticatedAdmin } from '../../_auth/server-functions';
import { InvalidFileError } from '../../_db/files-db';
import { updateGameById } from '../../_db/games-db';
import { revalidatePath } from 'next/cache';

jest.mock('server-only', () => ({}));
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }));
jest.mock('../../_auth/server-functions', () => ({ isAuthenticatedAdmin: jest.fn() }));
jest.mock('../../_db/games-db', () => ({ updateGameById: jest.fn() }));
jest.mock('../../_db/files-db', () => ({
    InvalidFileError: class InvalidFileError extends Error {},
}));

const state = { message: '', success: false };
const valid: Record<string, string> = {
    id: '7', title: ' Super Mario Bros. ', developer: 'Nintendo', publisher: 'Nintendo', category: 'Platform',
    description: 'A plumber saves a princess.', players: '2', released: '1985-09-13',
};

function form(overrides: Record<string, string | File | null> = {}): FormData {
    const data = new FormData();
    Object.entries({ ...valid, ...overrides }).forEach(([key, value]) => {
        if (value !== null) data.set(key, value);
    });
    return data;
}

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    (isAuthenticatedAdmin as unknown as jest.Mock).mockResolvedValue(true);
    (updateGameById as unknown as jest.Mock).mockResolvedValue(undefined);
});

describe('updateGame', () => {
    it('refuses non-admins', async () => {
        (isAuthenticatedAdmin as unknown as jest.Mock).mockResolvedValue(false);

        expect(await updateGame(state, form())).toEqual({ message: 'Only admins may update games', success: false });
        expect(updateGameById).not.toHaveBeenCalled();
    });

    it('updates the game with trimmed, typed values and revalidates the pages that show it', async () => {
        const result = await updateGame(state, form());

        expect(result).toEqual({ message: 'Game updated', success: true });
        expect(updateGameById).toHaveBeenCalledWith(
            7,
            expect.objectContaining({ title: 'Super Mario Bros.', players: 2, releaseDate: '1985-09-13', rom: false }),
            null,
        );
        expect(revalidatePath).toHaveBeenCalledWith('/game/7');
        expect(revalidatePath).toHaveBeenCalledWith('/');
        expect(revalidatePath).toHaveBeenCalledWith('/search');
    });

    it('passes a chosen cover file on, and sets rom when the box is ticked', async () => {
        const cover = new File(['x'], 'cover.png', { type: 'image/png' });

        await updateGame(state, form({ cover, rom: 'on' }));

        const [, game, file] = (updateGameById as unknown as jest.Mock).mock.calls[0];
        expect(file).toBeInstanceOf(File);
        expect(game.rom).toBe(true);
    });

    it.each([
        ['an id that is not a number', { id: 'abc' }, 'Invalid game'],
        ['an id of zero', { id: '0' }, 'Invalid game'],
        ['a missing title', { title: '   ' }, 'Title is required'],
        ['a too long title', { title: 'x'.repeat(201) }, 'Title is too long (max 200 characters)'],
        ['a missing description', { description: null }, 'Description is required'],
        ['zero players', { players: '0' }, 'Players must be at least 1'],
        ['nine players', { players: '9' }, 'Players can be at most 8'],
        ['a fractional number of players', { players: '1.5' }, 'Players must be a whole number'],
        ['a date that does not exist', { released: '2024-02-31' }, 'Enter a valid release date'],
        ['a date in the wrong format', { released: '13/09/1985' }, 'Enter a valid release date'],
        ['a missing date', { released: null }, 'Enter a valid release date'],
    ])('rejects %s', async (_label, overrides, message) => {
        expect(await updateGame(state, form(overrides))).toEqual({ message, success: false });
        expect(updateGameById).not.toHaveBeenCalled();
        expect(revalidatePath).not.toHaveBeenCalled();
    });

    it('accepts 1 and 8 players and a leap day', async () => {
        expect((await updateGame(state, form({ players: '1' }))).success).toBe(true);
        expect((await updateGame(state, form({ players: '8' }))).success).toBe(true);
        expect((await updateGame(state, form({ released: '2024-02-29' }))).success).toBe(true);
    });

    it('shows the message of an invalid file', async () => {
        (updateGameById as unknown as jest.Mock).mockRejectedValue(new InvalidFileError('The image must be a JPEG, PNG, WebP, GIF or AVIF file'));

        expect(await updateGame(state, form())).toEqual({ message: 'The image must be a JPEG, PNG, WebP, GIF or AVIF file', success: false });
        expect(revalidatePath).not.toHaveBeenCalled();
    });

    it('hides the reason for other failures', async () => {
        (updateGameById as unknown as jest.Mock).mockRejectedValue(new Error('connection string leaked'));

        expect(await updateGame(state, form())).toEqual({ message: 'Could not update game', success: false });
    });
});
