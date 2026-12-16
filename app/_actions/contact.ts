'use server';

import { z } from "zod";
import { ContactState } from "@/app/_types/types";
import ContactMessageEmail from "../_components/email/ContactMessageEmail";
import { countRecentContactRequests, recordContactRequest } from "../_db/contact-db";
import { readFormValues } from "../_utils/utils";
import { sendEmail } from "../_utils/email";
import { getClientIp } from "../_utils/rate-limit";

const MAX_REQUESTS_PER_HOUR = 3;

/**
 * Send an email using the contact form.
 */
export async function sendContactEmail(_prevState: ContactState, formData: FormData): Promise<ContactState> {
    // Honeypot: real users never see or fill this field. Pretend success so bots get no signal.
    if (formData.get('website')) {
        return { message: 'The message was sent', success: true };
    }

    // What the user typed. Returned with every failure so the form can show it again.
    const values = readFormValues(formData, ['name', 'email', 'message'] as const);

    const parsed = contactSchema.safeParse(values);
    if (!parsed.success) {
        return { message: parsed.error.issues[0].message, success: false, values };
    }
    const { name, email, message } = parsed.data;

    try {
        // If the IP cannot be determined the limit is skipped: all such clients would otherwise share one bucket.
        const ip = await getClientIp();
        if (ip) {
            const recent = await countRecentContactRequests(ip, new Date(Date.now() - 60 * 60 * 1000));
            if (recent >= MAX_REQUESTS_PER_HOUR) {
                return { message: 'Too many messages. Please try again later.', success: false, values };
            }
            await recordContactRequest(ip);     // counted before sending so failed sends count too
        }

        // Awaited so a failed send is reported to the user, and so a serverless function is not stopped before the email leaves.
        await sendEmail({to: `${process.env.CONTACT_EMAIL}`, subject: 'Contact question', react: ContactMessageEmail(email, name, message)});

        return { message: 'The message was sent', success: true };      // no `values`: the form clears
    } catch (error) {
        console.log(error);
        return { message: 'The message could not be sent', success: false, values };
    }
}

const contactSchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(100, 'Name is too long'),
    email: z.email('Enter a valid email address').max(254),
    message: z.string().trim().min(10, 'Message is too short').max(2000, 'Message is too long (max 2000 characters)')
});
