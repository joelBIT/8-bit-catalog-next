/** The largest value of a Postgres int4 column (the serial ids in this database). */
export const MAX_INT4 = 2_147_483_647;

/**
 * Reads a record id from a URL segment. Returns null unless the text is a plain whole number between 1 and the largest
 * int4 value. Anything else (letters, 1e3, 0x10, spaces, an empty text, a number too big for the column) can never be an id,
 * and asking the database for it would fail with an error instead of finding nothing.
 */
export function parseRecordId(value: string): number | null {
    if (!/^\d{1,10}$/.test(value)) {
        return null;
    }

    const id = Number(value);
    return id >= 1 && id <= MAX_INT4 ? id : null;
}
