import 'server-only';

import { sql } from 'drizzle-orm';
import { URL_ARTICLES_PAGE, URL_FAQ_PAGE, URL_NEWS_PAGE, URL_TIMELINE_PAGE } from '../_utils/utils';
import { anyWordQuery } from './chat-search-db';
import { databaseClient } from './db';
import { articleContentsTable } from './schema/article_contents';
import { articlesTable } from './schema/articles';
import { faqTable } from './schema/faqs';
import { newsTable } from './schema/news';
import { timelineEventsTable } from './schema/timeline_events';

export const CONTENT_SOURCES = ['faq', 'articles', 'news', 'timeline'] as const;
export type ContentSource = typeof CONTENT_SOURCES[number];

/** Few and short passages, since everything returned counts against the model's token quota. */
const MAX_PASSAGES = 4;
const PASSAGE_LENGTH = 600;

export type Passage = {
    source: ContentSource;
    title: string;
    text: string;
    /** The page on the site where the whole text is. */
    href: string;
    date: string | null;
};

/** Every text the chat can search, as rows with the same columns: one per FAQ, article part, news and timeline event. */
const content = sql`
    select 'faq' as source, ${faqTable.question} as title, ${faqTable.answer} as body,
        ${faqTable.question} || ' ' || ${faqTable.answer} as searched, ${URL_FAQ_PAGE}::text as href, null::date as date
    from ${faqTable}
    union all
    select 'articles', ${articlesTable.title}, ${articlesTable.introduction} || ' ' || ${articlesTable.text},
        ${articlesTable.title} || ' ' || array_to_string(${articlesTable.tags}, ' ') || ' ' || ${articlesTable.introduction} || ' ' || ${articlesTable.text},
        ${URL_ARTICLES_PAGE}::text || '/' || ${articlesTable.id}, null
    from ${articlesTable}
    union all
    select 'articles', ${articlesTable.title} || ': ' || ${articleContentsTable.heading}, ${articleContentsTable.text},
        ${articlesTable.title} || ' ' || ${articleContentsTable.heading} || ' ' || ${articleContentsTable.text},
        ${URL_ARTICLES_PAGE}::text || '/' || ${articlesTable.id}, null
    from ${articleContentsTable} join ${articlesTable} on ${articlesTable.id} = ${articleContentsTable.articleId}
    union all
    select 'news', ${newsTable.heading}, ${newsTable.text}, ${newsTable.heading} || ' ' || ${newsTable.text},
        ${URL_NEWS_PAGE}::text || '/' || ${newsTable.id}, ${newsTable.published}
    from ${newsTable}
    union all
    select 'timeline', ${timelineEventsTable.year} || ': ' || ${timelineEventsTable.title}, ${timelineEventsTable.text},
        ${timelineEventsTable.year} || ' ' || ${timelineEventsTable.title} || ' ' || ${timelineEventsTable.text},
        ${URL_TIMELINE_PAGE}::text, null
    from ${timelineEventsTable}
`;

/** All searchable texts, for correcting the spelling of search words. */
export async function getSearchableTexts(): Promise<string[]> {
    const rows = await databaseClient.execute<{ searched: string }>(sql`select searched from (${content}) as content`);
    return [...rows].map(row => row.searched);
}

/**
 * The passages that best match any of the words, optionally from one source only. Without words the newest are returned,
 * which is only meaningful for news, so news is then the default source. Long texts are cut down to the parts that match.
 */
export async function searchContent(text: string, source?: ContentSource): Promise<Passage[]> {
    const words = anyWordQuery(text);
    const from = source ?? (words ? null : 'news');
    const query = sql`websearch_to_tsquery('english', ${words})`;
    const document = sql`to_tsvector('english', searched)`;

    const passage = words
        ? sql`case when length(body) <= ${PASSAGE_LENGTH} then body else
            ts_headline('english', body, ${query}, 'StartSel="", StopSel="", MaxFragments=3, MinWords=15, MaxWords=35') end`
        : sql`left(body, ${PASSAGE_LENGTH})`;

    const rows = await databaseClient.execute<Passage>(sql`
        select source, title, ${passage} as text, href, date::text as date
        from (${content}) as content
        where ${words ? sql`${document} @@ ${query}` : sql`true`} and ${from ? sql`source = ${from}` : sql`true`}
        order by ${words ? sql`ts_rank(${document}, ${query}, 1) desc,` : sql``} content.date desc nulls last, title
        limit ${MAX_PASSAGES}
    `);

    return [...rows];
}
