/** @jest-environment node */
import { isAuthenticated, isAuthenticatedAdmin, requireAdmin, requireUser } from '../server-functions';
import { auth } from '../../auth';
import { notFound, redirect } from 'next/navigation';

jest.mock('server-only', () => ({}));
jest.mock('react', () => ({ ...jest.requireActual('react'), cache: <T,>(fn: T) => fn }));    // one lookup per request is not what is tested here
jest.mock('next/headers', () => ({ headers: jest.fn(async () => new Headers()) }));
jest.mock('next/navigation', () => ({
    redirect: jest.fn((url: string) => { throw new Error(`NEXT_REDIRECT:${url}`); }),
    notFound: jest.fn(() => { throw new Error('NEXT_NOT_FOUND'); }),
}));
jest.mock('../../auth', () => ({ auth: { api: { getSession: jest.fn() } } }));

const getSession = auth.api.getSession as unknown as jest.Mock;
const user = { id: 'u1', role: 'user' };
const admin = { id: 'a1', role: 'admin' };

beforeEach(() => jest.clearAllMocks());

describe('isAuthenticated', () => {
    it('is true with a session and false without', async () => {
        getSession.mockResolvedValue({ user });
        expect(await isAuthenticated()).toBe(true);

        getSession.mockResolvedValue(null);
        expect(await isAuthenticated()).toBe(false);
    });
});

describe('isAuthenticatedAdmin', () => {
    it('is true only for the admin role', async () => {
        getSession.mockResolvedValue({ user: admin });
        expect(await isAuthenticatedAdmin()).toBe(true);

        getSession.mockResolvedValue({ user });
        expect(await isAuthenticatedAdmin()).toBe(false);

        getSession.mockResolvedValue({ user: { id: 'x' } });    // no role at all
        expect(await isAuthenticatedAdmin()).toBe(false);

        getSession.mockResolvedValue(null);
        expect(await isAuthenticatedAdmin()).toBe(false);
    });
});

describe('requireUser', () => {
    it('returns the user', async () => {
        getSession.mockResolvedValue({ user });

        expect(await requireUser()).toEqual(user);
    });

    it('sends guests to the login page', async () => {
        getSession.mockResolvedValue(null);

        await expect(requireUser()).rejects.toThrow('NEXT_REDIRECT:/login');
        expect(redirect).toHaveBeenCalledWith('/login');
    });
});

describe('requireAdmin', () => {
    it('returns an admin', async () => {
        getSession.mockResolvedValue({ user: admin });

        expect(await requireAdmin()).toEqual(admin);
    });

    it('answers a normal user with a 404, so the page does not reveal itself', async () => {
        getSession.mockResolvedValue({ user });

        await expect(requireAdmin()).rejects.toThrow('NEXT_NOT_FOUND');
        expect(notFound).toHaveBeenCalled();
    });

    it('sends guests to the login page', async () => {
        getSession.mockResolvedValue(null);

        await expect(requireAdmin()).rejects.toThrow('NEXT_REDIRECT:/login');
    });
});
