'use client';

import {ReactElement, useEffect, useRef, useState} from "react";
import { Profile } from "@/app/_db/schema/profiles";
import { Address } from "@/app/_db/schema/addresses";
import { Game } from "@/app/_db/schema/games";
import { getAddressByUserIdRequest, getProfileByUserIdRequest } from "@/app/_client/client";
import { getMemberFavourites } from "@/app/_actions/members";
import { profileImageUrl } from "@/app/_utils/utils";

import "./UserModal.css";

/**
 * Modal showing metadata about the supplied user. The email address is used by the "Message" button.
 */
export function UserModal({ userId, email, close }: { userId: string, email: string, close: () => void }): ReactElement {
    const [profile, setProfile] = useState<Profile | null>(null);
    const [address, setAddress] = useState<Address | null>(null);
    const [favourites, setFavourites] = useState<Game[] | null>(null);          // null until loaded
    const [favouritesFailed, setFavouritesFailed] = useState<boolean>(false);
    const dialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        dialogRef.current?.showModal();
    }, []);

    useEffect(() => {
        let cancelled = false;

        Promise.all([getProfileByUserIdRequest(userId), getAddressByUserIdRequest(userId)])
            .then(([loadedProfile, loadedAddress]) => {
                if (!cancelled) {
                    setProfile(loadedProfile ?? null);
                    setAddress(loadedAddress ?? null);
                }
            })
            .catch(console.log);

        return () => { cancelled = true; };
    }, [userId]);

    useEffect(() => {
        let cancelled = false;

        getMemberFavourites(userId)
            .then(loaded => {
                if (!cancelled) {
                    setFavourites(loaded);
                    setFavouritesFailed(loaded === null);
                }
            })
            .catch(error => {
                console.log(error);
                if (!cancelled) {
                    setFavouritesFailed(true);
                }
            });

        return () => { cancelled = true; };
    }, [userId]);

    const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ');
    const cityLine = [address?.city, address?.country].filter(Boolean).join(', ');

    let favouritesContent = <h3> Loading... </h3>;
    if (favouritesFailed) {
        favouritesContent = <h3 className="message-failure"> Could not load favourites </h3>;
    } else if (favourites && favourites.length === 0) {
        favouritesContent = <h3> No favourites yet </h3>;
    } else if (favourites) {
        favouritesContent = <>{ favourites.map(game => <h3 key={game.id}> {game.title} </h3>) }</>;
    }

    return (
        <dialog id="userModal" ref={dialogRef} onClose={close}>
            <span onClick={close} className="closeButton" />

            <section id="user-information">
                {
                    profile?.image && <img src={profileImageUrl(userId, profile.image)} className="profile-image" alt="Profile image" />
                }

                <section id="user-details">
                    <h1 id="user-name"> {fullName} </h1>

                    <section id="user-address">
                        <h2> {address?.street} </h2>
                        <h2> {cityLine} </h2>
                    </section>

                    <a id="private-message" className="button__link" href={`mailto:${email}`}>
                        Message
                    </a>
                </section>
            </section>

            <section id="user-pages">
                <input type="radio" id="tabFavourites" name="tabs" defaultChecked/>
                <label htmlFor="tabFavourites">Favourites {favourites ? `(${favourites.length})` : ''}</label>
                <div className="tab">
                    <section id="ingredientInformation">
                        <article id="favouritesList">
                            {favouritesContent}
                        </article>
                    </section>
                </div>

                <input type="radio" id="tabAbout" name="tabs" />
                <label htmlFor="tabAbout">About</label>
                <div className="tab">
                    <section>
                        <h3> {profile?.bio} </h3>
                    </section>
                </div>
            </section>
        </dialog>
    );
}
