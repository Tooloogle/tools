import { drawSecretSanta, parseNames } from './secret-santa.js';

describe('secret santa utils', () => {
    it('parses names by newline/comma and removes duplicates', () => {
        expect(parseNames('Asha, ravi\n asha \n\nMeera')).toEqual(['Asha', 'ravi', 'Meera']);
    });

    it('requires at least 3 names', () => {
        expect(() => drawSecretSanta(['a', 'b'])).toThrow();
    });

    it('assigns everyone once and nobody to themselves', () => {
        const names = ['A', 'B', 'C', 'D', 'E'];
        for (let i = 0; i < 50; i++) {
            const pairs = drawSecretSanta(names);
            expect(pairs.map(p => p.giver).sort()).toEqual(names);
            expect(pairs.map(p => p.receiver).sort()).toEqual(names);
            expect(pairs.every(p => p.giver !== p.receiver)).toBe(true);
        }
    });
});
