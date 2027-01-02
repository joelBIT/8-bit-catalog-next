/** @jest-environment node */
import { anyWordQuery } from '../chat-search-db';

jest.mock('server-only', () => ({}));
jest.mock('../db', () => ({ databaseClient: {} }));

describe('anyWordQuery', () => {
    it('matches any of the words and drops punctuation, which could change the meaning of the query', () => {
        expect(anyWordQuery('a "spooky" castle -whip!')).toBe('a or spooky or castle or whip');
    });

    it('is empty when there are no words', () => {
        expect(anyWordQuery(' -!" ')).toBe('');
    });
});
