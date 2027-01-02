/**
 * Yields the items of the first attempt that works. The next attempt is made when one fails in a way that another could
 * handle, but only if nothing final has been yielded: a half given answer cannot be started over.
 */
export async function* withFallback<T>(
    attempts: (() => AsyncIterable<T>)[],
    canSwitch: (error: unknown) => boolean,
    isFinal: (item: T) => boolean
): AsyncGenerator<T> {
    for (const [index, attempt] of attempts.entries()) {
        let committed = false;
        try {
            for await (const item of attempt()) {
                committed ||= isFinal(item);
                yield item;
            }
            return;
        } catch (error) {
            if (committed || index === attempts.length - 1 || !canSwitch(error)) {
                throw error;
            }
            console.warn('The model failed, so the next one is tried', error);
        }
    }
}
