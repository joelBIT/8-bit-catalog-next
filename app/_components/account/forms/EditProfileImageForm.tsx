'use client';

import { ChangeEvent, FormEvent, ReactElement, useActionState, useState } from "react";
import { fileTypes, profileImageUrl } from "@/app/_utils/utils";
import { updateProfileImage } from "@/app/_actions/profile";
import { Profile } from "@/app/_db/schema/profiles";
import { FlashMessage, StateMessage } from "../../common";
import { IMAGE_TOO_LARGE_MESSAGE, MAX_IMAGE_BYTES } from "@/app/_utils/upload";

import "./EditProfileImageForm.css";

export function EditProfileImageForm({ profile }: { profile: Profile }): ReactElement {
    const [state, formAction] = useActionState(updateProfileImage, { message: '', success: false, image: profile.image });

    const imageUrl = profileImageUrl(profile.userId, state.image ? state.image :profile.image);

    const [sizeError, setSizeError] = useState<string>('');

    /** A file over the server's request limit never reaches the action, so the size must be checked here. */
    function isTooLarge(input: HTMLInputElement): boolean {
        const tooLarge = (input.files?.[0]?.size ?? 0) > MAX_IMAGE_BYTES;
        setSizeError(tooLarge ? IMAGE_TOO_LARGE_MESSAGE : '');
        return tooLarge;
    }

    function handleChange(event: ChangeEvent<HTMLInputElement>): void {
        isTooLarge(event.target);
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        const input = event.currentTarget.elements.namedItem('profileImage') as HTMLInputElement;
        if (isTooLarge(input)) {
            event.preventDefault();         // stops the action
        }
    }

    return (
        <form id="profileImageForm" action={formAction} onSubmit={handleSubmit}>
            <section className="edit-profile-image">
                <img src={imageUrl} className="profile-image" alt="Profile image" />

                <section className="edit-profile__change-image"> 
                    <h1 className="edit-image__title"> Change profile image </h1> 
                    <input name="profileImage" className="edit-profile__input" type="file" accept={fileTypes.toString()} onChange={handleChange} />
                </section>
            </section>

            <button className="authButton" > Update </button>

            <FlashMessage state={state} />
            <StateMessage state={{ message: sizeError, success: false }} />
        </form>
    );
}