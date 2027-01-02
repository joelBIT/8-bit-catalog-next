/** @jest-environment node */
import { mentionedGames } from '../mentionedGames';

const games = [
    'Double Dragon', 'Double Dragon 2: The Revenge', 'Super Mario Bros.', 'Super Mario Bros. 3', 'Pac-Man', 'Legend of Zelda',
    'Zelda 2: Adventure of Link', 'Teenage Mutant Ninja Turtles', 'Teenage Mutant Ninja Turtles: Tournament Fighters',
    'Dragon Warrior: Part One', 'Dragon Warrior: Part Two', 'Contra'
].map((title, id) => ({ id: id + 1, title }));

const linked = (answer: string) => mentionedGames(answer, games).map(game => game.title);

describe('mentionedGames', () => {
    it.each([
        ['Try Double Dragon 2.', ['Double Dragon 2: The Revenge']],
        ['Try Double Dragon II.', ['Double Dragon 2: The Revenge']],
        ['Double Dragon and Double Dragon 2 are good.', ['Double Dragon', 'Double Dragon 2: The Revenge']],
        ['Super Mario Bros 3 is great', ['Super Mario Bros. 3']],
        ['Super Mario Bros, Super Mario Bros.', ['Super Mario Bros.']],
        ['Pacman and The Legend of Zelda', ['Pac-Man', 'Legend of Zelda']],
        ['**Zelda 2** is the sequel.', ['Zelda 2: Adventure of Link']],
        ['Teenage Mutant Ninja Turtles', ['Teenage Mutant Ninja Turtles']]
    ])('finds the games in "%s"', (answer, expected) => {
        expect(linked(answer)).toEqual(expected);
    });

    it.each(['The contrast is high.', 'Dragon Warrior is a role-playing game.', ''])('links nothing in "%s"', answer => {
        expect(linked(answer)).toEqual([]);
    });
});
