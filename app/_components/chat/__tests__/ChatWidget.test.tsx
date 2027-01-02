import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { TextDecoder, TextEncoder } from 'util';
import { ChatWidget } from '../ChatWidget';

Object.assign(global, { TextDecoder, TextEncoder });

let isSignedIn = false;
jest.mock('../../../_auth/client-functions', () => ({ useIsAuthenticated: () => isSignedIn }));

/** A response whose body arrives in the given pieces. */
function streamed(...pieces: string[]) {
    const chunks = pieces.map(piece => new TextEncoder().encode(piece));
    return {
        ok: true,
        body: { getReader: () => ({ read: async () => chunks.length ? { done: false, value: chunks.shift() } : { done: true } }) }
    };
}

function ask(question: string) {
    fireEvent.click(screen.getByRole('button', { name: 'Open the game chat' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: question } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
}

describe('ChatWidget', () => {
    it('shows the streamed answer and links only the games it names', async () => {
        global.fetch = jest.fn().mockResolvedValue(streamed(
            '{"type":"games","games":[{"id":1,"title":"Contra"},{"id":2,"title":"Tetris"}]}\n{"type":"te',
            'xt","text":"Try Contra."}\n'
        ));
        render(<ChatWidget />);

        ask('A shooter?');

        expect(await screen.findByText('Try Contra.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Contra' })).toHaveAttribute('href', '/game/1');
        expect(screen.queryByRole('link', { name: 'Tetris' })).not.toBeInTheDocument();
    });

    it('removes the asterisks of bold text, also when they arrive in separate pieces', async () => {
        global.fetch = jest.fn().mockResolvedValue(streamed(
            '{"type":"text","text":"Yes: *"}\n{"type":"text","text":"*Contra**."}\n'
        ));
        render(<ChatWidget />);

        ask('Do you have Contra?');

        expect(await screen.findByText('Yes: Contra.')).toBeInTheDocument();
    });

    it('links the pages that the answer comes from', async () => {
        global.fetch = jest.fn().mockResolvedValue(streamed(
            '{"type":"sources","sources":[{"title":"The PPU","href":"/articles/1"}]}\n{"type":"text","text":"It draws the picture."}\n'
        ));
        render(<ChatWidget />);

        ask('What is the PPU?');

        expect(await screen.findByText('It draws the picture.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'The PPU' })).toHaveAttribute('href', '/articles/1');
    });

    it('removes the conversation when the user signs out', async () => {
        isSignedIn = true;
        global.fetch = jest.fn().mockResolvedValue(streamed('{"type":"text","text":"You have Contra."}\n'));
        const { rerender } = render(<ChatWidget />);
        ask('What do I have?');
        await screen.findByText('You have Contra.');

        isSignedIn = false;
        rerender(<ChatWidget />);

        expect(screen.queryByText('You have Contra.')).not.toBeInTheDocument();
    });

    it('shows the message of a refused request with a link to the search page', async () => {
        global.fetch = jest.fn().mockResolvedValue({ ok: false, json: async () => ({ message: 'Limit reached' }) });
        render(<ChatWidget />);

        ask('A shooter?');

        expect(await screen.findByText('Limit reached')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Go to search' })).toHaveAttribute('href', '/search');
    });
});
