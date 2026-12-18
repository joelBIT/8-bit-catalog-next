/** @jest-environment node */
import { createMember, getMemberFavourites } from '../members';
import { auth } from '../../auth';
import { isAuthenticatedAdmin } from '../../_auth/server-functions';
import { getFavouritesByUserId } from '../../_db/favourites-db';
import { markEmailVerified, tryEnsureProfileAndAddress } from '../../_db/users-db';
import { revalidatePath } from 'next/cache';

jest.mock('server-only', () => ({}));
jest.mock('next/headers', () => ({ headers: jest.fn(async () => new Headers()) }));
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }));
jest.mock('better-auth/api', () => ({
    APIError: class APIError extends Error {
        body?: { code?: string; message?: string };
        constructor(status: string, body?: { code?: string; message?: string }) { super(status); this.body = body; }
    },
}));
jest.mock('../../auth', () => ({ auth: { api: { createUser: jest.fn() } } }));
jest.mock('../../_auth/server-functions', () => ({ isAuthenticatedAdmin: jest.fn() }));
jest.mock('../../_db/favourites-db', () => ({ getFavouritesByUserId: jest.fn() }));
jest.mock('../../_db/users-db', () => ({ markEmailVerified: jest.fn(), tryEnsureProfileAndAddress: jest.fn() }));

const { APIError } = jest.requireMock('better-auth/api');
const createUser = auth.api.createUser as unknown as jest.Mock;
const state = { message: '', success: false };

function form(values: Record<string, string> = { name: 'Peach', email: 'Peach@Example.com ', password: 'password1' }): FormData {
    const data = new FormData();
    Object.entries(values).forEach(([key, value]) => data.set(key, value));
    return data;
}

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    (isAuthenticatedAdmin as unknown as jest.Mock).mockResolvedValue(true);
    createUser.mockResolvedValue({ user: { id: 'new-user' } });
    (markEmailVerified as unknown as jest.Mock).mockResolvedValue(undefined);
    (tryEnsureProfileAndAddress as unknown as jest.Mock).mockResolvedValue(undefined);
});

describe('createMember', () => {
    it('refuses non-admins', async () => {
        (isAuthenticatedAdmin as unknown as jest.Mock).mockResolvedValue(false);

        expect(await createMember(state, form())).toEqual({ message: 'Only admins may add members', success: false });
        expect(createUser).not.toHaveBeenCalled();
    });

    it('creates a verified member with the role "user" and a normalised email', async () => {
        const result = await createMember(state, form());

        expect(result).toEqual({ message: 'peach@example.com was added', success: true });
        expect(createUser).toHaveBeenCalledWith(expect.objectContaining({ body: { email: 'peach@example.com', password: 'password1', name: 'Peach', role: 'user' } }));
        expect(tryEnsureProfileAndAddress).toHaveBeenCalledWith('new-user');
        expect(markEmailVerified).toHaveBeenCalledWith('new-user');
        expect(revalidatePath).toHaveBeenCalledWith('/dashboard/members');
    });

    it('never lets the form choose the role', async () => {
        const data = form();
        data.set('role', 'admin');

        await createMember(state, data);

        expect(createUser.mock.calls[0][0].body.role).toBe('user');
    });

    it.each([
        ['a missing name', { name: ' ', email: 'a@b.se', password: 'password1' }, 'Name is required'],
        ['an invalid email', { name: 'P', email: 'nope', password: 'password1' }, 'Enter a valid email address'],
        ['a short password', { name: 'P', email: 'a@b.se', password: 'abc1' }, 'Password must be at least 8 characters'],
        ['a password without a number', { name: 'P', email: 'a@b.se', password: 'abcdefgh' }, 'Password must contain at least 1 number'],
    ])('rejects %s', async (_label, values, message) => {
        expect(await createMember(state, form(values))).toEqual({ message, success: false });
        expect(createUser).not.toHaveBeenCalled();
    });

    it('says so when the email is already used', async () => {
        createUser.mockRejectedValue(new APIError('BAD_REQUEST', { code: 'USER_ALREADY_EXISTS' }));

        expect(await createMember(state, form())).toEqual({ message: 'A member with this email already exists', success: false });
        expect(markEmailVerified).not.toHaveBeenCalled();
    });

    it('gives a generic message for other failures', async () => {
        createUser.mockRejectedValue(new Error('boom'));

        expect(await createMember(state, form())).toEqual({ message: 'Could not add member', success: false });
    });

    it('does not claim the member was missing when only the verification failed', async () => {
        (markEmailVerified as unknown as jest.Mock).mockRejectedValue(new Error('db'));

        const result = await createMember(state, form());

        expect(result.success).toBe(false);
        expect(result.message).toMatch(/was added/);
    });
});

describe('getMemberFavourites', () => {
    it('returns the favourites to admins', async () => {
        (getFavouritesByUserId as unknown as jest.Mock).mockResolvedValue([{ id: 1 }]);

        expect(await getMemberFavourites('user-1')).toEqual([{ id: 1 }]);
    });

    it('returns null for non-admins without querying', async () => {
        (isAuthenticatedAdmin as unknown as jest.Mock).mockResolvedValue(false);

        expect(await getMemberFavourites('user-1')).toBeNull();
        expect(getFavouritesByUserId).not.toHaveBeenCalled();
    });

    it('returns null for an empty or non-string id', async () => {
        expect(await getMemberFavourites('')).toBeNull();
        expect(await getMemberFavourites(42 as unknown as string)).toBeNull();
    });

    it('returns null when loading fails', async () => {
        (getFavouritesByUserId as unknown as jest.Mock).mockRejectedValue(new Error('db'));

        expect(await getMemberFavourites('user-1')).toBeNull();
    });
});
