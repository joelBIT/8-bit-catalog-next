'use server';

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { APIError } from "better-auth/api";
import { z } from "zod";
import { auth } from "../auth";
import { ActionState } from "../_types/types";
import { isAuthenticatedAdmin } from "../_auth/server-functions";
import { getFavouritesByUserId } from "../_db/favourites-db";
import { Game } from "../_db/schema/games";
import { markEmailVerified, tryEnsureProfileAndAddress } from "../_db/users-db";
import { ROLE_USER, URL_MEMBERS_PAGE } from "../_utils/utils";

const memberSchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(100, 'Name is too long (max 100 characters)'),
    email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address').max(254)),
    // The same rules as when a person registers themselves
    password: z.string().min(8, 'Password must be at least 8 characters').regex(/\d/, 'Password must contain at least 1 number')
});

/**
 * Creates a member account. Only admins may do this. The account is created verified: the admin vouches for the email address,
 * so no activation email is sent and the member can sign in right away with the password the admin chose.
 */
export async function createMember(_prevState: ActionState, formData: FormData): Promise<ActionState> {
    if (!(await isAuthenticatedAdmin())) {
        return { message: 'Only admins may add members', success: false };
    }

    const parsed = memberSchema.safeParse({
        name: String(formData.get('name') ?? ''),
        email: String(formData.get('email') ?? ''),
        password: String(formData.get('password') ?? '')
    });
    if (!parsed.success) {
        return { message: parsed.error.issues[0].message, success: false };
    }
    const { name, email, password } = parsed.data;

    let userId: string;
    try {
        const { user } = await auth.api.createUser({
            body: { email, password, name, role: ROLE_USER },
            headers: await headers()            // the admin's session: Better Auth checks the permission again
        });
        userId = user.id;
    } catch (error) {
        console.log(error);
        if (error instanceof APIError && (error.body?.code === 'USER_ALREADY_EXISTS' || /already exists/i.test(error.body?.message ?? ''))) {
            return { message: 'A member with this email already exists', success: false };
        }
        return { message: 'Could not add member', success: false };
    }

    // The account exists from here on, so problems below are reported without suggesting it was not created.
    await tryEnsureProfileAndAddress(userId);       // normally done by the create hook already; repeating it is harmless
    try {
        await markEmailVerified(userId);
    } catch (error) {
        console.log(error);
        return { message: 'The member was added, but the email could not be marked as verified. They will be asked to verify it when signing in.', success: false };
    }

    revalidatePath(URL_MEMBERS_PAGE);
    return { message: `${email} was added`, success: true };
}

/**
 * Returns the favourite games of a member, or null if they could not be loaded. Only admins may do this.
 */
export async function getMemberFavourites(userId: string): Promise<Game[] | null> {
    if (!(await isAuthenticatedAdmin()) || typeof userId !== 'string' || userId.length === 0) {
        return null;
    }

    try {
        return await getFavouritesByUserId(userId);
    } catch (error) {
        console.log(error);
        return null;
    }
}
