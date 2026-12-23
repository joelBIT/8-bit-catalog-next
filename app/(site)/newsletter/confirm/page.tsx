import { ReactElement } from "react";
import { confirmNewsletterSubscription } from "@/app/_actions/newsletter";
import { NewsletterLinkForm } from "../../../_components/home/NewsletterLinkForm";

export default async function ConfirmNewsletterPage({ searchParams }: { searchParams: Promise<{ token?: string }> }): Promise<ReactElement> {
    const { token = '' } = await searchParams;

    return <NewsletterLinkForm title="Confirm your subscription" buttonText="Confirm" token={token} action={confirmNewsletterSubscription} />;
}
