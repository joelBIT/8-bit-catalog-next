'use server';

import { headers } from "next/headers";
import { APIError } from "better-auth/api";
import { ActionState } from "../_types/types";
import { auth } from "../auth";
import { createAddressAndProfile } from "../_db/users-db";
import { isFutureDate, MAX_LENGTH } from "../_utils/profile-rules";
import { TOO_MANY_ATTEMPTS } from "../_utils/auth-limits";

export async function register(_prevState: ActionState, formData: FormData): Promise<ActionState> {
    const field = (name: string) => String(formData.get(name) ?? '');   // a crafted request may omit fields

    const password = field('password');
    const passwordRepeat = field('passwordRepeat');
    const email = field('email');
    const phone = field('phone');
    const street = field('street');
    const city = field('city');
    const country = field('country');
    const name = field('name');
    let birthDateValue: string | null = field('birth_date');

    if (birthDateValue.length == 0 || birthDateValue.includes("null")) {
        birthDateValue = null;
    }

    let birthDate: Date | null = null;
    if (birthDateValue) {
        birthDate = new Date(birthDateValue);
        if (Number.isNaN(birthDate.getTime()) || isFutureDate(birthDate)) {
            return { message: 'Enter a valid birth date', success: false };
        }
    }

    if (password !== passwordRepeat) {
        return { message: 'Passwords must be equal', success: false };
    }

    if (password.length < 8) {
        return { message: 'Password must be at least 8 characters', success: false };
    }

    if (!/\d/.test(password)) {
        return { message: 'Password must contain at least 1 number', success: false };
    }

    if (!name || name.length < 1) {
        return { message: 'Must supply a name', success: false };
    }

    const limited = [
        ['Name', name, MAX_LENGTH.name],
        ['Phone number', phone, MAX_LENGTH.phone],
        ['Street', street, MAX_LENGTH.street],
        ['City', city, MAX_LENGTH.city],
        ['Country', country, MAX_LENGTH.country]
    ] as const;
    const tooLong = limited.find(([, value, max]) => value.length > max);
    if (tooLong) {
        return { message: `${tooLong[0]} is too long (max ${tooLong[2]} characters)`, success: false };
    }

    try {
        const data = await auth.api.signUpEmail({       // TODO: Handle when user trying to sign up with existing email and other problems
            body: {
                name,
                email,
                password
            },
            headers: await headers()        // This endpoint requires session cookies.
        });

        // The account and the activation email exist now, so a failure to save the extra details must not be reported as a failed
        // sign-up. The profile is created when it is first needed and the user can fill in the details in settings.
        try {
            await createAddressAndProfile(data.user.id, {userId: data.user.id, phone, birthDate}, {userId: data.user.id, street, city, country});
        } catch (error) {
            console.log(error);
        }
        return { message: 'If this email can be used, an activation link has been sent. Check your inbox.', success: true };
    } catch (error) {
        console.log(error);
        if (error instanceof APIError && error.body?.code === TOO_MANY_ATTEMPTS) {
            return { message: 'Too many attempts. Please try again later.', success: false };
        }
        return { message: 'Could not create account', success: false };
    }
}
