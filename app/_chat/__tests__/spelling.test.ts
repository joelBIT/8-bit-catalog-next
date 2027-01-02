/** @jest-environment node */
import { correctSpelling } from '../spelling';

const titles = ['Super Mario Bros.', 'Dr. Mario', 'Mario Bros.', 'Castlevania', 'Mappy'];

describe('correctSpelling', () => {
    it.each([
        ['maroi', 'mario'],
        ['super maro bros', 'super mario bros'],
        ['Casltevania', 'castlevania'],
        ['castlevanai', 'castlevania']
    ])('corrects %s', (text, expected) => {
        expect(correctSpelling(text, titles)).toBe(expected);
    });

    it.each(['mario', 'zelda', 'bro'])('changes nothing in "%s"', text => {
        expect(correctSpelling(text, titles)).toBeNull();
    });
});
