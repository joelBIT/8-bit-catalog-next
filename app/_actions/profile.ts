'use server';

import { z } from "zod";
import { requireUser } from "../_auth/server-functions";
import { InvalidFileError, isChosenFile } from "../_db/files-db";
import { updateProfileByUserId, updateProfileImageById } from "../_db/profiles-db";
import { InsertProfile } from "../_db/schema/profiles";
import { ActionState } from "../_types/types";
import { isFutureDate, MAX_LENGTH } from "../_utils/profile-rules";
import { readFormValues } from "../_utils/utils";

const tooLong = (label: string, max: number) => `${label} is too long (max ${max} characters)`;

const profileSchema = z.object({
    firstName: z.string().trim().max(MAX_LENGTH.firstName, tooLong('First name', MAX_LENGTH.firstName)),
    lastName: z.string().trim().max(MAX_LENGTH.lastName, tooLong('Last name', MAX_LENGTH.lastName)),
    phone: z.string().trim().max(MAX_LENGTH.phone, tooLong('Phone number', MAX_LENGTH.phone)),
    // A textarea sends line breaks as two characters, but counts them as one for maxLength
    bio: z.string().transform(text => text.replace(/\r\n/g, '\n').trim())
        .pipe(z.string().max(MAX_LENGTH.bio, tooLong('Bio', MAX_LENGTH.bio))),
    birthDate: z.date('Enter a valid birth date').refine(date => !isFutureDate(date), 'Birth date cannot be in the future').nullable()
});

/**
 * Updates profile information.
 */
export async function updateProfile(_prevState: ActionState, formData: FormData): Promise<ActionState & Omit<InsertProfile, "userId">> {
    const user = await requireUser();
    const { birth_date, first_name, last_name, phone, bio } = readFormValues(formData, ['first_name', 'last_name', 'phone', 'bio', 'birth_date'] as const);

    // What the user typed. Returned with every failure so the form can show it again.
    const values = { firstName: first_name, lastName: last_name, phone, bio, birthDate: birth_date ? new Date(birth_date) : null };

    const parsed = profileSchema.safeParse(values);
    if (!parsed.success) {
        return { message: parsed.error.issues[0].message, success: false, ...values };
    }

    try {
        // The user id comes from the session, never from the form
        await updateProfileByUserId({ ...parsed.data, userId: user.id });
        return { message: 'The account was successfully updated', success: true, ...parsed.data };
    } catch (error) {
        console.log(error);
        return { message: 'The account could not be updated', success: false, ...values };
    }
}

/**
 * Update profile image. The image is checked on the server (type, content and size) before it is stored.
 */
export async function updateProfileImage(_prevState: ActionState & {image: string}, formData: FormData): Promise<ActionState & {image: string}> {
    const user = await requireUser();
    try {
        const profileImage = formData.get('profileImage');
        if (isChosenFile(profileImage)) {                                    // Profile image has been changed
            const storedName = await updateProfileImageById(user.id, profileImage);    // Upload new profile image
            return { message: 'The profile image was successfully updated', success: true, image: storedName };
        } else {
            return { message: 'The profile image was successfully updated', success: true, image: _prevState.image };
        }
    } catch (error) {
        console.log(error);
        if (error instanceof InvalidFileError) {
            return { message: error.message, success: false, image: _prevState.image };
        }
        return { message: 'The profile image could not be updated', success: false, image: _prevState.image };
    }
}
