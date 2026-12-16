'use client';

import { ReactElement, useState } from "react";
import Image from "next/image";
import type { Member } from "@/app/_types/member";
import { DEFAULT_PROFILE_IMAGE, getMonthText, profileImageUrl } from "@/app/_utils/utils";

import "./UserListEntry.css";

/**
 * Corresponds to an entry in a user list. The 'enrolled' parameter is the date when the user was registered.
 * Everything shown here comes with the member, so the entry makes no requests of its own.
 */
export function UserListEntry({ user, onSelect } : { user: Member, onSelect: (user: Member) => void }): ReactElement {
    const [showModal, setShowModal] = useState<boolean>(false);
    const imageUrl = profileImageUrl(user.id, user.profileImage || DEFAULT_PROFILE_IMAGE);      // default image if the user has no profile

    function convertDate(date: Date): string {
        return `${getMonthText(date.getMonth())} ${date.getUTCDate()}, ${date.getFullYear()}`;
    }

    return (
        <li className="userListEntry" key={user.id}>
            <Image
                src={imageUrl}
                unoptimized
                className="listEntry-figure__cover"
                onMouseEnter={() => setShowModal(true)}
                onMouseLeave={() => setShowModal(false)}
                onClick={() => onSelect(user)}
                alt="Member profile image"
                width={100}
                height={100}
            />

            <section className={showModal ? "image-modal-show" : "hidden"}>
                <Image
                    src={imageUrl}
                    unoptimized
                    className="listEntry-figure__cover"
                    alt="Member profile image"
                    width={300}
                    height={300}
                />
            </section>

            <section className="userListEntry-information">
                <h2 className="user-email">
                    <section className="user-email__link" onClick={() => onSelect(user)}>
                        {user.email}
                    </section>
                </h2>

                <section className="userListEntry-details">
                    <article className="details-column">
                        <section className="details-section">
                            <h2 className="details__heading"> Name: </h2>
                            <h2 className="details__text"> {user.name} </h2>
                        </section>

                        <section className="details-section">
                            <h2 className="details__heading"> Role: </h2>
                            <h2 className="details__text"> {user.role} </h2>
                        </section>
                    </article>
                    
                    <article className="details-column">
                        <section className="details-section">
                            <h2 className="details__heading"> Account: </h2>
                            <h2 className="details__text"> {user.banned ? "Inactive" : "Active"} </h2>
                        </section>

                        <section className="details-section">
                            <h2 className="details__heading"> Enrolled: </h2>
                            <h2 className="details__text"> {convertDate(new Date(user.createdAt))} </h2>
                        </section>
                    </article>
                </section>
            </section>
        </li>
    );
}
