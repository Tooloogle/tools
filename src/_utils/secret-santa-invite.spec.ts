import {
    addParticipants, avatarHue, buildEmailUrl, buildInviteMessage, buildSmsUrl, defaultCurrency, describeAddResult,
    describeDetails, formatBudget, formatExchangeDate, initials, isNameList, MAX_PARTICIPANTS, nextIsoDate,
} from './secret-santa-invite.js';

describe('addParticipants', () => {
    it('keeps a typed name with a comma as one name', () => {
        expect(addParticipants([], '  Smith, Jo ', false)).toEqual({ names: ['Smith, Jo'], added: ['Smith, Jo'], duplicates: [], rejected: [] });
    });

    it('splits a pasted list and dedupes case-insensitively against the list', () => {
        const result = addParticipants(['Ana'], 'ana\nBen, Chloé\nben\n\n', true);
        expect(result.names).toEqual(['Ana', 'Ben', 'Chloé']);
        expect(result.added).toEqual(['Ben', 'Chloé']);
        expect(result.duplicates).toEqual(['ana']);
    });

    it('caps the list and rejects names too long for a link', () => {
        const full = Array.from({ length: MAX_PARTICIPANTS - 1 }, (_, i) => `P${i}`);
        const result = addParticipants(full, `Last\nOver\n${'x'.repeat(101)}`, true);
        expect(result.names).toHaveLength(MAX_PARTICIPANTS);
        expect(result.added).toEqual(['Last']);
        expect(result.rejected).toEqual(['Over', 'x'.repeat(101)]);
    });

    it('ignores blank input', () => {
        expect(addParticipants(['Ana'], '   ', false).names).toEqual(['Ana']);
    });

    it('splits CR and CRLF line endings', () => {
        expect(addParticipants([], 'Ana\rBen\r\nChloé\r', true).names).toEqual(['Ana', 'Ben', 'Chloé']);
    });
});

describe('describeAddResult', () => {
    it('announces additions and reports duplicates and skips', () => {
        expect(describeAddResult(addParticipants([], 'Ana', false))).toEqual({ notice: '', announcement: 'Added Ana. 1 participant.' });
        const full = Array.from({ length: MAX_PARTICIPANTS }, (_, i) => `P${i}`);
        expect(describeAddResult(addParticipants(full, 'p0\nNew', true))).toEqual({
            notice: 'Already on the list: p0. Skipped 1 name: the limit is 100 participants of up to 100 characters each.',
            announcement: 'Already on the list: p0. Skipped 1 name: the limit is 100 participants of up to 100 characters each. 100 participants.',
        });
    });
});

describe('isNameList', () => {
    it.each([
        ['Ana\nBen', true],
        ['Ana, Ben', true],
        ['Ana', false],
        ['Ana\n', false],
        ['Ana, ana', true],
        ['Ana\nANA', true],
    ])('%j -> %s', (text, expected) => {
        expect(isNameList(text)).toBe(expected);
    });
});

describe('avatar helpers', () => {
    it('builds initials from the first and last word, Unicode-safe', () => {
        expect(initials('mary jane watson')).toBe('MW');
        expect(initials('Zoë')).toBe('Z');
        expect(initials('😀 Smile')).toBe('😀S');
    });

    it('gives a stable, case-insensitive hue per name', () => {
        expect(avatarHue('Ana')).toBe(avatarHue('ana'));
        expect(avatarHue('Ana')).toBeGreaterThanOrEqual(0);
        expect(avatarHue('Ana')).toBeLessThan(360);
        expect(avatarHue('Ana')).not.toBe(avatarHue('Ben'));
    });
});

describe('budget, currency and dates', () => {
    it('formats numeric budgets with the currency and keeps free text', () => {
        expect(formatBudget('20', '£')).toBe('£20');
        expect(formatBudget(' 12.50 ', '€')).toBe('€12.50');
        expect(formatBudget('Something handmade', '$')).toBe('Something handmade');
        expect(formatBudget('  ', '$')).toBe('');
    });

    it.each([
        ['en-GB', '£'], ['en-IN', '₹'], ['de-DE', '€'], ['fr', '€'], ['en-US', '$'], ['', '$'],
    ])('defaultCurrency(%j) -> %s', (locale, expected) => {
        expect(defaultCurrency(locale)).toBe(expected);
    });

    it('formats ISO dates without a time-zone shift and leaves other text alone', () => {
        expect(formatExchangeDate('2026-12-25', 'en-GB')).toMatch(/^Fri,? 25 December 2026$/);
        expect(formatExchangeDate('2026-02-31', 'en-GB')).toBe('2026-02-31');
        expect(formatExchangeDate('after dinner')).toBe('after dinner');
        expect(formatExchangeDate(undefined)).toBe('');
    });

    it('picks this year until the date has passed, then next year', () => {
        expect(nextIsoDate(12, 24, new Date(2026, 11, 24, 23, 0))).toBe('2026-12-24');
        expect(nextIsoDate(12, 24, new Date(2026, 11, 25))).toBe('2027-12-24');
    });
});

describe('invite message', () => {
    const details = { groupName: 'Office Secret Santa', budget: '£20', date: '2026-12-24' };

    it('includes the details and link but never the receiver', () => {
        const message = buildInviteMessage('Ana', 'https://example.com/#ss1.abc', details, 'en-GB');
        expect(message).toContain('Hi Ana!');
        expect(message).toContain('for Office Secret Santa');
        expect(message).toContain('Budget: £20');
        expect(message).toMatch(/Gift exchange: Thu,? 24 December 2026/);
        expect(message).not.toContain('Group:');
        expect(message.endsWith('https://example.com/#ss1.abc')).toBe(true);
    });

    it('omits missing details', () => {
        expect(describeDetails({})).toEqual([]);
        expect(buildInviteMessage('Ana', 'u', {})).not.toContain('Budget');
    });

    it('encodes email and SMS links', () => {
        expect(buildEmailUrl('Hi & bye', 'a b\nc')).toBe('mailto:?subject=Hi%20%26%20bye&body=a%20b%0Ac');
        expect(buildSmsUrl('a&b #1')).toBe('sms:?&body=a%26b%20%231');
    });
});
