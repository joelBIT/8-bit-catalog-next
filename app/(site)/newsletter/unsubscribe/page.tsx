import { ReactElement } from "react";
import { cancelNewsletterSubscription } from "@/app/_actions/newsletter";
import { NewsletterLinkForm } from "../../../_components/home/NewsletterLinkForm";

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string }> }): Promise<ReactElement> {
    const { token = '' } = await searchParams;

    return <NewsletterLinkForm title="Unsubscribe from the newsletter" buttonText="Unsubscribe" token={token} action={cancelNewsletterSubscription} />;
}
