/** @jest-environment node */
import { login } from '../login';
import { auth } from '../../auth';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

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
jest.mock('../../_db/auth-attempts-db', () => ({}));      // auth-limits.ts imports it through rate-limit.ts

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
    signInEmail.mockResolvedValue({});
});

describe('login', () => {
    it('signs in, refreshes the layout and redirects to the dashboard', async () => {
        await expect(login(state, form({ email: 'a@b.se', password: 'secret123' }))).rejects.toThrow('NEXT_REDIRECT:/dashboard');

        expect(signInEmail).toHaveBeenCalledWith(expect.objectContaining({ body: { email: 'a@b.se', password: 'secret123', rememberMe: true } }));
        expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
        expect(redirect).toHaveBeenCalledWith('/dashboard');
    });

    it('tells the user when rate limited', async () => {
        signInEmail.mockRejectedValue(new APIError('TOO_MANY_REQUESTS', { code: 'TOO_MANY_ATTEMPTS' }));

        const result = await login(state, form({ email: 'a@b.se', password: 'x' }));

        expect(result).toEqual({ message: 'Too many attempts. Please try again later.', success: false });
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
