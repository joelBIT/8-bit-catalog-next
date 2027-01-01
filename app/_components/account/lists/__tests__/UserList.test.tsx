import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { UserList } from '../UserList';
import type { Member } from '../../../../_types/member';

// Like Next.js, re-renders when the URL changes, both through the history methods and the back button
jest.mock('next/navigation', () => {
    const { useSyncExternalStore } = jest.requireActual('react');
    return {
        useSearchParams: () => new URLSearchParams(useSyncExternalStore((onChange: () => void) => {
            window.addEventListener('popstate', onChange);
            window.addEventListener('urlchange', onChange);
            return () => {
                window.removeEventListener('popstate', onChange);
                window.removeEventListener('urlchange', onChange);
            };
        }, () => window.location.search))
    };
});
jest.mock('../../modals', () => ({
    UserModal: ({ email, close }: { email: string, close: () => void }) => <button onClick={close}>Close {email}</button>
}));
jest.mock('../UserListEntry', () => ({
    UserListEntry: ({ user, onSelect }: { user: Member, onSelect: (user: Member) => void }) =>
        <li onClick={() => onSelect(user)}>{user.email}</li>
}));

const users = [{ id: '1', email: 'a@b.se' }] as Member[];
const open = () => fireEvent.click(screen.getByText('a@b.se'));
const modal = () => screen.queryByText('Close a@b.se');

beforeAll(() => {
    for (const method of ['pushState', 'replaceState'] as const) {
        const original = window.history[method].bind(window.history);
        window.history[method] = (...args) => {
            original(...args);
            window.dispatchEvent(new Event('urlchange'));
        };
    }
});

beforeEach(() => window.history.replaceState(null, '', '/dashboard/members'));

describe('UserList', () => {
    it('adds one history entry when the modal opens and goes back over it when closed', async () => {
        const push = jest.spyOn(window.history, 'pushState');
        const back = jest.spyOn(window.history, 'back');
        render(<UserList users={users} />);

        open();
        expect(modal()).not.toBeNull();
        fireEvent.click(modal()!);

        expect(modal()).toBeNull();
        expect(push).toHaveBeenCalledTimes(1);
        expect(back).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(window.location.search).toBe(''));
    });

    it('closes the modal when the back button is used', async () => {
        render(<UserList users={users} />);
        open();

        act(() => window.history.back());

        await waitFor(() => expect(modal()).toBeNull());
    });

    it('does not leave the page on close if the URL already had ?show', () => {
        window.history.replaceState(null, '', '/dashboard/members?show=true');
        const back = jest.spyOn(window.history, 'back');
        back.mockClear();
        render(<UserList users={users} />);

        open();
        fireEvent.click(modal()!);

        expect(back).not.toHaveBeenCalled();
        expect(window.location.search).toBe('');
    });
});
