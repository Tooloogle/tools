import {
    formatCountdownSentence,
    formatTargetDate,
    getChristmasOccasion,
    getCountdownParts,
    getCountdownTotals,
    getEvergreenOccasion,
    getNewYearOccasion,
    nextOccurrence,
} from './countdown.js';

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

    it('computes independent totals', () => {
        const now = new Date(2026, 11, 30, 22, 58, 55);
        expect(getCountdownTotals(new Date(2027, 0, 1), now)).toEqual({
            totalDays: 1, totalHours: 25, totalMinutes: 1501, totalSeconds: 90065, done: false,
        });
        expect(getCountdownTotals(new Date(2027, 0, 1), new Date(2027, 0, 2))).toEqual({
            totalDays: 0, totalHours: 0, totalMinutes: 0, totalSeconds: 0, done: true,
        });
    });

    it('formats a readable sentence with singulars', () => {
        expect(formatCountdownSentence({ days: 12, hours: 7, minutes: 56, seconds: 48 }))
            .toBe('12 days, 7 hours, 56 minutes, 48 seconds');
        expect(formatCountdownSentence({ days: 1, hours: 1, minutes: 0, seconds: 1 }))
            .toBe('1 day, 1 hour, 0 minutes, 1 second');
    });

    it('formats the target date with the time zone', () => {
        const target = new Date(Date.UTC(2027, 0, 1, 12));
        const kolkata = formatTargetDate(target, { locale: 'en-GB', timeZone: 'Asia/Kolkata' });
        // ICU versions differ on the comma after the weekday.
        expect(kolkata.date).toMatch(/^Friday,? 1 January 2027$/);
        expect(kolkata.timeZone).toBe('Asia/Kolkata');
        expect(kolkata.timeZoneName).toBe('India Standard Time');
        expect(formatTargetDate(target, { locale: 'en-US', timeZone: 'America/New_York' }).timeZoneName).toBe('Eastern Standard Time');
    });

    it('formats with the viewer defaults without throwing', () => {
        const result = formatTargetDate(new Date(2027, 0, 1));
        expect(result.date).toContain('2027');
        expect(result.timeZone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    });
});

describe('evergreen occasions', () => {
    it('holds Happy New Year through Jan 2 and rolls over on Jan 3', () => {
        expect(getNewYearOccasion(new Date(2026, 11, 31, 23, 59, 59)))
            .toEqual({ target: new Date(2027, 0, 1), year: 2027, celebrating: false });
        expect(getNewYearOccasion(new Date(2027, 0, 1)))
            .toEqual({ target: new Date(2027, 0, 1), year: 2027, celebrating: true });
        expect(getNewYearOccasion(new Date(2027, 0, 2, 23, 59, 59)))
            .toEqual({ target: new Date(2027, 0, 1), year: 2027, celebrating: true });
        expect(getNewYearOccasion(new Date(2027, 0, 3)))
            .toEqual({ target: new Date(2028, 0, 1), year: 2028, celebrating: false });
    });

    it('derives the year instead of hardcoding it', () => {
        expect(getNewYearOccasion(new Date(2030, 5, 15)).year).toBe(2031);
    });

    it('celebrates Christmas on Dec 25 only', () => {
        expect(getChristmasOccasion(new Date(2026, 11, 24, 23)).celebrating).toBe(false);
        expect(getChristmasOccasion(new Date(2026, 11, 25, 18)))
            .toEqual({ target: new Date(2026, 11, 25), year: 2026, celebrating: true });
        expect(getChristmasOccasion(new Date(2026, 11, 26)))
            .toEqual({ target: new Date(2027, 11, 25), year: 2027, celebrating: false });
    });

    it('handles hold windows crossing the year boundary', () => {
        expect(getEvergreenOccasion(11, 31, 3, new Date(2027, 0, 1)))
            .toEqual({ target: new Date(2026, 11, 31), year: 2026, celebrating: true });
        expect(getEvergreenOccasion(11, 31, 3, new Date(2027, 0, 2, 23)).celebrating).toBe(true);
        expect(getEvergreenOccasion(11, 31, 3, new Date(2027, 0, 3))).toEqual({ target: new Date(2027, 11, 31), year: 2027, celebrating: false });
    });

    it('never celebrates with a zero hold', () => {
        expect(getEvergreenOccasion(0, 1, 0, new Date(2027, 0, 1)).target).toEqual(new Date(2028, 0, 1));
    });
});
