# The 8-bit Catalog

[![CI](https://github.com/joelBIT/8-bit-catalog-next/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/joelBIT/8-bit-catalog-next/actions/workflows/test.yml)

The 8-bit Catalog is a searchable library of games released for the Nintendo Entertainment System (NES), with news, articles and history about the console. Visitors can browse and collect games without an account; signing up keeps the collection in the account. This project is a work in progress.

## Architecture

The frontend and backend are one [Next.js](https://nextjs.org) application (App Router) written in TypeScript.

| Concern | Technology |
| --- | --- |
| UI | React 19 with the React Compiler, plain CSS |
| Database | Supabase Postgres, accessed with Drizzle ORM |
| File storage | Supabase Storage (game covers and profile images) |
| Authentication | Better Auth (email and password, Google, admin roles) |
| Validation | Zod and drizzle-zod |
| Email | Resend with React Email templates |
| Tests | Jest and Testing Library |

### How a request is handled
- **Pages** are server components that read from the database. Public content pages such as the landing page, FAQ and architecture page are revalidated every hour.
- **Forms** use server actions in `app/_actions`.
- **Client-side requests** (games, favourites, timeline and more) go to route handlers in `app/api`.
- **Access control:** `proxy.ts` redirects visitors without a session cookie away from `/dashboard`. The session and role are then verified on the server by the pages, actions and route handlers.
- **Client state** is shared through React contexts for the game list, the collection and view options.
- **Rate limits** on login, registration, newsletter signup and the contact form are counted in the database.

### Project structure

```
proxy.ts            Redirects logged-out visitors from the dashboard
app/
  (auth)/           Login and registration
  (site)/           The rest of the site, including the dashboard
  forgot/, reset/   Password reset
  api/              Route handlers
  _actions/         Server actions
  _auth/            Session and role checks
  _client/          Requests from the browser to the API
  _components/      React components and email templates
  _contexts/        Shared client state
  _db/              Queries, and the Drizzle schema in _db/schema
  _hooks/           React hooks
  _utils/           Helpers (rate limiting, email, uploads and more)
  auth.ts           Better Auth configuration
```

Tests are in `__tests__` folders next to the code they cover.


## Chat

The chat uses a model on [Groq](https://console.groq.com) that searches the database through a few functions. It is shown only when `GROQ_API_KEY` is set.

See [How the chat works](docs/chat.md) for the implementation, configuration, limits and privacy.

## Screenshots

<img width="1824" height="962" alt="catalog2" src="https://github.com/user-attachments/assets/b1d57eaf-5a03-4345-ad6b-39c68252565f" />

<br>

<img width="1824" height="962" alt="catalog3" src="https://github.com/user-attachments/assets/c79d0188-190f-4e26-9952-d68845cf10b4" />

<br>

<img width="1823" height="958" alt="catalog" src="https://github.com/user-attachments/assets/207dd3fb-ca4b-4f20-b70f-a22a3208421a" />

<br>

<img width="360" height="820" alt="catalog5" src="https://github.com/user-attachments/assets/8e6e3c3c-84c1-42cd-a86a-459f264e7343" />

