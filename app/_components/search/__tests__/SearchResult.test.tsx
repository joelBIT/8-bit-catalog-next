import { render, screen } from '@testing-library/react';
import { useSearchParams } from 'next/navigation';
import { SearchResult } from '../SearchResult';

const contra = { id: 1, title: 'Contra' };

jest.mock('next/navigation', () => ({ useSearchParams: jest.fn() }));
jest.mock('../../../_hooks', () => ({
    useGames: () => ({ games: [contra], filteredGames: [], isLoading: false, loadError: false, reloadGames: jest.fn(), filterGames: () => [contra] }),
    useOptions: () => ({ sortOrder: 'titleAsc', numberGamesShowing: 50, gridView: true })
}));
jest.mock('../../common', () => ({ ScrollTopButton: () => null }));
jest.mock('../../games', () => ({ GameCard: ({ game }: { game: { title: string } }) => <p>{game.title}</p> }));
jest.mock('../../lists', () => ({ GameListEntry: () => null }));
jest.mock('../SearchResultOptions', () => ({ SearchResultOptions: () => null }));

const visit = (query: string) => (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams(query));

describe('SearchResult', () => {
    it('removes the results when going to plain /search, and shows them again for a new search', () => {
        visit('title=contra');
        const { rerender } = render(<SearchResult />);
        expect(screen.getByText('Contra')).toBeTruthy();

        visit('');
        rerender(<SearchResult />);
        expect(screen.queryByText('Contra')).toBeNull();
        expect(screen.queryByText(/Found/)).toBeNull();

        visit('title=contra');
        rerender(<SearchResult />);
        expect(screen.getByText('Contra')).toBeTruthy();
    });
});
