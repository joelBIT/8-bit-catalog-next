/** @jest-environment node */
import { getSessionUser } from '../api-guards';
import { auth } from '../../auth';

jest.mock('server-only', () => ({}));
jest.mock('next/headers', () => ({ headers: jest.fn(async () => new Headers({ cookie: 'session=abc' })) }));
jest.mock('../../auth', () => ({ auth: { api: { getSession: jest.fn() } } }));

const getSession = auth.api.getSession as unknown as jest.Mock;

beforeEach(() => jest.clearAllMocks());

describe('getSessionUser', () => {
    it('returns the user of the session', async () => {
        getSession.mockResolvedValue({ user: { id: 'user-1', role: 'user' }, session: {} });

        expect(await getSessionUser()).toEqual({ id: 'user-1', role: 'user' });
    });

    it('passes the request headers on, so the session cookie is read', async () => {
        getSession.mockResolvedValue(null);

        await getSessionUser();

        const { headers } = getSession.mock.calls[0][0];
        expect(headers.get('cookie')).toBe('session=abc');
    });

    it('returns null when there is no session', async () => {
        getSession.mockResolvedValue(null);

        expect(await getSessionUser()).toBeNull();
    });

    it('returns null when the session has no user', async () => {
        getSession.mockResolvedValue({ session: {} });

        expect(await getSessionUser()).toBeNull();
    });

    it('does not hide errors from Better Auth', async () => {
        getSession.mockRejectedValue(new Error('db down'));

        await expect(getSessionUser()).rejects.toThrow('db down');
    });
});
