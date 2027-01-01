'use client';

import { ReactElement, useRef, useState } from "react";
import { sendNewsLetterRequest, NewsletterResult } from "@/app/_client/client";
import { News } from "@/app/_db/schema/news";
import { ActionState } from "@/app/_types/types";
import { StateMessage } from "@/app/_components/common";

import "./NewsList.css";

const NONE_CHOSEN = "none";

/**
 * Turns the answer from the server into the message shown to the admin.
 */
function describeResult({ ok, sent, failed, error }: NewsletterResult): ActionState {
    if (!ok) {
        return { message: error ?? 'Could not send newsletter', success: false };
    }
    if (sent === 0 && failed === 0) {
        return { message: 'There are no subscribers to send to', success: false };
    }
    if (failed > 0) {
        return { message: `Sent to ${sent} of ${sent + failed} subscribers. ${failed} could not be sent.`, success: false };
    }
    return { message: `Sent to ${sent} subscriber${sent === 1 ? '' : 's'}`, success: true };
}

/**
 * Contains a list of all existing news. Click on the send button after choosing which news to send out to all
 * subscribed email addresses.
 */
export function NewsList({ news, sentIds }: { news: News[], sentIds: number[] }): ReactElement {
    const [selected, setSelected] = useState<string>(NONE_CHOSEN);       // the id of the chosen news, as text
    const [isSending, setSending] = useState<boolean>(false);
    const [alreadySent, setAlreadySent] = useState<number[]>([]);        // news sent since the page was opened; sentIds has the earlier ones
    const [result, setResult] = useState<ActionState>({ message: '', success: false });
    const sendingRef = useRef<boolean>(false);                           // stops a second click before the screen has updated

    const selectedId = selected === NONE_CHOSEN ? null : Number(selected);
    const isSent = (id: number): boolean => sentIds.includes(id) || alreadySent.includes(id);
    const wasSent = selectedId !== null && isSent(selectedId);
    const isDisabled = selectedId === null || isSending || wasSent;

    async function sendNewsletter(): Promise<void> {
        if (selectedId === null || isDisabled || sendingRef.current) {
            return;
        }

        sendingRef.current = true;
        setSending(true);
        setResult({ message: '', success: false });

        try {
            const outcome = await sendNewsLetterRequest(selectedId);
            if (outcome.ok && outcome.sent > 0) {
                setAlreadySent(previous => [...previous, selectedId]);      // some or all got it: sending again would repeat it
            }
            setResult(describeResult(outcome));
        } finally {
            sendingRef.current = false;
            setSending(false);
        }
    }

    return (
        <section id="newsList" className="selectSection">
            <button id="sendNewsletterButton" type="button" className="button__link" disabled={isDisabled} onClick={() => void sendNewsletter()}>
                {isSending ? 'Sending...' : wasSent ? 'Sent' : 'Send Newsletter'}
            </button>

            <h2 className="selectSection__title"> Choose Newsletter </h2>

            <select
                name="news"
                value={selected}
                disabled={isSending}
                className="selectSection__select"
                onChange={event => {
                    setSelected(event.target.value);
                    setResult({ message: '', success: false });
                }}
            >
                <option key={NONE_CHOSEN} value={NONE_CHOSEN}> --- </option>
                { news.map(element => <option key={element.id} value={String(element.id)}> {element.heading}{isSent(element.id) ? ' (sent)' : ''} </option>) }
            </select>

            <StateMessage state={result} />
        </section>
    );
}
