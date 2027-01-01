import { render, screen } from '@testing-library/react';
import SearchPage from '../page';
import { SearchFilter } from '../../../_types/types';

jest.mock('../../../_db/games-db', () => ({
    getAllCategories: jest.fn(async () => ['Action']),
    getAllDevelopers: jest.fn(async () => ['Konami']),
    getAllPublishers: jest.fn(async () => ['Nintendo'])
}));
jest.mock('../../../_components/search', () => ({ SearchButton: () => null, SearchResult: () => null }));
jest.mock('next/form', () => ({ __esModule: true, default: ({ children }: { children: React.ReactNode }) => <form>{children}</form> }));

const page = (params: Partial<SearchFilter>) => SearchPage({ searchParams: Promise.resolve(params) });
const title = () => screen.getByPlaceholderText('Game Title') as HTMLInputElement;

describe('SearchPage', () => {
    it('keeps the searched title in the field, so it is sent again with the next search', async () => {
        render(await page({ title: 'mario' }));

        expect(new FormData(title().form!).get('title')).toBe('mario');
    });

    it('follows the title in the URL when it changes', async () => {
        const { rerender } = render(await page({ title: 'mario' }));

        rerender(await page({}));

        expect(title().value).toBe('');
    });

    it('follows the filters in the URL when they change', async () => {
        const chosen = () => ['category', 'publisher', 'developer'].map(name => new FormData(title().form!).get(name));
        const search = { category: 'action', publisher: 'nintendo', developer: 'konami' };
        const { rerender } = render(await page(search));
        expect(chosen()).toEqual(['action', 'nintendo', 'konami']);

        rerender(await page({}));
        expect(chosen()).toEqual(['all', 'all', 'all']);

        rerender(await page(search));       // as when pressing Back
        expect(chosen()).toEqual(['action', 'nintendo', 'konami']);
    });
});
