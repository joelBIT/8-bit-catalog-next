/** @jest-environment node */
import { createNewsAction } from '../news';
import { isAuthenticatedAdmin } from '../../_auth/server-functions';
import { createNews } from '../../_db/news-db';
import { revalidatePath } from 'next/cache';

jest.mock('server-only', () => ({}));
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }));
jest.mock('../../_auth/server-functions', () => ({ isAuthenticatedAdmin: jest.fn() }));
jest.mock('../../_db/news-db', () => ({ createNews: jest.fn() }));

const state = { message: '', success: false };

function form(heading: string, message: string): FormData {
    const data = new FormData();
    data.set('heading', heading);
    data.set('message', message);
    return data;
}

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    (isAuthenticatedAdmin as unknown as jest.Mock).mockResolvedValue(true);
    (createNews as unknown as jest.Mock).mockResolvedValue(undefined);
});

describe('createNewsAction', () => {
    it('refuses non-admins before touching the database', async () => {
        (isAuthenticatedAdmin as unknown as jest.Mock).mockResolvedValue(false);

        expect(await createNewsAction(state, form('Heading', 'Text'))).toEqual({ message: 'Only admins may create news', success: false });
        expect(createNews).not.toHaveBeenCalled();
    });

    it('creates trimmed news and revalidates the pages that show it', async () => {
        const result = await createNewsAction(state, form('  Heading  ', '  Some text  '));

        expect(result).toEqual({ message: 'The news was successfully created', success: true });
        expect(createNews).toHaveBeenCalledWith('Heading', 'Some text');
        expect(revalidatePath).toHaveBeenCalledWith('/');
        expect(revalidatePath).toHaveBeenCalledWith('/news');
        expect(revalidatePath).toHaveBeenCalledWith('/dashboard/newsletter');
    });

    it.each([['', 'text'], ['heading', ''], ['   ', 'text'], ['heading', '   ']])('requires heading and text (%j, %j)', async (heading, text) => {
        expect(await createNewsAction(state, form(heading, text))).toEqual({ message: 'Heading and text are required', success: false });
        expect(createNews).not.toHaveBeenCalled();
    });

    it('requires both fields to be present at all', async () => {
        expect((await createNewsAction(state, new FormData())).success).toBe(false);
    });

    it('accepts the longest allowed heading and text, and rejects one character more', async () => {
        expect((await createNewsAction(state, form('h'.repeat(150), 't'.repeat(10_000)))).success).toBe(true);

        expect(await createNewsAction(state, form('h'.repeat(151), 'text'))).toEqual({ message: 'The heading is too long (max 150 characters)', success: false });
        expect(await createNewsAction(state, form('heading', 't'.repeat(10_001)))).toEqual({ message: 'The text is too long (max 10000 characters)', success: false });
    });

    it('reports a database failure and does not revalidate', async () => {
        (createNews as unknown as jest.Mock).mockRejectedValue(new Error('db down'));

        expect(await createNewsAction(state, form('Heading', 'Text'))).toEqual({ message: 'The news could not be created', success: false });
        expect(revalidatePath).not.toHaveBeenCalled();
    });
});
