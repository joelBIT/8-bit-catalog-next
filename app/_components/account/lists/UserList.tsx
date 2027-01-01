'use client';

import {ReactElement, useRef, useState} from "react";
import {useSearchParams} from "next/navigation";
import type { Member } from "@/app/_types/member";
import { UserModal } from "../modals";
import { UserListEntry } from "./UserListEntry";

import "./UserList.css";

/**
 * The list of members. The open modal has one history entry of its own (?show=true), so the back button closes it,
 * and closing it in any other way removes that entry again.
 */
export function UserList({ users }: { users: Member[] }): ReactElement {
    const searchParams = useSearchParams();
    const [selectedUser, setSelectedUser] = useState<Member | null>(null);
    const addedEntry = useRef<boolean>(false);         // false if ?show was already there, e.g. after a reload
    const openUser = searchParams.get('show') ? selectedUser : null;

    function openUserModal(user: Member): void {
        const params = new URLSearchParams(window.location.search);
        addedEntry.current = !params.has('show');
        if (addedEntry.current) {
            params.set('show', "true");
            window.history.pushState(null, '', `?${params.toString()}`);
        }
        setSelectedUser(user);
    }

    function closeUserModal(): void {
        setSelectedUser(null);              // removes the modal at once, so it cannot be closed twice

        if (addedEntry.current) {
            window.history.back();
        } else {
            const params = new URLSearchParams(window.location.search);
            params.delete('show');
            window.history.replaceState(null, '', params.size > 0 ? `?${params.toString()}` : window.location.pathname);
        }
    }

    return (
        <ul id="userList">
            { openUser && <UserModal userId={openUser.id} email={openUser.email} close={closeUserModal} /> }

            { users.map(user => <UserListEntry user={user} key={user.id} onSelect={openUserModal} />) }
        </ul>
    );
}
