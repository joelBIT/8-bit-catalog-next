'use server';

import { revalidatePath } from "next/cache";
import { isAuthenticatedAdmin } from "../_auth/server-functions";
import { createNews } from "../_db/news-db";
import { ActionState } from "../_types/types";
import { URL_HOME, URL_NEWS_PAGE } from "../_utils/utils";

/**
 * Create news. It is possible to send out news as a newsletter. Only Admin is allowed to create news.
 */
export async function createNewsAction(_prevState: ActionState, formData: FormData): Promise<ActionState> {
    const isAdmin = await isAuthenticatedAdmin();
    if (!isAdmin) {
        return { message: 'Only admins may create news', success: false };
    }
        
    const heading = formData.get('heading') as string;
    const text = formData.get('message') as string;
    if (!heading || !text) {
        return { message: 'Heading and text are required', success: false };
    }

    try {
        await createNews(heading, text);
    } catch (error) {
        console.log(error);
        return { message: 'The news could not be created', success: false };
    }

    // The home page and the news list are cached, so they must be rebuilt to show the new item.
    revalidatePath(URL_HOME);
    revalidatePath(URL_NEWS_PAGE);
    return { message: 'The news was successfully created', success: true };
}
