import { index, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

/**
 * One row per login or registration attempt. Used to rate limit these actions.
 * The key identifies who made the attempt (e.g. 'ip:1.2.3.4' or 'email:a@b.se').
 */
export const authAttemptsTable = pgTable('auth_attempts', {
    id: serial('id').primaryKey(),
    action: text('action').notNull(),
    key: text('key').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow()
}, (table) => [index('auth_attempts_action_key_created_idx').on(table.action, table.key, table.createdAt)]);
