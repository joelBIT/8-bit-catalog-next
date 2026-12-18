'use server';

import { z } from "zod";
import { requireUser } from "../_auth/server-functions";
import { updateUserAddress } from "../_db/addresses-db";
import { AddressState } from "../_types/types";
import { readFormValues } from "../_utils/utils";

// The form fields are named like the database columns in snake_case (zip_code); the table calls the same field zipCode.
// All fields may be empty (the columns default to an empty text), but none may be unreasonably long.
const addressSchema = z.object({
    street: z.string().trim().max(200, 'Street is too long (max 200 characters)'),
    city: z.string().trim().max(100, 'City is too long (max 100 characters)'),
    zip_code: z.string().trim().max(20, 'Zip code is too long (max 20 characters)'),
    country: z.string().trim().max(100, 'Country is too long (max 100 characters)')
});

export async function updateAddress(_prevState: AddressState, formData: FormData): Promise<AddressState> {
    // Outside the try block: requireUser redirects to login by throwing, and a catch would swallow that.
    const user = await requireUser();

    // What the user typed. Returned with every failure so the form can show it again.
    const values = readFormValues(formData, ['zip_code', 'city', 'country', 'street'] as const);
    const parsed = addressSchema.safeParse(values);
    if (!parsed.success) {
        return { message: parsed.error.issues[0].message, success: false, ...values };
    }

    try {
        const { street, city, zip_code, country } = parsed.data;
        // The user id comes from the session, never from the form: a user can only change their own address.
        await updateUserAddress({ userId: user.id, street, city, zipCode: zip_code, country });
        return { message: 'The address was successfully updated', success: true, ...values };
    } catch (error) {
        console.log(error);
        return { message: 'The address could not be updated', success: false, ...values };
    }
}
