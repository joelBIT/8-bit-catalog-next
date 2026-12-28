/** @jest-environment node */
import { updateProfile, updateProfileImage } from '../profile';
import { updateProfileByUserId, updateProfileImageById } from '../../_db/profiles-db';

jest.mock('server-only', () => ({}));
jest.mock('../../_auth/server-functions', () => ({ requireUser: jest.fn(async () => ({ id: 'user-1' })) }));
jest.mock('../../_db/files-db', () => ({ InvalidFileError: class extends Error {}, isChosenFile: jest.fn() }));
jest.mock('../../_db/profiles-db', () => ({ updateProfileByUserId: jest.fn(), updateProfileImageById: jest.fn() }));

const state = { message: '', success: false };
const save = updateProfileByUserId as unknown as jest.Mock;

function form(values: Record<string, string> = {}): FormData {
    const data = new FormData();
    Object.entries({ first_name: 'Ada', last_name: 'Berg', phone: '46701234567', bio: '', birth_date: '1990-05-01', ...values })
        .forEach(([key, value]) => data.set(key, value));
    return data;
}

beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.useRealTimers());

describe('updateProfileImage', () => {
    it('does not report success when no file was chosen', async () => {
        const result = await updateProfileImage({ ...state, image: 'old.png' }, new FormData());

        expect(result).toEqual({ message: 'Choose an image first', success: false, image: 'old.png' });
        expect(updateProfileImageById).not.toHaveBeenCalled();
    });
});

describe('updateProfile', () => {
    it('saves trimmed values for the signed in user', async () => {
        expect((await updateProfile(state, form({ first_name: '  Ada ', userId: 'someone-else' }))).success).toBe(true);
        expect(save).toHaveBeenCalledWith({ userId: 'user-1', firstName: 'Ada', lastName: 'Berg', phone: '46701234567', bio: '', birthDate: new Date('1990-05-01') });
    });

    it.each([
        ['first_name', 'a'.repeat(101), /First name is too long/],
        ['last_name', 'a'.repeat(101), /Last name is too long/],
        ['phone', '1'.repeat(31), /Phone number is too long/],
        ['bio', 'a'.repeat(1001), /Bio is too long/],
        ['birth_date', '2999-01-01', /future/],
        ['birth_date', 'abc', /valid birth date/],
    ])('rejects a bad %s and keeps what was typed', async (field, value, message) => {
        const result = await updateProfile(state, form({ [field]: value }));

        expect(result.success).toBe(false);
        expect(result.message).toMatch(message);
        expect(save).not.toHaveBeenCalled();
    });

    it('counts a line break in the bio as one character', async () => {
        const bio = `${'a'.repeat(499)}\r\n${'b'.repeat(500)}`;
        expect((await updateProfile(state, form({ bio }))).success).toBe(true);
    });

    it('accepts today just after midnight in Sweden', async () => {
        jest.useFakeTimers({ now: new Date('2026-12-27T23:30:00Z') });     // 00:30 on the 28th in Stockholm
        expect((await updateProfile(state, form({ birth_date: '2026-12-28' }))).success).toBe(true);
    });
});
