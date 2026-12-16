'use server';

import { requireUser } from "../_auth/server-functions";
import { InvalidFileError, isChosenFile } from "../_db/files-db";
import { updateProfileByUserId, updateProfileImageById } from "../_db/profiles-db";
import { InsertProfile, insertProfileSchema } from "../_db/schema/profiles";
import { ActionState } from "../_types/types";

/**
 * Updates profile information.
 */
export async function updateProfile(_prevState: ActionState, formData: FormData): Promise<ActionState & Omit<InsertProfile, "userId">> {
    const user = await requireUser();
    const rawData: InsertProfile = {
        firstName: formData.get('first_name') as string,
        lastName: formData.get('last_name') as string,
        birthDate: formData.get('birth_date') ? new Date(formData.get('birth_date') as string) : null,
        phone: formData.get('phone') as string,
        bio: formData.get('bio') as string,
        userId: user.id
    }

    const { userId, ...values } = rawData;
    const validatedFields = insertProfileSchema.safeParse(rawData);
    if (!validatedFields.success) {
        return { message: 'The account could not be updated', success: false, ...values };
    }

    try {
        await updateProfileByUserId({...validatedFields.data});
        return { message: 'The account was successfully updated', success: true, ...values };
    } catch (error) {
        console.log(error);
        return { message: 'The account could not be updated', success: false, ...values};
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
