/** @jest-environment node */
import { login } from '../login';
import { auth } from '../../auth';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getClientIp, isRateLimited } from '../../_utils/rate-limit';

jest.mock('server-only', () => ({}));
jest.mock('next/headers', () => ({ headers: jest.fn(async () => new Headers()) }));
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }));
jest.mock('next/navigation', () => ({
    redirect: jest.fn((url: string) => { throw new Error(`NEXT_REDIRECT:${url}`); }),   // the real redirect also works by throwing
}));
jest.mock('better-auth/api', () => ({
    APIError: class APIError extends Error {
        body?: { code?: string; message?: string };
        constructor(status: string, body?: { code?: string; message?: string }) { super(status); this.body = body; }
    },
}));
jest.mock('../../auth', () => ({ auth: { api: { signInEmail: jest.fn() } } }));
jest.mock('../../_db/auth-attempts-db', () => ({}));      // rate-limit.ts imports it; only emailKey is used for real here
jest.mock('../../_utils/rate-limit', () => ({
    ...jest.requireActual('../../_utils/rate-limit'),
    getClientIp: jest.fn(),
    isRateLimited: jest.fn(),
}));

const { APIError } = jest.requireMock('better-auth/api');
const signInEmail = auth.api.signInEmail as unknown as jest.Mock;
const state = { message: '', success: false };

function form(values: Record<string, string>): FormData {
    const data = new FormData();
    Object.entries(values).forEach(([key, value]) => data.set(key, value));
    return data;
}

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    (getClientIp as unknown as jest.Mock).mockResolvedValue('1.2.3.4');
    (isRateLimited as unknown as jest.Mock).mockResolvedValue(false);
    signInEmail.mockResolvedValue({});
});

describe('login', () => {
    it('signs in, refreshes the layout and redirects to the dashboard', async () => {
        await expect(login(state, form({ email: 'a@b.se', password: 'secret123' }))).rejects.toThrow('NEXT_REDIRECT:/dashboard');

        expect(signInEmail).toHaveBeenCalledWith(expect.objectContaining({ body: { email: 'a@b.se', password: 'secret123', rememberMe: true } }));
        expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
        expect(redirect).toHaveBeenCalledWith('/dashboard');
    });

    it('limits per email and per IP', async () => {
        await expect(login(state, form({ email: '  A@B.se ', password: 'x' }))).rejects.toThrow('NEXT_REDIRECT');

        expect(isRateLimited).toHaveBeenCalledWith('login', [
            { key: 'email:a@b.se', max: 5, windowMs: 15 * 60 * 1000 },
            { key: 'ip:1.2.3.4', max: 10, windowMs: 15 * 60 * 1000 },
        ]);
    });

    it('limits only per email when the IP is unknown', async () => {
        (getClientIp as unknown as jest.Mock).mockResolvedValue(null);
        await expect(login(state, form({ email: 'a@b.se', password: 'x' }))).rejects.toThrow('NEXT_REDIRECT');

        const limits = (isRateLimited as unknown as jest.Mock).mock.calls[0][1];
        expect(limits).toHaveLength(1);
        expect(limits[0].key).toBe('email:a@b.se');
    });

    it('does not try to sign in when rate limited', async () => {
        (isRateLimited as unknown as jest.Mock).mockResolvedValue(true);

        const result = await login(state, form({ email: 'a@b.se', password: 'x' }));

        expect(result).toEqual({ message: 'Too many attempts. Please try again later.', success: false });
        expect(signInEmail).not.toHaveBeenCalled();
        expect(redirect).not.toHaveBeenCalled();
    });

    it('tells the user when the email is not verified', async () => {
        signInEmail.mockRejectedValue(new APIError('FORBIDDEN', { code: 'EMAIL_NOT_VERIFIED' }));

        const result = await login(state, form({ email: 'a@b.se', password: 'x' }));

        expect(result.success).toBe(false);
        expect(result.message).toMatch(/verify your email/i);
        expect(redirect).not.toHaveBeenCalled();
    });

    it('gives a generic message for other failures and does not reveal the reason', async () => {
        signInEmail.mockRejectedValue(new APIError('UNAUTHORIZED', { code: 'INVALID_EMAIL_OR_PASSWORD' }));

        expect(await login(state, form({ email: 'a@b.se', password: 'wrong' }))).toEqual({ message: 'Could not log in', success: false });
    });

    it('survives missing form fields', async () => {
        signInEmail.mockRejectedValue(new Error('bad request'));

        expect(await login(state, new FormData())).toEqual({ message: 'Could not log in', success: false });
        expect(signInEmail).toHaveBeenCalledWith(expect.objectContaining({ body: expect.objectContaining({ email: '', password: '' }) }));
    });
});
