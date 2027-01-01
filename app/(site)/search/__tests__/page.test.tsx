import { render, screen } from '@testing-library/react';
import SearchPage from '../page';
import { SearchFilter } from '../../../_types/types';

jest.mock('../../../_db/games-db', () => ({
    getAllCategories: jest.fn(async () => []),
    getAllDevelopers: jest.fn(async () => []),
    getAllPublishers: jest.fn(async () => [])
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
});
