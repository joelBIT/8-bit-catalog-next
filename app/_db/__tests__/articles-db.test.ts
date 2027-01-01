/**
 * @jest-environment node
 */
import { getAllArticles } from '../articles-db';
import { databaseClient } from '../db';

jest.mock('../db', () => ({ databaseClient: { select: jest.fn() } }));

const from = jest.fn();

beforeEach(() => {
    (databaseClient.select as jest.Mock).mockReturnValue({ from });
});

describe('getAllArticles', () => {
    it('returns the articles without contents', async () => {
        from.mockResolvedValue([{ id: 1, title: 'PPU' }]);

        expect(await getAllArticles()).toEqual([{ id: 1, title: 'PPU', articleContents: [] }]);
    });

    it('throws when the query fails, so the page is not cached without articles', async () => {
        from.mockRejectedValue(new Error('no database'));

        await expect(getAllArticles()).rejects.toThrow('no database');
    });
});
