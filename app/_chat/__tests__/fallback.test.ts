/** @jest-environment node */
import { withFallback } from '../fallback';

function attempt(items: string[], error?: string) {
    return jest.fn(async function* () {
        yield* items;
        if (error) {
            throw new Error(error);
        }
    });
}

const canSwitch = (error: unknown) => (error as Error).message === 'quota';
const isFinal = (item: string) => item.startsWith('text');

async function run(...attempts: (() => AsyncIterable<string>)[]): Promise<string[]> {
    const items: string[] = [];
    for await (const item of withFallback(attempts, canSwitch, isFinal)) {
        items.push(item);
    }
    return items;
}

beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('withFallback', () => {
    it('does not use the backup when the first attempt works', async () => {
        const backup = attempt(['text backup']);

        expect(await run(attempt(['text first']), backup)).toEqual(['text first']);
        expect(backup).not.toHaveBeenCalled();
    });

    it('switches when the quota is used up, also after items that can be repeated', async () => {
        expect(await run(attempt(['games'], 'quota'), attempt(['text backup']))).toEqual(['games', 'text backup']);
    });

    it.each([
        ['another error', attempt([], 'bug')],
        ['a half given answer', attempt(['text half'], 'quota')]
    ])('does not switch after %s', async (_name, first) => {
        const backup = attempt(['text backup']);

        await expect(run(first, backup)).rejects.toThrow();
        expect(backup).not.toHaveBeenCalled();
    });

    it('passes on the error of the last attempt', async () => {
        await expect(run(attempt([], 'quota'), attempt([], 'quota'))).rejects.toThrow('quota');
    });
});
