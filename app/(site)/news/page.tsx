import type { ReactElement } from "react";
import { NewsCard } from "@/app/_components/home";
import { getAllNews } from "@/app/_db/news-db";
import { ScrollTopButton } from "@/app/_components/common/ScrollTopButton";

import "./page.css";

export const revalidate = 3600;

/**
 * All news, the most recently published first.
 */
export default async function NewsListPage(): Promise<ReactElement> {
    const news = await getAllNews();

    return (
        <main id="newsListPage">
            <h1 className="news-list__heading"> All news </h1>

            {news.length > 0
                ? <section className="news-list__cards">
                    {news.map(item => <NewsCard key={item.id} news={item} />)}
                </section>
                : <p className="news-list__empty"> No news yet </p>
            }

            <ScrollTopButton />
            <div className="darken-image-bottom" />
        </main>
    );
}
