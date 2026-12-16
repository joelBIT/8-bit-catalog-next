'use server';

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { APIError } from "better-auth/api";
import { auth } from "@/app/auth";
import { ActionState } from "../_types/types";
import { URL_DASHBOARD_PAGE } from "../_utils/utils";
import { emailKey, getClientIp, isRateLimited, RateLimit } from "../_utils/rate-limit";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS_PER_IP = 10;
const MAX_ATTEMPTS_PER_EMAIL = 5;   // also stops an attacker who rotates IP addresses against one account

export async function login(_prevState: ActionState, formData: FormData): Promise<ActionState> {
    const email = String(formData.get('email') ?? '');
    const password = String(formData.get('password') ?? '');

    try {
        const ip = await getClientIp();
        const limits: RateLimit[] = [{ key: emailKey(email), max: MAX_ATTEMPTS_PER_EMAIL, windowMs: WINDOW_MS }];
        if (ip) {
            limits.push({ key: `ip:${ip}`, max: MAX_ATTEMPTS_PER_IP, windowMs: WINDOW_MS });
        }
        if (await isRateLimited('login', limits)) {
            return { message: 'Too many attempts. Please try again later.', success: false };
        }

        await auth.api.signInEmail({
            body: {
                email,
                password,
                rememberMe: true
            },
            headers: await headers()
        });

    } catch (error) {
        console.log(error);
        if (error instanceof APIError && error.body?.code === 'EMAIL_NOT_VERIFIED') {
            return { message: 'Please verify your email first. We have sent you a new link.', success: false };
        }
        return { message: 'Could not log in', success: false };
    }

    revalidatePath('/', 'layout');
    redirect(URL_DASHBOARD_PAGE);
}
