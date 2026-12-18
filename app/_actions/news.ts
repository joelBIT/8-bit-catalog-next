'use server';

import { revalidatePath } from "next/cache";
import { isAuthenticatedAdmin } from "../_auth/server-functions";
import { createNews } from "../_db/news-db";
import { ActionState } from "../_types/types";
import { URL_HOME, URL_NEWS_PAGE, URL_NEWSLETTER_PAGE } from "../_utils/utils";

// The same limits as when news is sent as a newsletter (see api/newsletter/route.ts): news that is longer could never be sent.
const MAX_HEADING_LENGTH = 150;
const MAX_TEXT_LENGTH = 10_000;

/**
 * Create news. It is possible to send out news as a newsletter. Only Admin is allowed to create news.
 */
export async function createNewsAction(_prevState: ActionState, formData: FormData): Promise<ActionState> {
    const isAdmin = await isAuthenticatedAdmin();
    if (!isAdmin) {
        return { message: 'Only admins may create news', success: false };
    }
        
    const heading = String(formData.get('heading') ?? '').trim();
    const text = String(formData.get('message') ?? '').trim();
    if (!heading || !text) {
        return { message: 'Heading and text are required', success: false };
    }
    if (heading.length > MAX_HEADING_LENGTH) {
        return { message: `The heading is too long (max ${MAX_HEADING_LENGTH} characters)`, success: false };
    }
    if (text.length > MAX_TEXT_LENGTH) {
        return { message: `The text is too long (max ${MAX_TEXT_LENGTH} characters)`, success: false };
    }

    try {
        await createNews(heading, text);
    } catch (error) {
        console.log(error);
        return { message: 'The news could not be created', success: false };
    }

    // The home page, the news list and this admin list are cached, so they must be rebuilt to show the new item.
    revalidatePath(URL_HOME);
    revalidatePath(URL_NEWS_PAGE);
    revalidatePath(URL_NEWSLETTER_PAGE);
    return { message: 'The news was successfully created', success: true };
}
