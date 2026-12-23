'use client';

import { ReactElement, useActionState } from "react";
import { ActionState } from "@/app/_types/types";
import { StateMessage } from "@/app/_components/common/StateMessage";

import "./NewsletterLinkForm.css";

type Props = {
    title: string;
    buttonText: string;
    token: string;
    action: (state: ActionState, formData: FormData) => Promise<ActionState>;
};

/**
 * A button that acts on the token from an email link. A button press is required because mail scanners open links on
 * their own.
 */
export function NewsletterLinkForm({ title, buttonText, token, action }: Props): ReactElement {
    const [state, formAction, isPending] = useActionState(action, { message: '', success: false });

    return (
        <main id="newsletterLink">
            <h1 className="newsletter-link__heading"> {title} </h1>

            {!state.success &&
                <form action={formAction}>
                    <input type="hidden" name="token" value={token} />
                    <button className="button__link" disabled={isPending}> {buttonText} </button>
                </form>
            }

            <StateMessage state={state} />
        </main>
    );
}
