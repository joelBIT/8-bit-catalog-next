import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import { SuggestionList } from '../SuggestionList';
import { GamesProvider } from '../../../_contexts/GamesContext';
import { getAllGamesRequest } from '../../../_client/client';

jest.mock('../../../_client/client', () => ({ getAllGamesRequest: jest.fn() }));
jest.mock('next/navigation', () => ({ useRouter: jest.fn() }));

const push = jest.fn();
const request = getAllGamesRequest as unknown as jest.Mock;
const result = { games: [{ id: 3, title: 'Contra' }], count: 1 };

const renderList = () => render(<GamesProvider><SuggestionList options={['Contra']} /></GamesProvider>);
const input = () => screen.getByPlaceholderText('Game Title') as HTMLInputElement;
const button = () => screen.getByRole('button') as HTMLButtonElement;
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const submit = () => fireEvent.submit(input().form!);       // what Enter in the field does

beforeEach(() => {
    (useRouter as jest.Mock).mockReturnValue({ push });
    request.mockResolvedValue(result);
});

describe('SuggestionList', () => {
    it('finds a title regardless of case and surrounding spaces', async () => {
        renderList();
        await waitFor(() => expect(button().disabled).toBe(false));

        type('  cONTRA ');
        submit();

        expect(push).toHaveBeenCalledWith('/game/3');
    });

    it('submits the form when the View button is pressed', async () => {
        renderList();
        await waitFor(() => expect(button().disabled).toBe(false));

        type('Contra');
        fireEvent.click(button());

        expect(push).toHaveBeenCalledWith('/game/3');
    });

    it('says that an unknown title is not valid', async () => {
        renderList();
        await waitFor(() => expect(button().disabled).toBe(false));

        type('Tetris');
        submit();

        expect(screen.getByRole('alert').textContent).toContain('Tetris is not a valid title');
        expect(push).not.toHaveBeenCalled();
    });

    it('cannot be used while the games are loading', () => {
        request.mockReturnValue(new Promise(() => {}));
        renderList();

        expect(button().disabled).toBe(true);
        expect(button().textContent).toContain('Loading');
    });

    it('reports a failed load and tries again', async () => {
        request.mockResolvedValueOnce(null);
        renderList();
        await waitFor(() => expect(button().disabled).toBe(false));

        type('Contra');
        submit();

        expect(screen.getByRole('alert').textContent).toContain('Could not load games');
        expect(request).toHaveBeenCalledTimes(2);
        await waitFor(() => expect(button().disabled).toBe(false));
    });
});
