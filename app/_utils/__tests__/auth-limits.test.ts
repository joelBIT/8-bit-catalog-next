/** @jest-environment node */
import { enforceAuthLimits, forgetSuccessfulLogin } from '../auth-limits';
import { clearAuthAttempts, removeLatestAuthAttempt } from '../../_db/auth-attempts-db';
import { getClientIp, isRateLimited } from '../rate-limit';

jest.mock('server-only', () => ({}));
jest.mock('next/headers', () => ({ headers: jest.fn(async () => new Headers()) }));
jest.mock('better-auth/api', () => ({
    APIError: class APIError extends Error {
        body?: { code?: string };
        constructor(status: string, body?: { code?: string }) { super(status); this.body = body; }
    },
}));
jest.mock('../../_db/auth-attempts-db', () => ({ clearAuthAttempts: jest.fn(), removeLatestAuthAttempt: jest.fn() }));
jest.mock('../rate-limit', () => ({
    ...jest.requireActual('../rate-limit'),
    getClientIp: jest.fn(),
    isRateLimited: jest.fn(),
}));

const clientIp = getClientIp as unknown as jest.Mock;
const limited = isRateLimited as unknown as jest.Mock;

beforeEach(() => {
    jest.clearAllMocks();
    clientIp.mockResolvedValue('1.2.3.4');
    limited.mockResolvedValue(false);
});

describe('enforceAuthLimits', () => {
    it('limits failed logins per email, per email and IP together, and per IP', async () => {
        await enforceAuthLimits('/sign-in/email', { email: '  A@B.se ' });

        expect(limited).toHaveBeenCalledWith('login', [
            { key: 'email:a@b.se', max: 50, windowMs: 60 * 60 * 1000 },
            { key: 'email:a@b.se|ip:1.2.3.4', max: 5, windowMs: 15 * 60 * 1000 },
            { key: 'ip:1.2.3.4', max: 10, windowMs: 15 * 60 * 1000 },
        ]);
    });

    it('limits registrations per IP', async () => {
        await enforceAuthLimits('/sign-up/email', { email: 'a@b.se' });

        expect(limited).toHaveBeenCalledWith('register', [{ key: 'ip:1.2.3.4', max: 5, windowMs: 60 * 60 * 1000 }]);
    });

    it('skips the IP limit when the IP is unknown', async () => {
        clientIp.mockResolvedValue(null);

        await enforceAuthLimits('/sign-up/email', {});
        expect(limited).not.toHaveBeenCalled();

        await enforceAuthLimits('/sign-in/email', { email: 'a@b.se' });
        expect(limited.mock.calls[0][1]).toHaveLength(1);
    });

    it('throws when a limit is used up', async () => {
        limited.mockResolvedValue(true);

        await expect(enforceAuthLimits('/sign-in/email', undefined)).rejects.toMatchObject({ body: { code: 'TOO_MANY_ATTEMPTS' } });
    });

    it('does not count a successful login', async () => {
        await forgetSuccessfulLogin({ email: 'A@b.se' });

        expect(clearAuthAttempts).toHaveBeenCalledWith('login', 'email:a@b.se|ip:1.2.3.4');
        expect((removeLatestAuthAttempt as unknown as jest.Mock).mock.calls).toEqual([['login', 'email:a@b.se'], ['login', 'ip:1.2.3.4']]);
    });

    it('ignores other endpoints', async () => {
        await enforceAuthLimits('/get-session', undefined);

        expect(limited).not.toHaveBeenCalled();
    });
});
