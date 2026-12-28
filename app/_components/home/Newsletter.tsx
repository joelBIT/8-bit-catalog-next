'use client';

import { ReactElement, useActionState } from "react";
import { createNewsletterSubscription } from "@/app/_actions/newsletter";
import { useFlashMessage } from "@/app/_hooks";

import "./Newsletter.css";

export function Newsletter(): ReactElement {
    const [state, formAction] = useActionState(createNewsletterSubscription, { message: '', success: false });
    const showMessage = useFlashMessage(state);         // visible for a fixed time, restarted by every new result

    return (
        <section id="newsletter">
            <h2 className="newsletter-heading"> Newsletter </h2>

            <p className="newsletter-text">
                News, updates and exclusive goodies directly in your inbox.
            </p>

            <form id="newsletterSignup" action={formAction}>
                <input id="subscribeEmail" type="email" name="email" placeholder="Enter Email" required={true} autoComplete="off" />

                <button className="navigation-link">
                    Subscribe 
                    <span className="material-symbols-outlined">notifications_active</span>
                </button>
            </form>

            {
                showMessage ?
                    <h2 className={state?.success ? "message-success" : "message-failure"}>
                        {state?.message}
                    </h2> : <></>
            }
        </section>
    )
}