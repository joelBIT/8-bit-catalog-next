import 'server-only';

import { eq } from 'drizzle-orm';
import { databaseClient } from './db';
import { Article } from '../_types/types';
import { articlesTable } from './schema/articles';
import { articleContentsTable } from './schema/article_contents';




/**
 * Send a GET request and retrieve all articles (without article content). Used for ArticleCards in architecturePage.
 * A failed query throws: an empty list would be cached with the page as if there were no articles.
 */
export async function getAllArticles(): Promise<Article[]> {
    const response = await databaseClient.select().from(articlesTable);
    return response.map(article => ({ ...article, articleContents: [] }));
}

/**
 * Retrieve an article and its contents.
 */
export async function getArticleById(articleId: number): Promise<Article | undefined> {
    const [article] = await databaseClient.select().from(articlesTable).where(eq(articlesTable.id, articleId)).limit(1);

    if (!article) {
        return article;
    }

    const contents = await databaseClient.select().from(articleContentsTable).where(eq(articleContentsTable.articleId, articleId));
    const fullArticle: Article = {...article, articleContents: []};

    fullArticle.articleContents = contents;
    return fullArticle;
}