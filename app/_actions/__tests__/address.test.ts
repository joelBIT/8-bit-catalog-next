/** @jest-environment node */
import { updateAddress } from '../address';
import { requireUser } from '../../_auth/server-functions';
import { updateUserAddress } from '../../_db/addresses-db';

jest.mock('server-only', () => ({}));
jest.mock('../../_auth/server-functions', () => ({ requireUser: jest.fn() }));
jest.mock('../../_db/addresses-db', () => ({ updateUserAddress: jest.fn() }));

const state = { message: '', success: false, zip_code: '', city: '', country: '', street: '' };
const valid = { street: ' Main St 1 ', city: 'Stockholm', zip_code: '111 22', country: 'Sweden' };

function form(values: Record<string, string> = valid): FormData {
    const data = new FormData();
    Object.entries(values).forEach(([key, value]) => data.set(key, value));
    return data;
}

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    (requireUser as unknown as jest.Mock).mockResolvedValue({ id: 'user-1' });
    (updateUserAddress as unknown as jest.Mock).mockResolvedValue(undefined);
});

describe('updateAddress', () => {
    it('saves the address, mapping zip_code to zipCode', async () => {
        const result = await updateAddress(state, form());

        expect(result.success).toBe(true);
        expect(updateUserAddress).toHaveBeenCalledWith({ userId: 'user-1', street: 'Main St 1', city: 'Stockholm', zipCode: '111 22', country: 'Sweden' });
    });

    it('always uses the id of the signed-in user, never one from the form', async () => {
        const data = form();
        data.set('userId', 'someone-else');
        data.set('user_id', 'someone-else');

        await updateAddress(state, data);

        expect((updateUserAddress as unknown as jest.Mock).mock.calls[0][0].userId).toBe('user-1');
    });

    it('lets a redirect from requireUser through instead of swallowing it', async () => {
        (requireUser as unknown as jest.Mock).mockRejectedValue(new Error('NEXT_REDIRECT'));

        await expect(updateAddress(state, form())).rejects.toThrow('NEXT_REDIRECT');
        expect(updateUserAddress).not.toHaveBeenCalled();
    });

    it('allows empty fields', async () => {
        expect((await updateAddress(state, form({ street: '', city: '', zip_code: '', country: '' }))).success).toBe(true);
    });

    it.each([
        ['street', 201, 'Street is too long (max 200 characters)'],
        ['city', 101, 'City is too long (max 100 characters)'],
        ['zip_code', 21, 'Zip code is too long (max 20 characters)'],
        ['country', 101, 'Country is too long (max 100 characters)'],
    ])('rejects a too long %s and keeps the typed values', async (field, length, message) => {
        const result = await updateAddress(state, form({ ...valid, [field]: 'x'.repeat(length) }));

        expect(result).toMatchObject({ message, success: false });
        expect(result[field as 'street']).toBe('x'.repeat(length));
        expect(updateUserAddress).not.toHaveBeenCalled();
    });

    it('reports a database failure and keeps the typed values', async () => {
        (updateUserAddress as unknown as jest.Mock).mockRejectedValue(new Error('db down'));

        expect(await updateAddress(state, form())).toMatchObject({ message: 'The address could not be updated', success: false, city: 'Stockholm' });
    });
});
