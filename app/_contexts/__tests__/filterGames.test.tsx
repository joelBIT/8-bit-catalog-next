import { act, renderHook, waitFor } from '@testing-library/react';
import { type ReactNode, useContext } from 'react';
import { GamesContext, GamesProvider } from '../GamesContext';
import { getAllGamesRequest } from '../../_client/client';
import { Game } from '../../_db/schema/games';

jest.mock('../../_client/client', () => ({ getAllGamesRequest: jest.fn() }));

function game(id: number, title: string, developer: string, publisher: string, category: string): Game {
    return { id, createdAt: new Date(0), title, players: 1, publisher, developer, category, releaseDate: '1990-01-01', cover: 'c.png', description: '', rom: false };
}

const games = [
    game(1, 'Super Mario Bros.', 'Nintendo', 'Nintendo', 'Platform'),
    game(2, 'Super Mario Bros. 3', 'Nintendo', 'Nintendo', 'Platform'),
    game(3, 'Contra', 'Konami', 'Konami', 'Shooter'),
    game(4, 'Castlevania', 'Konami', 'Konami', 'Action'),
    game(5, 'Metroid', 'Nintendo R&D1', 'Nintendo', 'Action'),
];

const wrapper = ({ children }: { children: ReactNode }) => <GamesProvider>{children}</GamesProvider>;
const all = { title: '', category: 'All', developer: 'All', publisher: 'All' };

async function setup() {
    const hook = renderHook(() => useContext(GamesContext)!, { wrapper });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    return hook;
}

const titles = (list: Game[]) => list.map(g => g.title);

beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    (getAllGamesRequest as unknown as jest.Mock).mockResolvedValue({ games, count: games.length });
});

describe('filterGames', () => {
    it('returns every game when no filter is set', async () => {
        const { result } = await setup();

        let found: Game[] = [];
        act(() => { found = result.current.filterGames(all); });

        expect(found).toHaveLength(5);
    });

    it('treats "All", "all", an empty value and null as no filter', async () => {
        const { result } = await setup();

        for (const value of ['All', 'all', '', null as unknown as string]) {
            let found: Game[] = [];
            act(() => { found = result.current.filterGames({ ...all, developer: value, publisher: value, category: value }); });
            expect(found).toHaveLength(5);
        }
    });

    it.each([
        ['developer', { developer: 'Konami' }, ['Contra', 'Castlevania']],
        ['publisher', { publisher: 'Nintendo' }, ['Super Mario Bros.', 'Super Mario Bros. 3', 'Metroid']],
        ['category', { category: 'Action' }, ['Castlevania', 'Metroid']],
    ])('filters by %s', async (_label, filter, expected) => {
        const { result } = await setup();

        let found: Game[] = [];
        act(() => { found = result.current.filterGames({ ...all, ...filter }); });

        expect(titles(found)).toEqual(expected);
    });

    it('matches developer, publisher and category exactly but ignores case', async () => {
        const { result } = await setup();

        let found: Game[] = [];
        act(() => { found = result.current.filterGames({ ...all, developer: 'nintendo' }); });
        expect(titles(found)).toEqual(['Super Mario Bros.', 'Super Mario Bros. 3']);      // "Nintendo R&D1" is a different developer
    });

    it('matches title words anywhere in the title, in any order, ignoring case', async () => {
        const { result } = await setup();

        let found: Game[] = [];
        act(() => { found = result.current.filterGames({ ...all, title: 'bros mario' }); });
        expect(titles(found)).toEqual(['Super Mario Bros.', 'Super Mario Bros. 3']);

        act(() => { found = result.current.filterGames({ ...all, title: 'CONT' }); });
        expect(titles(found)).toEqual(['Contra']);
    });

    it('ignores extra spaces in the title', async () => {
        const { result } = await setup();

        let found: Game[] = [];
        act(() => { found = result.current.filterGames({ ...all, title: '   super    3  ' }); });

        expect(titles(found)).toEqual(['Super Mario Bros. 3']);
    });

    it('combines all filters', async () => {
        const { result } = await setup();

        let found: Game[] = [];
        act(() => { found = result.current.filterGames({ title: 'mario', category: 'Platform', developer: 'Nintendo', publisher: 'Nintendo' }); });
        expect(titles(found)).toHaveLength(2);

        act(() => { found = result.current.filterGames({ title: 'mario', category: 'Action', developer: 'All', publisher: 'All' }); });
        expect(found).toEqual([]);
    });

    it('returns an empty list when nothing matches', async () => {
        const { result } = await setup();

        let found: Game[] = [games[0]];
        act(() => { found = result.current.filterGames({ ...all, title: 'zzz' }); });

        expect(found).toEqual([]);
    });

    it('remembers the last result in filteredGames', async () => {
        const { result } = await setup();

        act(() => { result.current.filterGames({ ...all, developer: 'Konami' }); });

        expect(titles(result.current.filteredGames)).toEqual(['Contra', 'Castlevania']);
    });

    it('does not change the list of all games', async () => {
        const { result } = await setup();

        act(() => { result.current.filterGames({ ...all, developer: 'Konami' }); });

        expect(result.current.games).toHaveLength(5);
    });

    it('reports a load error and filters nothing', async () => {
        (getAllGamesRequest as unknown as jest.Mock).mockResolvedValue(null);
        const { result } = await setup();

        expect(result.current.loadError).toBe(true);
        let found: Game[] = [games[0]];
        act(() => { found = result.current.filterGames(all); });
        expect(found).toEqual([]);
    });
});
