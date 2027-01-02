# The game chat

The chat recommends games, helps identify a half-remembered one and answers questions about the console and the site. It is a language model hosted by [Groq](https://console.groq.com) that **searches the database through a few functions**, called tools. Nothing is copied or used for training by this project: the data is looked up when someone asks, so changes made by an administrator show up immediately.

This is retrieval-augmented generation (RAG) with ordinary database queries. There are no embeddings and no vector database.

## How a question is answered

```
ChatWidget  →  POST /api/chat  →  answer.ts  ⇄  model on Groq
    ↑                                  ⇅
    └──── streamed answer ─────      tools  →  Postgres
```

1. The widget sends the last six messages and, on a game page, the id of that game. The server stores no conversations.
2. The route validates the request, applies the rate limits and, for a signed-in user, reads the user id from the session.
3. The model receives the instructions, the conversation and a description of each tool.
4. The model picks a tool, for example `searchGames` with `minPlayers: 2`. The server runs the query and returns the rows to the model.
5. The model answers from those rows. It gets at most four steps, so it can search again or look up one game.
6. The answer is streamed to the browser as one JSON object per line: a piece of text, games to link, pages to read more on, or an error.

## The widget

- An error is shown after whatever part of the answer has arrived.
- The server gives an answer 30 seconds. The browser gives up after 35 seconds without receiving anything.
- The conversation follows new text only while it is scrolled to the end.
- On small screens the text field is not focused when the chat opens, so the keyboard does not cover the example questions.
- The chat moves and shrinks to stay above a phone's keyboard (`useVisibleArea.ts`).
- Focus returns to the chat button when the chat is closed, and the line above the text field is highlighted while the field has focus.
- A game that was looked up is linked if the answer names it (`mentionedGames.ts`). Punctuation, "the" and Roman numerals make no difference, and a subtitle can be left out if that does not make the name fit several games.
- An answer can be stopped. What has arrived is kept, and the question still counts towards the limits.
- The conversation is kept in the browser tab (`sessionStorage`), so it survives a reload and is gone when the tab is closed. One held while signed in is only shown to the same user (`conversation.ts`).
- The button in the title bar starts a new conversation and removes the saved one.
- Example questions are shown until the first question is asked. They differ on a game page and for signed-in users.
- On a game page, "this game" means the one shown. The browser sends only its id, and the title is looked up on the server.
- On screens at most 700 pixels wide, following a link closes the chat. The conversation is still there when it is opened again.

## Tools

| Tool | Returns | Available to |
| --- | --- | --- |
| `searchGames` | The number of games matching filters or words in the description, and up to 5 of them | Everyone |
| `getGame` | One game with its full description | Everyone |
| `searchContent` | Up to 4 passages from the FAQ, articles, news and timeline | Everyone |
| `recommendFromCollection` | The user's collection and up to 5 similar games that are not in it | Signed-in users |

- Searches use SQL filters and Postgres full-text search. A passage or description matches if it contains any of the words searched for, in English.
- Titles are matched without punctuation and spaces, with the words in any order: "pacman" finds "Pac-Man" and "Double Dragon II" finds "Double Dragon 2". The model is told to write out abbreviations such as TMNT.
- When asked for more games, the model repeats the search and skips those already listed.
- If a search finds nothing, misspelled words are corrected against the words in the titles, publishers, developers or texts, and the search is repeated (`spelling.ts`).
- Without search words, `searchContent` returns the latest news unless a source is given.
- Recommendations are games in the user's two most collected categories or by their two most collected developers. Equal matches are ordered by rating and then title.
- Text written directly into pages, and not stored in the database, cannot be searched.

## Files

| File | Role |
| --- | --- |
| [ChatWidget.tsx](../app/_components/chat/ChatWidget.tsx) | The button and chat window. Reads the stream and shows the links |
| [route.ts](../app/api/chat/route.ts) | The endpoint: checks, rate limits and session |
| [request.ts](../app/_chat/request.ts) | Validates and trims the conversation |
| [answer.ts](../app/_chat/answer.ts) | Instructions, tools, model call and streaming |
| [recommendations.ts](../app/_chat/recommendations.ts) | Works out what the user collects |
| [fallback.ts](../app/_chat/fallback.ts) | Switches to the backup model |
| [spelling.ts](../app/_chat/spelling.ts) | Corrects misspelled search words |
| [types.ts](../app/_chat/types.ts) | Types shared by the browser and the server |
| [chat-search-db.ts](../app/_db/chat-search-db.ts) | Game queries |
| [chat-content-db.ts](../app/_db/chat-content-db.ts) | Text queries |

The tool loop and streaming use the [AI SDK](https://ai-sdk.dev) (`ai` and `@ai-sdk/groq`).

## Configuration

| Variable | Purpose |
| --- | --- |
| `GROQ_API_KEY` | API key from the Groq console. The chat button is shown only when it is set |
| `GROQ_MODEL` | Optional. Defaults to `openai/gpt-oss-120b`. The model must support tool use |
| `GROQ_BACKUP_MODEL` | Optional. Defaults to `openai/gpt-oss-20b`. Set it to the same value as `GROQ_MODEL` to use no backup |

## Limits and safeguards

- **Rate limits:** 10 questions an hour per IP address and 100 a day for all visitors together, set in `route.ts`. Groq has its own limits for each model, which can be reached sooner.
- **Failed questions:** a question that gets no complete answer is not counted against the visitor's hourly limit. It still counts towards the daily total.
- **Backup model:** if the first model's quota is used up, or Groq has a server error, the backup model answers instead, unless part of the answer has already been sent. If both fail, the user is pointed to the search page.
- **Size:** a question can be at most 500 characters. Results are kept short to save tokens.
- **Privacy:** the user id comes only from the session, never from the model or the browser. Messages are sent to Groq, and so are collection titles, categories and developers when a user asks for recommendations from their collection. The user's id, name and email address are not added. The conversation is removed from the browser when the user signs out.
- **Accuracy:** the model is instructed to recommend only games returned by the tools and to say when it does not know. The code does not enforce this, so answers can be wrong.

## Changing it

- **What the assistant says and refuses:** `instructions()` in `answer.ts`.
- **A new tool:** add it to `publicTools` in `answer.ts`, or to `toolsFor()` if it needs a signed-in user. Take user ids from the argument of `toolsFor()`, not from the tool's input.
- **Another provider:** replace `createGroq` in `answer.ts` and the check for `GROQ_API_KEY` in `route.ts` and `app/(site)/layout.tsx`.
