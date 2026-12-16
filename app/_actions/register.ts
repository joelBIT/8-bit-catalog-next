'use server';

import { headers } from "next/headers";
import { ActionState } from "../_types/types";
import { auth } from "../auth";
import { createAddressAndProfile } from "../_db/users-db";
import { getClientIp, isRateLimited } from "../_utils/rate-limit";

const WINDOW_MS = 60 * 60 * 1000;
const MAX_REGISTRATIONS_PER_IP = 5;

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
        if (Number.isNaN(birthDate.getTime()) || birthDate.getTime() > Date.now()) {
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

    try {
        // Checked after the cheap validation above so a mistyped form does not use up an attempt.
        const ip = await getClientIp();
        if (ip && await isRateLimited('register', [{ key: `ip:${ip}`, max: MAX_REGISTRATIONS_PER_IP, windowMs: WINDOW_MS }])) {
            return { message: 'Too many attempts. Please try again later.', success: false };
        }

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
        return { message: 'Could not create account', success: false };
    }
}
