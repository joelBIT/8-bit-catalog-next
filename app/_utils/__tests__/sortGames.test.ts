/** @jest-environment node */
import { Game } from '../../_db/schema/games';
import {
    CATEGORY_ASC, CATEGORY_DES, DEVELOPER_ASC, DEVELOPER_DES, PLAYERS_ASC, PLAYERS_DES,
    PUBLISHER_ASC, PUBLISHER_DES, TITLE_ASC, TITLE_DES, sortGames,
} from '../utils';
import { SortOrder } from '../../_types/types';

function game(id: number, fields: Partial<Game>): Game {
    return {
        id, createdAt: new Date(0), title: `T${id}`, players: 1, publisher: 'P', developer: 'D', category: 'C',
        releaseDate: '1990-01-01', cover: 'c.png', description: '', rom: false, ...fields,
    };
}

const games: Game[] = [
    game(1, { title: 'Metroid', players: 1, publisher: 'Nintendo', developer: 'R&D1', category: 'Action' }),
    game(2, { title: 'Contra', players: 2, publisher: 'Konami', developer: 'Konami', category: 'Shooter' }),
    game(3, { title: 'Zelda', players: 1, publisher: 'Nintendo', developer: 'EAD', category: 'Adventure' }),
    game(4, { title: 'Bubble Bobble', players: 2, publisher: 'Taito', developer: 'Taito', category: 'Platform' }),
];

const ids = (list: Game[]) => list.map(g => g.id);

describe('sortGames', () => {
    it.each<[SortOrder, number[]]>([
        [TITLE_ASC, [4, 2, 1, 3]],
        [TITLE_DES, [3, 1, 2, 4]],
        [CATEGORY_ASC, [1, 3, 4, 2]],
        [CATEGORY_DES, [2, 4, 3, 1]],
        [DEVELOPER_ASC, [3, 2, 1, 4]],
        [DEVELOPER_DES, [4, 1, 2, 3]],
        [PUBLISHER_ASC, [2, 1, 3, 4]],
        [PUBLISHER_DES, [4, 1, 3, 2]],
    ])('sorts by %s', (order, expected) => {
        expect(ids(sortGames(games, order))).toEqual(expected);
    });

    it('sorts by number of players, and keeps equal values in their original order', () => {
        expect(ids(sortGames(games, PLAYERS_ASC))).toEqual([1, 3, 2, 4]);
        expect(ids(sortGames(games, PLAYERS_DES))).toEqual([2, 4, 1, 3]);
    });

    it('sorts players as numbers, not text (10 is after 9)', () => {
        const list = [game(1, { players: 10 }), game(2, { players: 9 })];

        expect(ids(sortGames(list, PLAYERS_ASC))).toEqual([2, 1]);
    });

    it('does not change the list it was given', () => {
        const input = [...games];

        sortGames(input, TITLE_ASC);

        expect(ids(input)).toEqual([1, 2, 3, 4]);
    });

    it('returns the games unchanged for an unknown sort order', () => {
        expect(sortGames(games, 'nonsense' as SortOrder)).toBe(games);
    });

    it('handles an empty list', () => {
        expect(sortGames([], TITLE_ASC)).toEqual([]);
    });

    it('ignores letter case when sorting titles', () => {
        const list = [game(1, { title: 'b' }), game(2, { title: 'A' })];

        expect(ids(sortGames(list, TITLE_ASC))).toEqual([2, 1]);
    });
});
