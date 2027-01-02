import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { TextDecoder, TextEncoder } from 'util';
import { ChatWidget } from '../ChatWidget';

Object.assign(global, { TextDecoder, TextEncoder });

let isSignedIn = false;
let path = '/';
jest.mock('next/navigation', () => ({ usePathname: () => path }));
jest.mock('../../../_auth/client-functions', () => ({ useSessionUserId: () => isSignedIn ? 'user-1' : null }));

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
    beforeEach(() => {
        isSignedIn = false;
        path = '/';
        sessionStorage.clear();
        window.matchMedia = jest.fn().mockReturnValue({ matches: false });
    });

    it.each(['button', 'Escape'])('returns focus to the chat button when closed with %s', how => {
        render(<ChatWidget />);
        fireEvent.click(screen.getByRole('button', { name: 'Open the game chat' }));

        if (how === 'Escape') {
            fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
        } else {
            fireEvent.click(screen.getByRole('button', { name: 'Close the game chat' }));
        }

        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open the game chat' }));
    });

    it('moves focus to the text field when a starter question is chosen', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => {}));
        render(<ChatWidget />);
        fireEvent.click(screen.getByRole('button', { name: 'Open the game chat' }));

        fireEvent.click(screen.getByRole('button', { name: 'Recommend a two-player game' }));

        expect(document.activeElement).toBe(screen.getByRole('textbox'));
    });

    it('moves above the keyboard of a phone', () => {
        const viewport = Object.assign(new EventTarget(), { height: window.innerHeight, offsetTop: 0, scale: 1 });
        Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true });
        render(<ChatWidget />);
        fireEvent.click(screen.getByRole('button', { name: 'Open the game chat' }));

        act(() => {
            viewport.height = window.innerHeight - 300;
            viewport.dispatchEvent(new Event('resize'));
        });

        const chat = screen.getByRole('region', { name: 'Game chat' });
        expect(chat.style.getPropertyValue('--covered-height')).toBe('300px');
        expect(chat.style.getPropertyValue('--visible-height')).toBe(`${window.innerHeight - 300}px`);
        Object.defineProperty(window, 'visualViewport', { value: undefined, configurable: true });
    });

    it('keeps what was answered when an error follows', async () => {
        global.fetch = jest.fn().mockResolvedValue(streamed('{"type":"text","text":"Try Contra"}\n{"type":"error","message":"Limit reached"}\n'));
        render(<ChatWidget />);

        ask('A shooter?');

        expect(await screen.findByText('Limit reached')).toBeInTheDocument();
        expect(screen.getByText('Try Contra')).toBeInTheDocument();
    });

    it('gives up on a request that stays silent, so that a new question can be asked', async () => {
        jest.useFakeTimers();
        global.fetch = jest.fn((_url: unknown, init?: RequestInit) =>
            new Promise<Response>((_resolve, reject) => init!.signal!.addEventListener('abort', () => reject(new Error('aborted')))));
        jest.spyOn(console, 'log').mockImplementation(() => {});
        render(<ChatWidget />);
        ask('A shooter?');

        await act(() => jest.advanceTimersByTimeAsync(35_000));

        expect(screen.getByText('The answer took too long. Try again.')).toBeInTheDocument();
        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Again' } });
        expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled();
        jest.useRealTimers();
    });

    it.each([[true, false], [false, true]])('on a small screen (%s) the text field gets focus: %s', (isSmall, hasFocus) => {
        window.matchMedia = jest.fn().mockReturnValue({ matches: isSmall });
        render(<ChatWidget />);

        fireEvent.click(screen.getByRole('button', { name: 'Open the game chat' }));

        expect(document.activeElement === screen.getByRole('textbox')).toBe(hasFocus);
    });

    it('does not scroll down while the user reads further up', async () => {
        const scrollTo = jest.fn();
        HTMLElement.prototype.scrollTo = scrollTo;
        let finish: () => void = () => {};
        global.fetch = jest.fn().mockReturnValue(new Promise(resolve => {
            finish = () => resolve(streamed('{"type":"text","text":"Try Contra."}\n'));
        }));
        render(<ChatWidget />);
        ask('A shooter?');
        const log = screen.getByRole('log');
        Object.defineProperties(log, { scrollHeight: { value: 1000 }, clientHeight: { value: 300 }, scrollTop: { value: 0 } });
        fireEvent.scroll(log);
        scrollTo.mockClear();

        finish();
        await screen.findByText('Try Contra.');

        expect(scrollTo).not.toHaveBeenCalled();
        delete (HTMLElement.prototype as Partial<HTMLElement>).scrollTo;
    });

    it('asks a starter question about the game whose page is shown', async () => {
        path = '/game/206';
        global.fetch = jest.fn().mockResolvedValue(streamed('{"type":"text","text":"A shooter."}\n'));
        render(<ChatWidget />);
        fireEvent.click(screen.getByRole('button', { name: 'Open the game chat' }));

        fireEvent.click(screen.getByRole('button', { name: 'Tell me about this game' }));

        expect(await screen.findByText('A shooter.')).toBeInTheDocument();
        expect(JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body)).toEqual({
            messages: [{ role: 'user', content: 'Tell me about this game' }], gameId: 206
        });
        expect(screen.queryByRole('list', { name: 'Example questions' })).not.toBeInTheDocument();
    });

    it.each([[true, false], [false, true]])('on a small screen (%s) a followed link leaves the chat open: %s', async (isSmall, staysOpen) => {
        window.matchMedia = jest.fn().mockReturnValue({ matches: isSmall });
        global.fetch = jest.fn().mockResolvedValue({ ok: false, json: async () => ({ message: 'Limit reached' }) });
        render(<ChatWidget />);
        ask('A shooter?');

        fireEvent.click(await screen.findByRole('link', { name: 'Go to search' }));

        expect(screen.queryByRole('textbox') !== null).toBe(staysOpen);
    });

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

    it('stops an answer, keeps what arrived and lets a new question be asked', async () => {
        const chunks = [new TextEncoder().encode('{"type":"text","text":"Try Con"}\n')];
        global.fetch = jest.fn(async (_url: unknown, init?: RequestInit) => ({
            ok: true,
            body: {
                getReader: () => ({
                    read: () => chunks.length ? Promise.resolve({ done: false, value: chunks.shift() })
                        : new Promise((_resolve, reject) => init!.signal!.addEventListener('abort', () => reject(new Error('aborted'))))
                })
            }
        }) as unknown as Response);
        jest.spyOn(console, 'log').mockImplementation(() => {});
        render(<ChatWidget />);
        ask('A shooter?');
        await screen.findByText('Try Con');

        await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Stop' })); });

        expect(screen.getByText('Stopped.')).toBeInTheDocument();
        expect(screen.getByText('Try Con')).toBeInTheDocument();
        expect(screen.queryByText('The answer took too long. Try again.')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
        expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('starts a new conversation, also while an answer is being written', async () => {
        global.fetch = jest.fn((_url: unknown, init?: RequestInit) =>
            new Promise<Response>((_resolve, reject) => init!.signal!.addEventListener('abort', () => reject(new Error('aborted')))));
        jest.spyOn(console, 'log').mockImplementation(() => {});
        render(<ChatWidget />);
        ask('A shooter?');

        await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'New conversation' })); });

        expect(screen.queryByText('A shooter?')).not.toBeInTheDocument();
        expect(screen.getByRole('list', { name: 'Example questions' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'New conversation' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
        expect(sessionStorage.getItem('chat')).toBeNull();
        expect(document.activeElement).toBe(screen.getByRole('textbox'));
    });

    it('brings the conversation back after a reload', async () => {
        global.fetch = jest.fn().mockResolvedValue(streamed('{"type":"text","text":"Try Contra."}\n'));
        const { unmount } = render(<ChatWidget />);
        ask('A shooter?');
        await screen.findByText('Try Contra.');
        unmount();

        render(<ChatWidget />);
        fireEvent.click(screen.getByRole('button', { name: 'Open the game chat' }));

        expect(screen.getByText('A shooter?')).toBeInTheDocument();
        expect(screen.getByText('Try Contra.')).toBeInTheDocument();
    });

    it('does not wait for an answer that was being written when the page was left', () => {
        sessionStorage.setItem('chat', JSON.stringify({ owner: null, entries: [{ role: 'assistant', content: '', pending: true }] }));

        render(<ChatWidget />);
        fireEvent.click(screen.getByRole('button', { name: 'Open the game chat' }));

        expect(screen.getByText('Stopped.')).toBeInTheDocument();
        expect(screen.queryByText('Searching…')).not.toBeInTheDocument();
    });

    it.each([
        ['a guest', null, true, true],
        ['the same user', 'user-1', true, true],
        ['another user', 'user-2', true, false],
        ['a user who has since signed out', 'user-1', false, false]
    ])('restores the conversation of %s: %s, signed in: %s, shown: %s', (_who, owner, signedIn, shown) => {
        isSignedIn = signedIn;
        sessionStorage.setItem('chat', JSON.stringify({ owner, entries: [{ role: 'user', content: 'My collection?' }] }));

        render(<ChatWidget />);
        fireEvent.click(screen.getByRole('button', { name: 'Open the game chat' }));

        expect(screen.queryByText('My collection?') !== null).toBe(shown);
        expect(sessionStorage.getItem('chat') !== null).toBe(shown);
    });

    it('shows the message of a refused request with a link to the search page', async () => {
        global.fetch = jest.fn().mockResolvedValue({ ok: false, json: async () => ({ message: 'Limit reached' }) });
        render(<ChatWidget />);

        ask('A shooter?');

        expect(await screen.findByText('Limit reached')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Go to search' })).toHaveAttribute('href', '/search');
    });
});
