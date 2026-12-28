/**
 * Rules for the profile and address fields. No server-only imports: the forms use the same limits as the server.
 * The address limits match the ones in _actions/address.ts.
 */
export const MAX_LENGTH = {
    name: 100,
    firstName: 100,
    lastName: 100,
    phone: 30,
    bio: 1000,
    street: 200,
    city: 100,
    country: 100
} as const;

/**
 * True if the date (UTC midnight, from a date input) has not started anywhere in the world. Comparing with the current
 * UTC time would refuse today's date during the first hours of the day in Sweden.
 */
export function isFutureDate(date: Date): boolean {
    const latestToday = new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);      // UTC+14 is furthest ahead
    return date.toISOString().slice(0, 10) > latestToday;
}
