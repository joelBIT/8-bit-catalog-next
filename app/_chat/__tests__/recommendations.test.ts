/** @jest-environment node */
import { recommendFromCollection } from '../recommendations';
import { recommendGames } from '../../_db/chat-search-db';
import { getFavouritesByUserId } from '../../_db/favourites-db';

jest.mock('server-only', () => ({}));
jest.mock('../../_db/chat-search-db', () => ({ recommendGames: jest.fn() }));
jest.mock('../../_db/favourites-db', () => ({ getFavouritesByUserId: jest.fn() }));

const game = (id: number, category: string, developer: string) => ({ id, title: `Game ${id}`, category, developer });

beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(recommendGames).mockResolvedValue([]);
});

describe('recommendFromCollection', () => {
    it('looks for games like the most collected ones, without those the user has', async () => {
        jest.mocked(getFavouritesByUserId).mockResolvedValue([
            game(1, 'Puzzle', 'Konami'), game(2, 'Action', 'Capcom'), game(3, 'Action', 'Capcom'), game(4, 'Sports', 'Rare')
        ] as never);

        const result = await recommendFromCollection('user-1');

        expect(getFavouritesByUserId).toHaveBeenCalledWith('user-1');
        expect(recommendGames).toHaveBeenCalledWith([1, 2, 3, 4], ['Action', 'Puzzle'], ['Capcom', 'Konami']);
        expect(result.collectionSize).toBe(4);
    });

    it('recommends nothing for an empty collection', async () => {
        jest.mocked(getFavouritesByUserId).mockResolvedValue([]);

        expect((await recommendFromCollection('user-1')).recommendations).toEqual([]);
        expect(recommendGames).not.toHaveBeenCalled();
    });
});
