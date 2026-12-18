import { ReactElement } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Article } from "@/app/_types/types";
import { URL_ARTICLES_PAGE } from "@/app/_utils/utils";
import { parseRecordId } from "@/app/_utils/ids";
import { getArticleById } from "@/app/_db/articles-db";
import ErrorPage from "@/app/_components/common/ErrorPage";

import "./page.css";

/**
 * Article about some part of the NES architecture.
 */
export default async function ArticlePage({params}: {params: Promise<{ id: string }>}): Promise<ReactElement> {
    const { id } = await params;
    const articleId = parseRecordId(id);
    if (articleId === null) {
        notFound();         // not a possible id, so there is nothing to look up
    }
    let article: Article | undefined;
    
    try {
        article = await getArticleById(articleId);
    } catch (error) {
        console.log(error);
        return ( <ErrorPage text={`Could not load article with id ${id}`} /> )
    }

    if (!article) {
        notFound();
    }

    return (
        <main id="articlePage">
            <figure id="article-figure">
                <Image 
                    src={URL_ARTICLES_PAGE + "/" + article.image}
                    className="article-image" 
                    alt="Article image" 
                    width={1232} 
                    height={480} 
                    loading="eager" 
                />

                <section className="article-heading">
                    <h2 className="article-title">{article.title}</h2>
                    <p className="article-introduction">{article.introduction}</p>
                </section>
            </figure>

            <section className="article-contents">
                <h2 className="article-text">{article.text}</h2>

                {
                    article.articleContents?.map(content => 
                        <section key={content.heading} className="content-section">
                            <h2 className="content__heading">{content.heading}</h2>
                            <p className="content__text">{content.text}</p>
                        </section>
                    )
                }
            </section>

            <div className="darken-image-bottom" />
        </main>
    )
}
