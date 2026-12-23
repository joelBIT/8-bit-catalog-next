/** @jest-environment node */
import { register } from '../register';
import { auth } from '../../auth';
import { createAddressAndProfile } from '../../_db/users-db';

jest.mock('server-only', () => ({}));
jest.mock('next/headers', () => ({ headers: jest.fn(async () => new Headers()) }));
jest.mock('../../auth', () => ({ auth: { api: { signUpEmail: jest.fn() } } }));
jest.mock('../../_db/users-db', () => ({ createAddressAndProfile: jest.fn() }));
jest.mock('../../_db/auth-attempts-db', () => ({}));      // auth-limits.ts imports it through rate-limit.ts
jest.mock('better-auth/api', () => ({
    APIError: class APIError extends Error {
        body?: { code?: string };
        constructor(status: string, body?: { code?: string }) { super(status); this.body = body; }
    },
}));

const { APIError } = jest.requireMock('better-auth/api');
const signUpEmail = auth.api.signUpEmail as unknown as jest.Mock;
const state = { message: '', success: false };

const valid = {
    name: 'Mario', email: 'mario@example.com', password: 'password1', passwordRepeat: 'password1',
    phone: '123', street: 'Main St 1', city: 'Stockholm', country: 'Sweden', birth_date: '1990-05-01',
};

function form(overrides: Record<string, string> = {}): FormData {
    const data = new FormData();
    Object.entries({ ...valid, ...overrides }).forEach(([key, value]) => data.set(key, value));
    return data;
}

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    signUpEmail.mockResolvedValue({ user: { id: 'user-1' } });
    (createAddressAndProfile as unknown as jest.Mock).mockResolvedValue(undefined);
});

describe('register validation', () => {
    it.each([
        ['passwords that differ', { passwordRepeat: 'password2' }, 'Passwords must be equal'],
        ['a short password', { password: 'abc1', passwordRepeat: 'abc1' }, 'Password must be at least 8 characters'],
        ['a password without a number', { password: 'abcdefgh', passwordRepeat: 'abcdefgh' }, 'Password must contain at least 1 number'],
        ['a missing name', { name: '' }, 'Must supply a name'],
        ['an invalid birth date', { birth_date: 'not-a-date' }, 'Enter a valid birth date'],
        ['a birth date in the future', { birth_date: '2999-01-01' }, 'Enter a valid birth date'],
    ])('rejects %s', async (_label, overrides, message) => {
        expect(await register(state, form(overrides))).toEqual({ message, success: false });
        expect(signUpEmail).not.toHaveBeenCalled();
    });

    it('does not crash when fields are missing', async () => {
        const result = await register(state, new FormData());
        expect(result.success).toBe(false);
    });
});

describe('register', () => {
    it('creates the account and the profile', async () => {
        const result = await register(state, form());

        expect(result.success).toBe(true);
        expect(signUpEmail).toHaveBeenCalledWith(expect.objectContaining({ body: { name: 'Mario', email: 'mario@example.com', password: 'password1' } }));
        expect(createAddressAndProfile).toHaveBeenCalledWith(
            'user-1',
            { userId: 'user-1', phone: '123', birthDate: new Date('1990-05-01') },
            { userId: 'user-1', street: 'Main St 1', city: 'Stockholm', country: 'Sweden' },
        );
    });

    it('accepts an empty birth date and the text "null"', async () => {
        for (const birth_date of ['', 'null']) {
            (createAddressAndProfile as unknown as jest.Mock).mockClear();
            expect((await register(state, form({ birth_date }))).success).toBe(true);
            expect((createAddressAndProfile as unknown as jest.Mock).mock.calls[0][1].birthDate).toBeNull();
        }
    });

    it('tells the user when rate limited', async () => {
        signUpEmail.mockRejectedValue(new APIError('TOO_MANY_REQUESTS', { code: 'TOO_MANY_ATTEMPTS' }));

        expect(await register(state, form())).toEqual({ message: 'Too many attempts. Please try again later.', success: false });
        expect(createAddressAndProfile).not.toHaveBeenCalled();
    });

    it('reports a failed sign-up', async () => {
        signUpEmail.mockRejectedValue(new Error('boom'));

        expect(await register(state, form())).toEqual({ message: 'Could not create account', success: false });
        expect(createAddressAndProfile).not.toHaveBeenCalled();
    });

    it('still succeeds when only the profile details fail to save, since the account exists', async () => {
        (createAddressAndProfile as unknown as jest.Mock).mockRejectedValue(new Error('db down'));

        expect((await register(state, form())).success).toBe(true);
    });
});
