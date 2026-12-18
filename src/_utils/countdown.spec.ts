import { getCountdownParts, nextOccurrence } from './countdown.js';

describe('countdown utils', () => {
    it('computes remaining parts', () => {
        const now = new Date(2026, 11, 30, 22, 58, 55);
        const parts = getCountdownParts(new Date(2027, 0, 1), now);
        expect(parts).toEqual({ days: 1, hours: 1, minutes: 1, seconds: 5, done: false });
    });

    it('reports done when target has passed', () => {
        expect(getCountdownParts(new Date(2027, 0, 1), new Date(2027, 0, 2)).done).toBe(true);
    });

    it('finds next occurrence', () => {
        expect(nextOccurrence(11, 25, new Date(2026, 11, 17))).toEqual(new Date(2026, 11, 25));
        expect(nextOccurrence(11, 25, new Date(2026, 11, 26))).toEqual(new Date(2027, 11, 25));
    });
});
