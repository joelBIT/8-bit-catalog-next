/** @jest-environment node */
import { anyWordQuery, titleWords } from '../chat-search-db';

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

describe('titleWords', () => {
    it('drops punctuation and "the", and shortens "brothers"', () => {
        expect(titleWords('The Super Mario Brothers!')).toEqual(['super', 'mario', 'bros']);
    });

    it('writes roman numerals as digits', () => {
        expect(titleWords('Double Dragon II')).toEqual(['double', 'dragon', '2']);
    });

    it('keeps "the" when there is nothing else', () => {
        expect(titleWords('the')).toEqual(['the']);
    });
});
