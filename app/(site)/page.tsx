import { Suspense, type ReactElement } from "react";
import Link from "next/link";
import { Logo, Newsletter, SuggestionList, NewsCard } from "@/app/_components/home";
import { getAllTitles } from "../_db/games-db";
import { getTopNews } from "../_db/news-db";
import { URL_NEWS_PAGE } from "../_utils/utils";

import "./page.css";

export const revalidate = 3600;

/**
 * Landing page of the application.
 */
export default async function Home(): Promise<ReactElement> {

    return (
        <main id="landingPage">
            <section id="firstSection">
                <section id="catalogDescription">
                    <section className="logo-section">
                        <Logo />
                    </section>
                    
                    <section id="searchGameArea">
                        <p className="search-text">
                            A catalog, an archive, and a clubhouse. All built for one console that never really left.
                            Choose among approximately <b className="highlight">1000</b> games released for the <b className="highlight">Nintendo Entertainment System</b>.
                        </p>
                        <Suspense fallback={<p className="search-text"> Loading games... </p>}>
                            <GameSuggestions />
                        </Suspense>
                    </section>
                </section>

                <div className="darken-image-first" />
            </section>

            <section id="secondSection">
                <h2 className="recent-news__heading">
                    Most recent news
                </h2>

                <section id="newsCards">
                    <Suspense fallback={null}>
                        <RecentNews />
                    </Suspense>
                </section>

                <Link href={URL_NEWS_PAGE} className="button__link all-news__link"> All news </Link>
            </section>

            <Newsletter />
            <div className="darken-image-bottom" />
        </main>
    );
}

async function GameSuggestions(): Promise<ReactElement> {
    return <SuggestionList options={await getAllTitles()} />;
}

/**
 * Cards for the 6 most recently published news.
 */
async function RecentNews(): Promise<ReactElement> {
    const latest = await getTopNews(6);
    return <>{latest.map(item => <NewsCard key={item.id} news={item} />)}</>;
}
