import { ReactNode, Suspense } from "react";
import type { Metadata } from "next";
import { Header } from "@/app/_components/header";
import { Footer } from "@/app/_components/footer";
import { CollectionNotice } from "@/app/_components/common/CollectionNotice";
import { ChatWidget } from "@/app/_components/chat/ChatWidget";
import { CollectionProvider, OptionsProvider } from "@/app/_contexts";

export const metadata: Metadata = {
    title: "The 8-bit Catalog",
    description: "Contains information about 8-bit NES games",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
    return (
        <Suspense>
            <OptionsProvider>
                <CollectionProvider>
                    <Header />
                    {children} 
                    <Footer />
                    <CollectionNotice />
                    {process.env.GROQ_API_KEY && <ChatWidget />}
                </CollectionProvider>
            </OptionsProvider>
        </Suspense>
    );
}
